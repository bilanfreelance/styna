// Кошторис: редактор рядками і документ для клієнта (друк або збереження в PDF)
import { html, useState, useEffect } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { estimateTotal, ESTIMATE_UNITS, budget } from '../data/domain.js';
import { addr } from '../data/derive.js';
import { Top, Loading, ErrorBox, Field } from '../ui/kit.js';
import { uah, money, dateNum, dateLong } from '../lib/format.js';
import { telegramShare, appUrl, copy } from '../lib/share.js';

const num = (v) => { const n = Number(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return Number.isFinite(n) ? n : 0; };

// Шаблони рядків під тип обʼєкта, щоб не набирати з нуля
const TEMPLATE = {
  'Квартира': [['Демонтаж', 'м²', 180], ['Електромонтаж', 'точка', 450], ['Розводка сантехніки', 'точка', 1400], ['Штукатурка стін по маяках', 'м²', 320], ['Стяжка підлоги', 'м²', 380], ['Укладання плитки', 'м²', 950], ['Шпаклювання під фарбування', 'м²', 260], ['Фарбування у два шари', 'м²', 120], ['Ламінат і плінтус', 'м²', 280], ['Монтаж дверей', 'шт', 1600], ['Чорнові матеріали', 'компл.', 0], ['Вивезення сміття', 'посл.', 1500]],
  'Санвузол': [['Демонтаж плитки й сантехніки', 'м²', 220], ['Розводка сантехніки', 'точка', 1400], ['Гідроізоляція', 'м²', 350], ['Укладання плитки', 'м²', 1100], ['Монтаж інсталяції', 'шт', 2500], ['Монтаж ванни чи душової', 'шт', 3000], ['Чорнові матеріали', 'компл.', 0]],
  'Кухня': [['Демонтаж', 'м²', 180], ['Електромонтаж', 'точка', 450], ['Розводка води й каналізації', 'точка', 1200], ['Вирівнювання стін', 'м²', 320], ['Фартух з плитки', 'м²', 1000], ['Фарбування', 'м²', 120], ['Чорнові матеріали', 'компл.', 0]],
};

export function EstimateScreen({ id }) {
  const { data: b, error } = useData(() => api.objectBundle(id), [id]);
  const [lines, setLines] = useState(null);
  const [note, setNote] = useState('');
  const [view, setView] = useState('edit');
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (b && !lines) { setLines((b.object.estimate || []).map((l) => ({ ...l }))); setNote(b.object.estimate_note || ''); } }, [b]);
  if (error && !b) return html`<${ErrorBox} error=${error} />`;
  if (!b || !lines) return html`<${Loading} />`;
  const o = b.object;
  const total = estimateTotal(lines);
  const upd = (i, k, v) => { setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l))); setDirty(true); };
  const add = (row = { name: '', qty: '', unit: 'м²', price: '' }) => { setLines([...lines, row]); setDirty(true); };
  const del = (i) => { setLines(lines.filter((_, j) => j !== i)); setDirty(true); };
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= lines.length) return; const x = [...lines]; [x[i], x[j]] = [x[j], x[i]]; setLines(x); setDirty(true); };
  const fromTemplate = () => { const area = num(o.area_m2) || 0; setLines((TEMPLATE[o.kind] || TEMPLATE['Квартира']).map(([name, unit, price]) => ({ name, unit, price, qty: unit === 'м²' && area ? area : ['компл.', 'посл.'].includes(unit) ? 1 : '' }))); setDirty(true); };
  const clean = () => lines.filter((l) => (l.name || '').trim()).map((l) => ({ name: l.name.trim(), qty: num(l.qty), unit: l.unit || 'шт', price: num(l.price) }));
  const save = async (andBudget = false) => {
    const rows = clean();
    await mutate(async () => {
      await api.saveEstimate(o.id, rows, note.trim());
      if (andBudget) await api.saveObject({ id: o.id, budget_total: estimateTotal(rows) });
    }, andBudget ? 'Кошторис збережено, сума стала кошторисом обʼєкта' : 'Кошторис збережено');
    setLines(rows); setDirty(false);
  };
  const link = appUrl(`/c/${o.client_token}/estimate`);
  const share = () => {
    if (dirty) { toast('Спочатку збережіть зміни'); return; }
    const hi = b.client ? `${b.client.full_name.split(' ')[0]}, добрий день` : 'Добрий день';
    telegramShare(`${hi}! Кошторис на ремонт ${addr(o)}: ${uah(estimateTotal(lines))}. Документ можна переглянути й зберегти в PDF:`, link);
  };
  const budgetDiff = Math.round(total - num(o.budget_total));

  return html`<div class="screen no-nav">
    <${Top} title="Кошторис" sub=${addr(o)} backTo=${`/o/${o.id}?t=money`} />
    <div class="row mt12 no-print" style="gap:8px;flex-wrap:wrap">
      <button class=${`chip${view === 'edit' ? ' on' : ''}`} onClick=${() => setView('edit')}>Редагувати</button>
      <button class=${`chip${view === 'doc' ? ' on' : ''}`} onClick=${() => setView('doc')}>Документ для клієнта</button>
    </div>
    ${view === 'edit' && html`<div class="mt16">
      ${lines.length === 0 && html`<div class="empty">Кошторис порожній. <button class="meta" style="color:var(--yellow)" onClick=${fromTemplate}>Почати з шаблону «${o.kind}»</button>${o.area_m2 ? `, площа ${o.area_m2} м² підставиться сама` : ''}.</div>`}
      ${lines.length > 0 && html`<div style="overflow-x:auto"><table class="est-table est-edit">
        <thead><tr><th style="min-width:200px">Робота чи матеріал</th><th class="n" style="width:80px">К-сть</th><th style="width:96px">Од.</th><th class="n" style="width:100px">Ціна</th><th class="n" style="width:110px">Сума</th><th style="width:76px"></th></tr></thead>
        <tbody>${lines.map((l, i) => html`<tr key=${i}>
          <td class="c-name"><input value=${l.name} onInput=${(e) => upd(i, 'name', e.target.value)} placeholder="Назва" /></td>
          <td data-l="К-сть"><input inputmode="decimal" style="text-align:right" value=${l.qty} onInput=${(e) => upd(i, 'qty', e.target.value)} /></td>
          <td data-l="Одиниця"><select value=${l.unit} onChange=${(e) => upd(i, 'unit', e.target.value)}>${[...new Set([...ESTIMATE_UNITS, l.unit])].map((u) => html`<option>${u}</option>`)}</select></td>
          <td data-l="Ціна, грн"><input inputmode="decimal" style="text-align:right" value=${l.price} onInput=${(e) => upd(i, 'price', e.target.value)} /></td>
          <td class="n strong c-sum">${money(num(l.qty) * num(l.price))}</td>
          <td class="n c-act"><button class="meta" aria-label="Вище" onClick=${() => move(i, -1)}>↑</button> <button class="meta" aria-label="Нижче" onClick=${() => move(i, 1)}>↓</button> <button class="meta" aria-label="Видалити рядок" onClick=${() => del(i)}>✕</button></td>
        </tr>`)}</tbody>
      </table></div>`}
      <button class="btn btn-ghost sm mt12" onClick=${() => add()}><${Icon} name="plus" size=${14} /> Рядок</button>
      ${(() => { const n = lines.filter((l) => (l.name || '').trim() && !num(l.qty)).length; return n > 0 && html`<p class="help mt8">${n === 1 ? 'В 1 рядку' : `У ${n} рядках`} не вказано кількість, ${n === 1 ? 'він поки не входить' : 'вони поки не входять'} у суму.</p>`; })()}
      <div class="card mt16"><div class="between"><span class="row-title">Разом</span><span class="num">${money(total)} <small>грн</small></span></div>
        ${o.budget_total != null && Math.abs(budgetDiff) > 0 && lines.length > 0 && html`<p class="help mt8">Кошторис обʼєкта зараз ${uah(o.budget_total)}, різниця ${budgetDiff > 0 ? '+' : ''}${uah(budgetDiff)}. Графік оплат і прибутковість рахуються від кошторису обʼєкта.</p>`}
      </div>
      <${Field} label="Примітка внизу документа"><textarea class="input" rows="3" value=${note} onInput=${(e) => { setNote(e.target.value); setDirty(true); }} placeholder="Ціни дійсні 14 днів. Чистові матеріали купує замовник." /><//>
      <div class="row-btns mt16">
        <button class="btn btn-yellow grow" onClick=${() => save(false)} disabled=${!dirty}>${dirty ? 'Зберегти' : 'Збережено'}</button>
        ${lines.length > 0 && Math.abs(budgetDiff) > 0 && html`<button class="btn btn-white grow" onClick=${() => save(true)}>Зберегти й зробити сумою обʼєкта</button>`}
      </div>
    </div>`}
    ${view === 'doc' && html`<div class="mt16">
      <div class="row no-print" style="gap:8px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn-yellow sm" onClick=${() => window.print()}><${Icon} name="doc" size=${16} /> Зберегти в PDF чи друк</button>
        <button class="btn btn-dark sm" onClick=${share}><${Icon} name="telegram" size=${16} /> Надіслати клієнту</button>
        <button class="btn btn-dark sm" onClick=${() => copy(link).then(() => toast('Посилання скопійовано'))}><${Icon} name="link" size=${16} /> Посилання</button>
      </div>
      <${EstimateDoc} company=${b.company} object=${o} client=${b.client} lines=${clean()} note=${note} />
      <p class="help mt12 no-print">У вікні друку виберіть «Зберегти як PDF». Клієнт бачить той самий документ за посиланням на своїй сторінці.</p>
    </div>`}
  </div>`;
}

