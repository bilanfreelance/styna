// Оплати етапами: сплачено, до сплати, прострочено, утримання до приймання
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate } from '../../data/api.js';
import { budget, paidSum, overdue } from '../../data/domain.js';
import { Sheet, Field, Toggle, Bar } from '../../ui/kit.js';
import { uah, money, dateLong, isoDay, firstName } from '../../lib/format.js';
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
  return html`
    <div class="card">
      <div class="between" style="align-items:flex-end"><div class="stack g4" style="gap:2px"><span class="meta">Оплачено</span><span class="num">${money(paid)} <small>з ${money(bud.total)} грн</small></span></div><span class="tag yellow">${pct}%</span></div>
      <div class="mt12"><${Bar} pct=${pct} /></div>
      ${Math.abs(planned - bud.total) > 0.5 && planned > 0 && html`<p class="help mt8" style="color:var(--alert-text)">Графік оплат (${uah(planned)}) не збігається з сумою кошторису і змін (${uah(bud.total)}).</p>${nextUnpaid && html`<button class="btn btn-ghost sm mt8" onClick=${fixDiff}>${bud.total > planned ? 'Додати' : 'Відняти'} ${uah(Math.abs(bud.total - planned))} ${bud.total > planned ? 'до платежу' : 'від платежу'} «${nextUnpaid.title}»</button>`}`}
    </div>
    <div class="stack mt12">
      ${b.payments.map((p) => { const late = overdue(p); return html`<button class="list-row" key=${p.id} onClick=${() => setOpen(p)}>
        <span class="stage-mark" style=${`background:${p.status === 'paid' ? '#8E9196' : late ? 'var(--alert)' : 'transparent'};border:${p.status === 'paid' || late ? 0 : '2px solid #3A3A3A'}`}>${p.status === 'paid' ? '✓' : late ? '!' : ''}</span>
        <span class="grow stack" style="gap:2px"><span class="strong" style="font-size:14px">${p.title}</span><span class="meta" style=${late ? 'color:var(--alert-text)' : ''}>${p.status === 'paid' ? `сплачено ${p.paid_at ? dateLong(p.paid_at) : ''}` : late ? `прострочено з ${dateLong(p.due_on)}` : p.due_on ? `до ${dateLong(p.due_on)}` : 'дата не визначена'}${p.retention ? ' · утримання до приймання' : ''}</span></span>
        <span class="strong" style="white-space:nowrap">${uah(p.amount)}</span>
      </button>`; })}
    </div>
    <button class="btn btn-ghost block mt12" onClick=${() => setOpen({ object_id: o.id, title: '', amount: '', due_on: '', status: 'planned', retention: false })}><${Icon} name="plus" size=${16} /> Додати платіж</button>
    <${PaySheet} p=${open} onClose=${() => setOpen(null)} onRemind=${remind} key=${open?.id || 'new'} />`;
}

function PaySheet({ p, onClose, onRemind }) {
  const [f, setF] = useState(p ? { ...p } : null);
  if (!p || !f) return null;
  const save = async (patch = {}) => { await mutate(() => api.savePayment({ ...f, ...patch, amount: Number(f.amount) || 0, due_on: f.due_on || null }), 'Збережено'); onClose(); };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${p.id ? p.title : 'Новий платіж'}>
    <div class="stack g12">
      <${Field} label="За що"><input class="input" value=${f.title} onInput=${(e) => setF({ ...f, title: e.target.value })} placeholder="Після плитки" /><//>
      <div class="form-grid">
        <${Field} label="Сума, грн"><input class="input" type="number" min="0" value=${f.amount} onInput=${(e) => setF({ ...f, amount: e.target.value })} /><//>
        <${Field} label="Строк"><input class="input" type="date" value=${f.due_on || ''} onInput=${(e) => setF({ ...f, due_on: e.target.value })} /><//>
      </div>
      <${Toggle} checked=${f.retention} onChange=${(v) => setF({ ...f, retention: v })} label="Утримання до приймання" help="Клієнт сплачує після підписання акта, коли закрито всі зауваження" />
      ${p.id && p.status !== 'paid' && html`<button class="btn btn-white block" onClick=${() => save({ status: 'paid', paid_at: isoDay() })}><${Icon} name="check" size=${16} /> Позначити сплаченим сьогодні</button>`}
      ${p.id && p.status === 'paid' && html`<button class="btn btn-ghost block" onClick=${() => save({ status: 'planned', paid_at: null })}>Повернути в несплачені</button>`}
      ${p.id && p.status !== 'paid' && html`<button class="btn btn-dark block" onClick=${() => onRemind(p)}><${Icon} name="send" size=${16} /> Нагадати клієнту в Telegram</button>`}
      <button class="btn btn-yellow block" onClick=${() => save()}>Зберегти</button>
      ${p.id && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${async () => { if (confirm('Видалити платіж?')) { await mutate(() => api.deletePayment(p.id)); onClose(); } }}>Видалити</button>`}
    </div>
  <//>`;
}
