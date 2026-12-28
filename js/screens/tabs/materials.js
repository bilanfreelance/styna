// Матеріали: заявки від майстрів і облік на обʼєкті (привезли, використали, лишилось)
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate, toast } from '../../data/api.js';
import { Sheet, Field, Empty, Chips, Bar } from '../../ui/kit.js';
import { dateLong, isoDay, addDays, firstName, when } from '../../lib/format.js';
import { telegramShare, copy } from '../../lib/share.js';

const ST = { new: ['Нова', 'yellow'], approved: ['Погоджено', ''], bought: ['Куплено', ''], rejected: ['Відхилено', 'alert'] };
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

export function MaterialsTab({ b, manager }) {
  const [sec, setSec] = useState('req');
  const [req, setReq] = useState(false);
  const [item, setItem] = useState(null);
  const newCount = b.material_requests.filter((r) => r.status === 'new').length;

  const shopList = (r) => `Матеріали для ${b.object.title}${r.needed_by ? `, потрібно до ${dateLong(r.needed_by)}` : ''}:\n${r.items.map((i) => `• ${i.name}: ${fmt(i.qty)} ${i.unit}`).join('\n')}`;
  const bought = async (r) => {
    // Куплене одразу додається в облік на обʼєкті
    await mutate(async () => {
      await api.saveRow('material_requests', { id: r.id, status: 'bought', decided_at: new Date().toISOString() });
      for (const i of r.items) {
        const s = b.stock_items.find((x) => x.name.trim().toLowerCase() === i.name.trim().toLowerCase() && x.unit === i.unit);
        if (s) await api.saveRow('stock_items', { id: s.id, delivered: num(s.delivered) + num(i.qty) });
        else await api.saveRow('stock_items', { object_id: b.object.id, name: i.name, unit: i.unit, delivered: num(i.qty), used: 0 });
      }
    }, 'Куплене додано в облік матеріалів');
  };

  const lowOf = (s) => (s.delivered > 0 && num(s.delivered) - num(s.used) <= s.delivered * 0.1 ? 1 : 0);
  return html`
    <${Chips} sm items=${[{ id: 'req', label: 'Заявки', n: newCount || null }, { id: 'stock', label: 'На обʼєкті', n: b.stock_items.length || null }]} value=${sec} onChange=${setSec} />
    ${sec === 'req' && html`<div class="mt12">
      <button class="btn btn-yellow block" onClick=${() => setReq(true)}><${Icon} name="list" size=${16} /> ${manager ? 'Скласти список матеріалів' : 'Попросити матеріали'}</button>
      <div class="stack mt12">
        ${b.material_requests.length === 0 && html`<${Empty}>Заявок немає. Майстер пише, що треба, прораб погоджує, і готовий список іде в магазин.<//>`}
        ${b.material_requests.map((r) => html`<div class="card" key=${r.id}>
          <div class="between"><span class="row-title">${firstName(r.author_name)}${r.needed_by ? ` · до ${dateLong(r.needed_by)}` : ''}</span><span class=${`tag ${ST[r.status][1]}`}>${ST[r.status][0]}</span></div>
          <div class="divider-list mt8">${r.items.map((i) => html`<div class="between" style="padding:6px 0"><span class="txt grow">${i.name}</span><span class="meta">${fmt(i.qty)} ${i.unit}</span></div>`)}</div>
          ${r.comment && html`<p class="meta mt8">${r.comment}</p>`}
          <p class="meta mt4">${when(r.created_at)}</p>
          ${manager && html`<div class="row mt12" style="gap:8px;flex-wrap:wrap">
            ${r.status === 'new' && html`<button class="btn btn-yellow sm" onClick=${() => mutate(() => api.saveRow('material_requests', { id: r.id, status: 'approved', decided_at: new Date().toISOString() }), 'Заявку погоджено')}>Погодити</button>
              <button class="btn btn-ghost sm" onClick=${() => { const c = prompt('Чому відхилено? Майстер побачить коментар.', ''); if (c !== null) mutate(() => api.saveRow('material_requests', { id: r.id, status: 'rejected', comment: c, decided_at: new Date().toISOString() }), 'Заявку відхилено'); }}>Відхилити</button>`}
            ${r.status === 'approved' && html`<button class="btn btn-white sm" onClick=${() => bought(r)}>Куплено, в облік</button>`}
            ${['new', 'approved'].includes(r.status) && html`<button class="btn btn-ghost sm" onClick=${() => telegramShare(shopList(r))}><${Icon} name="telegram" size=${14} /> Список у магазин</button>
              <button class="btn btn-ghost sm" onClick=${() => copy(shopList(r)).then(() => toast('Список скопійовано'))}><${Icon} name="copy" size=${14} /></button>`}
          </div>`}
        </div>`)}
      </div>
    </div>`}
    ${sec === 'stock' && html`<div class="mt12">
      <button class="btn btn-yellow block" onClick=${() => setItem({ object_id: b.object.id, name: '', unit: 'міш.', delivered: '', used: 0, note: '' })}><${Icon} name="plus" size=${16} /> Додати матеріал</button>
      <p class="help mt8">Куплене із заявок додається сюди саме. Відмічайте, скільки використали, щоб бачити, що закінчується.</p>
      <div class="stack mt12">
        ${b.stock_items.length === 0 && html`<${Empty}>Облік порожній.<//>`}
        ${[...b.stock_items].sort((x, y) => lowOf(y) - lowOf(x)).map((s) => { const left = num(s.delivered) - num(s.used); const isLow = s.delivered > 0 && left <= s.delivered * 0.1;
          return html`<div class="card" key=${s.id}>
            <div class="between"><button class="row-title" style="text-align:left" onClick=${() => setItem({ ...s })}>${s.name}</button><span class="strong" style=${isLow ? 'color:#FF7A59' : ''}>${fmt(left)} ${s.unit}</span></div>
            <div class="mt8"><${Bar} pct=${s.delivered ? (left / s.delivered) * 100 : 0} color=${isLow ? '#FF7A59' : undefined} /></div>
            <div class="between mt8"><span class="meta">привезли ${fmt(s.delivered)} · використали ${fmt(s.used)}${s.note ? ` · ${s.note}` : ''}</span>
              <span class="row" style="gap:6px;flex-shrink:0"><button class="btn btn-ghost sm" aria-label="Списати 1" onClick=${() => mutate(() => api.saveRow('stock_items', { id: s.id, used: Math.min(num(s.delivered), num(s.used) + 1) }))}>−1</button>
              <button class="btn btn-ghost sm" onClick=${() => { const v = prompt(`Скільки використали (${s.unit})? Лишилось ${fmt(left)}.`, ''); if (!v) return; const nu = num(s.used) + num(v); if (nu > num(s.delivered)) { toast(`Лишилось лише ${fmt(left)} ${s.unit}. Якщо привезли ще, змініть «Привезли».`); return; } mutate(() => api.saveRow('stock_items', { id: s.id, used: Math.max(0, nu) }), 'Облік оновлено'); }}>Списати…</button></span></div>
            ${isLow && html`<p class="meta mt8" style="color:var(--alert-text)">Закінчується. ${manager ? 'Варто докупити.' : 'Попросіть прораба докупити.'}</p>`}
          </div>`; })}
      </div>
    </div>`}
    ${req && html`<${RequestSheet} b=${b} onClose=${() => setReq(false)} />`}
    ${item && html`<${StockSheet} s=${item} manager=${manager} onClose=${() => setItem(null)} />`}`;
}