export function EstimateDoc({ company, object: o, client, lines, note, date = new Date() }) {
  const total = estimateTotal(lines);
  return html`<div class="doc-page">
    <div class="doc-head">
      <div><div style="font-size:22px;font-weight:800;letter-spacing:-.03em">${company?.name || ''}</div><div class="muted" style="font-size:13px;margin-top:4px">${[company?.about, company?.city, company?.phone].filter(Boolean).join(' · ')}</div></div>
      <div style="text-align:right"><h1>Кошторис</h1><div class="muted" style="font-size:13px;margin-top:4px">від ${dateNum(date)}</div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:20px 0;font-size:13px">
      <div><div class="muted">Обʼєкт</div><div style="font-weight:600;margin-top:2px">${addr(o)}${o.city ? `, ${o.city}` : ''}</div><div class="muted" style="margin-top:2px">${[o.kind, o.area_m2 && `${o.area_m2} м²`].filter(Boolean).join(', ')}</div></div>
      <div><div class="muted">Замовник</div><div style="font-weight:600;margin-top:2px">${client?.full_name || '—'}</div><div class="muted" style="margin-top:2px">${o.start_date ? `Старт ${dateLong(o.start_date)}` : ''}${o.due_date ? `, здача ${dateLong(o.due_date)}` : ''}</div></div>
    </div>
    ${lines.length === 0 ? html`<p class="muted">Кошторис ще не складено.</p>` : html`<table class="est-table">
      <thead><tr><th style="width:32px">№</th><th>Найменування</th><th class="n">К-сть</th><th>Од.</th><th class="n">Ціна, грн</th><th class="n">Сума, грн</th></tr></thead>
      <tbody>${lines.map((l, i) => html`<tr><td class="muted">${i + 1}</td><td>${l.name}</td><td class="n">${String(l.qty).replace('.', ',')}</td><td>${l.unit}</td><td class="n">${money(l.price)}</td><td class="n" style="font-weight:600">${money(l.qty * l.price)}</td></tr>`)}</tbody>
    </table>
    <div class="doc-total"><span>Разом</span><span>${uah(total)}</span></div>`}
    ${note && html`<p class="muted" style="font-size:13px;margin-top:20px;white-space:pre-wrap">${note}</p>`}
    <div class="doc-sign"><div>Виконавець: ${company?.name || ''}</div><div>Замовник: ${client?.full_name || ''}</div></div>
  </div>`;
}

