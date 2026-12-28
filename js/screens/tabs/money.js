// Оплати етапами: сплачено, до сплати, прострочено, утримання до приймання
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate } from '../../data/api.js';
import { budget, paidSum, overdue, scheduleFromStages, estimateTotal } from '../../data/domain.js';
import { Sheet, Field, Toggle, Bar } from '../../ui/kit.js';
import { uah, money, dateLong, isoDay, firstName, nWord } from '../../lib/format.js';
import { navigate } from '../../lib/router.js';
import { telegramShare, appUrl } from '../../lib/share.js';

export function MoneyTab({ b }) {
  const o = b.object;
  const [open, setOpen] = useState(null);
  const bud = budget(o, b.changes);
  const paid = paidSum(b.payments);
  const planned = b.payments.reduce((a, p) => a + Number(p.amount), 0);
  const pct = bud.total ? Math.round((paid / bud.total) * 100) : 0;
  const nextUnpaid = [...b.payments].filter((p) => p.status !== 'paid' && !p.retention).sort((x, y) => String(x.due_on || '9').localeCompare(String(y.due_on || '9')))[0];
  const fixDiff = () => mutate(() => api.savePayment({ ...nextUnpaid, amount: Number(nextUnpaid.amount) + (bud.total - planned) }), 'Графік оплат вирівняно');
  const remind = (p) => telegramShare(`${b.client ? firstName(b.client.full_name) + ', добрий день' : 'Добрий день'}! Нагадую про оплату «${p.title}»: ${uah(p.amount)}${p.due_on ? ` до ${dateLong(p.due_on)}` : ''}. Хід робіт і всі оплати:`, appUrl(`/c/${o.client_token}`));
  const spent = (b.receipts || []).filter((r) => r.paid_by !== 'client').reduce((a, r) => a + Number(r.total || 0), 0);
  const labour = (b.payouts || []).reduce((a, x) => a + Number(x.amount || 0), 0);
  const margin = bud.total - spent - labour;
  const est = o.estimate || [];
  const makeSchedule = async (adv) => {
    const rows = scheduleFromStages(b.stages, bud.total, { advancePct: adv });
    if (!rows.length) return;
    await mutate(async () => { for (const [i, r] of rows.entries()) await api.savePayment({ object_id: o.id, position: i + 1, status: 'planned', paid_at: null, ...r }); }, `Графік складено: ${nWord(rows.length, ['платіж', 'платежі', 'платежів'])}`);
  };
  return html`
    <a class="card" href=${`#/o/${o.id}/estimate`} style="display:block;text-decoration:none;color:inherit;margin-bottom:8px">
      <div class="between"><span class="row-title">Кошторис</span><span class="meta" style="color:var(--yellow)">${est.length ? 'відкрити й надіслати PDF' : 'скласти'}</span></div>
      <p class="meta mt4">${est.length ? `${nWord(est.length, ['позиція', 'позиції', 'позицій'])} на ${uah(estimateTotal(est))}` : 'Роботи й матеріали рядками, гарний документ для клієнта з вашою назвою'}</p>
    </a>
    <div class="card">
      <div class="between" style="align-items:flex-end"><div class="stack g4" style="gap:2px"><span class="meta">Оплачено</span><span class="num">${money(paid)} <small>з ${money(bud.total)} грн</small></span></div><span class="tag yellow">${pct}%</span></div>
      <div class="mt12"><${Bar} pct=${pct} /></div>
      ${Math.abs(planned - bud.total) > 0.5 && planned > 0 && html`<p class="help mt8" style="color:var(--alert-text)">Графік оплат (${uah(planned)}) не збігається з сумою кошторису і змін (${uah(bud.total)}).</p>${nextUnpaid && html`<button class="btn btn-ghost sm mt8" onClick=${fixDiff}>${bud.total > planned ? 'Додати' : 'Відняти'} ${uah(Math.abs(bud.total - planned))} ${bud.total > planned ? 'до платежу' : 'від платежу'} «${nextUnpaid.title}»</button>`}`}
    </div>
    ${b.payments.length === 0 && html`<div class="card mt12">
      <span class="row-title">Графіка оплат ще немає</span>
      ${bud.total > 0 && b.stages.length > 0 ? html`<p class="meta mt4">Складу графік з авансом, оплатами після ключових етапів і 5% утримання до здачі. Суми й дати можна змінити.</p>
        <div class="row mt12" style="gap:8px;flex-wrap:wrap">${[20, 30, 40].map((a) => html`<button class="btn btn-ghost sm" onClick=${() => makeSchedule(a)}>Аванс ${a}%</button>`)}</div>`
        : html`<p class="meta mt4">${bud.total ? 'Додайте етапи, щоб скласти графік автоматично.' : 'Вкажіть кошторис у налаштуваннях обʼєкта, щоб скласти графік автоматично.'}</p>`}
    </div>`}
    <div class="stack mt12">
      ${b.payments.map((p) => { const late = overdue(p); return html`<button class="list-row" key=${p.id} onClick=${() => setOpen(p)}>
        <span class="stage-mark" style=${`background:${p.status === 'paid' ? '#8E9196' : late ? 'var(--alert)' : 'transparent'};border:${p.status === 'paid' || late ? 0 : '2px solid #3A3A3A'}`}>${p.status === 'paid' ? '✓' : late ? '!' : ''}</span>
        <span class="grow stack" style="gap:2px"><span class="strong" style="font-size:14px">${p.title}</span><span class="meta" style=${late ? 'color:var(--alert-text)' : ''}>${p.status === 'paid' ? `сплачено ${p.paid_at ? dateLong(p.paid_at) : ''}` : late ? `прострочено з ${dateLong(p.due_on)}` : p.due_on ? `до ${dateLong(p.due_on)}` : 'дата не визначена'}${p.retention && !/утриман/i.test(p.title) ? ' · утримання до приймання' : ''}</span></span>
        <span class="strong" style="white-space:nowrap">${uah(p.amount)}</span>
      </button>`; })}
    </div>
    <button class="btn btn-ghost block mt12" onClick=${() => setOpen({ object_id: o.id, title: '', amount: '', due_on: '', status: 'planned', retention: false })}><${Icon} name="plus" size=${16} /> Додати платіж</button>
    <${PaySheet} p=${open} stages=${b.stages} onClose=${() => setOpen(null)} onRemind=${remind} key=${open?.id || 'new'} />

    <h2 class="h-sub mt24">Прибутковість</h2>
    <div class="card mt12">
      <div class="money-grid">
        <div><span class="meta">Кошторис і зміни</span><b>${money(bud.total)}</b></div>
        <div><span class="meta">Матеріали бригади</span><b>${money(spent)}</b></div>
        <div><span class="meta">Виплати майстрам</span><b>${money(labour)}</b></div>
        <div><span class="meta">Маржа</span><b style=${bud.total && margin < bud.total * 0.15 ? 'color:#FF7A59' : ''}>${money(margin)}${bud.total ? ` · ${Math.round((margin / bud.total) * 100)}%` : ''}</b></div>
      </div>
      <p class="help mt8">Матеріали беруться з чеків, роботи з виплат нижче. Маржа рахується з усіх запланованих виплат, сплачених і ні.</p>
    </div>

    <${Payouts} b=${b} />`;
}

// Розрахунок з майстрами за етапи, без табеля годин
function Payouts({ b }) {
  const [edit, setEdit] = useState(null);
  const team = (b.workers || []);
  const name = (id) => team.find((m) => m.id === id)?.full_name || 'майстер не на обʼєкті';
  const stage = (id) => b.stages.find((s) => s.id === id);
  const due = b.payouts.filter((p) => p.status !== 'paid');
  const readyOf = (p) => { const s = stage(p.stage_id); return !s || s.status === 'done'; };
  const byMember = team.map((m) => ({ m, now: due.filter((p) => p.member_id === m.id && readyOf(p)).reduce((a, p) => a + Number(p.amount), 0), due: due.filter((p) => p.member_id === m.id).reduce((a, p) => a + Number(p.amount), 0), paid: b.payouts.filter((p) => p.member_id === m.id && p.status === 'paid').reduce((a, p) => a + Number(p.amount), 0) })).filter((x) => x.due || x.paid);
  return html`
    <div class="between mt24"><h2 class="h-sub">Розрахунок з майстрами</h2><button class="btn btn-ghost sm" onClick=${() => setEdit({ object_id: b.object.id, stage_id: '', member_id: team[0]?.id || '', amount: '', status: 'planned', note: '' })}><${Icon} name="plus" size=${14} /> Виплата</button></div>
    <p class="help mt4">За кожен етап своя сума. Виплата «до сплати» стає доступною, коли етап закрито.</p>
    ${byMember.length > 0 && html`<div class="desk-grid mt12">${byMember.map((x) => html`<div class="card"><span class="row-title">${x.m.full_name}</span><p class="meta mt4">${x.now ? html`можна платити <b style="color:var(--text)">${uah(x.now)}</b>${x.due > x.now ? ` · ще ${uah(x.due - x.now)} після етапів` : ''}` : x.due ? `${uah(x.due)} після етапів` : `усе сплачено, ${uah(x.paid)}`}${x.paid && x.due ? ` · сплачено ${uah(x.paid)}` : ''}</p></div>`)}</div>`}
    <div class="stack mt12">
      ${b.payouts.length === 0 && html`<div class="empty">Виплат ще немає. Додайте суму за етап, щоб бачити собівартість і маржу.</div>`}
      ${b.payouts.map((p) => { const s = stage(p.stage_id); const ready = !s || s.status === 'done';
        return html`<button class="list-row" key=${p.id} onClick=${() => setEdit({ ...p, stage_id: p.stage_id || '', member_id: p.member_id || '' })}>
          <span class="stage-mark" style=${`background:${p.status === 'paid' ? '#8E9196' : ready ? 'var(--yellow)' : 'transparent'};border:${p.status === 'paid' || ready ? 0 : '2px solid #3A3A3A'}`}>${p.status === 'paid' ? '✓' : ''}</span>
          <span class="grow stack" style="gap:2px"><span class="strong" style="font-size:14px">${name(p.member_id)} · ${s?.name || p.note || 'без етапу'}</span><span class="meta">${p.status === 'paid' ? `сплачено ${p.paid_on ? dateLong(p.paid_on) : ''}` : ready ? 'етап закрито, можна платити' : `після етапу, ${s?.status === 'doing' ? `зараз ${s.progress}%` : 'ще не почато'}`}</span></span>
          <span class="strong" style="white-space:nowrap">${uah(p.amount)}</span>
        </button>`; })}
    </div>
    ${edit && html`<${PayoutSheet} p=${edit} b=${b} team=${team} onClose=${() => setEdit(null)} />`}`;
}

function PayoutSheet({ p, b, team, onClose }) {
  const [f, setF] = useState(p);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (patch = {}) => {
    if (!f.member_id || !(Number(f.amount) > 0)) return;
    await mutate(() => api.saveRow('payouts', { ...f, ...patch, amount: Number(f.amount), stage_id: f.stage_id || null }), 'Збережено');
    onClose();
  };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${p.id ? 'Виплата' : 'Нова виплата'}>
    <div class="stack g12">
      ${team.length === 0 && html`<p class="help" style="color:var(--alert-text)">Спочатку додайте майстрів на обʼєкт у вкладці «Інфо».</p>`}
      <div class="form-grid">
        <${Field} label="Кому"><select class="select" value=${f.member_id} onChange=${set('member_id')}>${team.map((m) => html`<option value=${m.id}>${m.full_name}</option>`)}</select><//>
        <${Field} label="За етап"><select class="select" value=${f.stage_id} onChange=${set('stage_id')}><option value="">інше</option>${b.stages.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select><//>
      </div>
      <div class="form-grid">
        <${Field} label="Сума, грн"><input class="input" type="number" min="0" value=${f.amount} onInput=${set('amount')} /><//>
        <${Field} label="Примітка"><input class="input" value=${f.note} onInput=${set('note')} placeholder="аванс, премія" /><//>
      </div>
      ${p.id && p.status !== 'paid' && html`<button class="btn btn-white block" onClick=${() => save({ status: 'paid', paid_on: isoDay() })}><${Icon} name="check" size=${16} /> Сплачено сьогодні</button>`}
      ${p.id && p.status === 'paid' && html`<button class="btn btn-ghost block" onClick=${() => save({ status: 'planned', paid_on: null })}>Повернути в несплачені</button>`}
      <button class="btn btn-yellow block" onClick=${() => save()} disabled=${!f.member_id || !(Number(f.amount) > 0)}>Зберегти</button>
      ${p.id && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${async () => { if (confirm('Видалити виплату?')) { await mutate(() => api.deleteRow('payouts', p.id)); onClose(); } }}>Видалити</button>`}
    </div>
  <//>`;
}