function RequestSheet({ b, onClose }) {
  const [items, setItems] = useState([{ name: '', qty: '', unit: 'міш.' }]);
  const [needed, setNeeded] = useState(isoDay(addDays(new Date(), 1)));
  const [comment, setComment] = useState('');
  const upd = (i, k, v) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const valid = items.filter((i) => i.name.trim() && num(i.qty) > 0);
  const save = async () => {
    if (!valid.length) return;
    await mutate(() => api.saveRow('material_requests', { object_id: b.object.id, items: valid.map((i) => ({ name: i.name.trim(), qty: num(i.qty), unit: i.unit })), needed_by: needed || null, comment }), 'Заявку надіслано прорабу');
    onClose();
  };
  const units = ['міш.', 'шт', 'м²', 'м.п.', 'л', 'кг', 'уп.', 'рул.'];
  return html`<${Sheet} open=${true} onClose=${onClose} title="Заявка на матеріали">
    <div class="stack g12">
      ${items.map((it, i) => html`<div class="form-grid" style="grid-template-columns:1fr 72px 92px;align-items:end" key=${i}>
        <${Field} label=${i === 0 ? 'Що потрібно' : ''}><input class="input" value=${it.name} onInput=${(e) => upd(i, 'name', e.target.value)} placeholder="Клей для плитки CM 17" /><//>
        <${Field} label=${i === 0 ? 'Скільки' : ''}><input class="input" inputmode="decimal" value=${it.qty} onInput=${(e) => upd(i, 'qty', e.target.value)} /><//>
        <${Field} label=${i === 0 ? 'Одиниця' : ''}><select class="select" value=${it.unit} onChange=${(e) => upd(i, 'unit', e.target.value)}>${units.map((u) => html`<option>${u}</option>`)}</select><//>
      </div>`)}
      <button class="btn btn-ghost sm" onClick=${() => setItems([...items, { name: '', qty: '', unit: 'шт' }])}><${Icon} name="plus" size=${14} /> Ще позиція</button>
      <div class="form-grid">
        <${Field} label="Потрібно до"><input class="input" type="date" value=${needed} onInput=${(e) => setNeeded(e.target.value)} /><//>
        <${Field} label="Коментар"><input class="input" value=${comment} onInput=${(e) => setComment(e.target.value)} placeholder="Можна з Епіцентру" /><//>
      </div>
      <button class="btn btn-yellow block" onClick=${save} disabled=${!valid.length}>Надіслати заявку</button>
    </div>
  <//>`;
}