// Акт прийому етапу для клієнта
export function ActDoc({ company, object: o, client, stage, photos = [] }) {
  return html`<div class="doc-page">
    <div class="doc-head">
      <div><div style="font-size:22px;font-weight:800;letter-spacing:-.03em">${company?.name || ''}</div><div class="muted" style="font-size:13px;margin-top:4px">${[company?.city, company?.phone].filter(Boolean).join(' · ')}</div></div>
      <div style="text-align:right"><h1>Акт прийому етапу</h1><div class="muted" style="font-size:13px;margin-top:4px">${stage.accepted_at ? `від ${dateNum(stage.accepted_at)}` : 'чекає підтвердження'}</div></div>
    </div>
    <div style="font-size:14px;line-height:1.6;margin-top:20px">
      <p><b>Обʼєкт:</b> ${addr(o)}${o.city ? `, ${o.city}` : ''}</p>
      <p><b>Етап:</b> ${stage.name}, виконано ${stage.starts_on ? dateLong(stage.starts_on) : ''}${stage.ends_on && stage.ends_on !== stage.starts_on ? ` – ${dateLong(stage.ends_on)}` : ''}</p>
      ${(stage.checklist || []).length > 0 && html`<p><b>Перевірено:</b></p><ul style="margin:4px 0 0;padding-left:20px">${stage.checklist.map((c) => html`<li>${c.text}${c.done ? '' : ' (не відмічено)'}</li>`)}</ul>`}
      ${photos.length > 0 && html`<p class="muted" style="margin-top:12px">Фото етапу: ${photos.length} шт., зберігаються в паспорті ремонту.</p>`}
      <p style="margin-top:16px">${stage.accepted_at ? `Замовник ${stage.accepted_by} прийняв етап ${dateLong(stage.accepted_at)} без зауважень${stage.client_note ? `, з коментарем: «${stage.client_note}»` : ''}.` : 'Замовник ще не підтвердив прийом етапу.'}</p>
    </div>
    <div class="doc-sign"><div>Виконавець: ${company?.name || ''}</div><div>Замовник: ${client?.full_name || ''}</div></div>
  </div>`;
}