function PaySheet({ p, stages = [], onClose, onRemind }) {
  const [f, setF] = useState(p ? { ...p } : null);
  if (!p || !f) return null;
  const save = async (patch = {}) => { await mutate(() => api.savePayment({ ...f, ...patch, amount: Number(f.amount) || 0, due_on: f.due_on || null, stage_id: f.stage_id || null }), 'Збережено'); onClose(); };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${p.id ? p.title : 'Новий платіж'}>
    <div class="stack g12">
      <${Field} label="За що"><input class="input" value=${f.title} onInput=${(e) => setF({ ...f, title: e.target.value })} placeholder="Після плитки" /><//>
      <div class="form-grid">
        <${Field} label="Сума, грн"><input class="input" type="number" min="0" value=${f.amount} onInput=${(e) => setF({ ...f, amount: e.target.value })} /><//>
        <${Field} label="Строк"><input class="input" type="date" value=${f.due_on || ''} onInput=${(e) => setF({ ...f, due_on: e.target.value })} /><//>
      </div>
      <${Field} label="Після етапу"><select class="select" value=${f.stage_id || ''} onChange=${(e) => { const s = stages.find((x) => x.id === e.target.value); setF({ ...f, stage_id: e.target.value, due_on: f.due_on || s?.ends_on || '' }); }}><option value="">не привʼязано</option>${stages.map((s) => html`<option value=${s.id}>${s.name}${s.ends_on ? `, до ${dateLong(s.ends_on)}` : ''}</option>`)}</select><//>
      <${Toggle} checked=${f.retention} onChange=${(v) => setF({ ...f, retention: v })} label="Утримання до приймання" help="Клієнт сплачує після підписання акта, коли закрито всі зауваження" />
      ${p.id && p.status !== 'paid' && html`<button class="btn btn-white block" onClick=${() => save({ status: 'paid', paid_at: isoDay() })}><${Icon} name="check" size=${16} /> Позначити сплаченим сьогодні</button>`}
      ${p.id && p.status === 'paid' && html`<button class="btn btn-ghost block" onClick=${() => save({ status: 'planned', paid_at: null })}>Повернути в несплачені</button>`}
      ${p.id && p.status !== 'paid' && html`<button class="btn btn-dark block" onClick=${() => onRemind(p)}><${Icon} name="send" size=${16} /> Нагадати клієнту в Telegram</button>`}
      <button class="btn btn-yellow block" onClick=${() => save()}>Зберегти</button>
      ${p.id && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${async () => { if (confirm('Видалити платіж?')) { await mutate(() => api.deletePayment(p.id)); onClose(); } }}>Видалити</button>`}
    </div>
  <//>`;
}