function StockSheet({ s, manager, onClose }) {
  const [f, setF] = useState(s);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.name.trim()) return;
    const delivered = num(f.delivered), used = num(f.used);
    if (used > delivered) { toast('Використали більше, ніж привезли. Перевірте числа.'); return; }
    await mutate(() => api.saveRow('stock_items', { ...f, name: f.name.trim(), delivered, used }), 'Збережено');
    onClose();
  };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${s.id ? s.name : 'Новий матеріал'}>
    <div class="stack g12">
      <${Field} label="Назва"><input class="input" value=${f.name} onInput=${set('name')} /><//>
      <div class="form-grid" style="grid-template-columns:1fr 1fr 1fr">
        <${Field} label="Одиниця"><input class="input" value=${f.unit} onInput=${set('unit')} /><//>
        <${Field} label="Привезли"><input class="input" inputmode="decimal" value=${f.delivered} onInput=${set('delivered')} /><//>
        <${Field} label="Використали"><input class="input" inputmode="decimal" value=${f.used} onInput=${set('used')} /><//>
      </div>
      <${Field} label="Примітка"><input class="input" value=${f.note} onInput=${set('note')} placeholder="запас на підрізку" /><//>
      <button class="btn btn-yellow block" onClick=${save}>Зберегти</button>
      ${s.id && manager && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${async () => { if (!confirm('Прибрати з обліку?')) return; await mutate(() => api.deleteRow('stock_items', s.id)); onClose(); }}>Прибрати з обліку</button>`}
    </div>
  <//>`;
}
