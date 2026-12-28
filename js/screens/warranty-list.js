// Гарантійні заявки від клієнтів
import { html, useState, useMemo } from '../lib/html.js';
import { api, useData, mutate } from '../data/api.js';
import { enrich, addr } from '../data/derive.js';
import { WARRANTY_STATUS, WARRANTY_REASONS } from '../data/domain.js';
import { Top, Chips, Loading, ErrorBox, Empty } from '../ui/kit.js';
import { when, dateLong } from '../lib/format.js';
import { AssignSheet } from './home.js';

export function WarrantyList() {
  const { data: ov, error } = useData(() => api.overview(), []);
  const objs = useMemo(() => (ov ? enrich(ov) : []), [ov]);
  const [f, setF] = useState('open');
  const [assign, setAssign] = useState(null);
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;
  const list = ov.warranty.filter((w) => (f === 'open' ? w.status !== 'done' : w.status === 'done')).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return html`<div class="screen">
    <${Top} title="Гарантійні заявки" backTo="/" />
    <div class="mt12"><${Chips} items=${[{ id: 'open', label: 'Відкриті', n: ov.warranty.filter((w) => w.status !== 'done').length }, { id: 'done', label: 'Виконані', n: ov.warranty.filter((w) => w.status === 'done').length }]} value=${f} onChange=${setF} /></div>
    <div class="stack mt12 desk-grid">
      ${list.length === 0 && html`<${Empty}>${f === 'open' ? 'Відкритих заявок немає.' : 'Виконаних заявок ще немає.'}<//>`}
      ${list.map((w) => { const o = objs.find((x) => x.id === w.object_id); const st = WARRANTY_STATUS[w.status]; return html`<div class="card" key=${w.id}>
        <div class="between" style="align-items:center"><span class="meta">№${w.number} · ${when(w.created_at)}</span><span class=${`tag ${st.tone}`}>${st.label}${w.scheduled_for ? ` на ${dateLong(w.scheduled_for)}` : ''}</span></div>
        <a class="row-title mt8" style="display:block;color:#fff;text-decoration:none" href=${`#/o/${o?.id}?t=info`}>${o ? addr(o) : ''}</a>
        <p class="txt mt4">${WARRANTY_REASONS.find((r) => r.id === w.reason)?.label || 'Інше'}${w.description ? `: ${w.description}` : ''}</p>
        <p class="meta mt4">${o?.client?.full_name || ''}${o?.client?.phone ? ` · ${o.client.phone}` : ''}</p>
        <div class="row-btns mt12">
          ${w.status === 'new' && html`<button class="btn btn-yellow sm grow" onClick=${() => setAssign({ object: o, ref: w })}>Призначити майстра</button>`}
          ${w.status === 'scheduled' && html`<button class="btn btn-white sm grow" onClick=${() => mutate(() => api.updateWarranty(w.id, { status: 'done' }), 'Заявку закрито')}>Виконано</button>`}
          ${w.status === 'done' && html`<button class="btn btn-ghost sm" onClick=${() => mutate(() => api.updateWarranty(w.id, { status: 'scheduled' }))}>Відкрити знову</button>`}
        </div>
      </div>`; })}
    </div>
    <${AssignSheet} item=${assign} onClose=${() => setAssign(null)} />
  </div>`;
}
