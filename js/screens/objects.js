// Список обʼєктів з пошуком і фільтрами
import { html, useState, useMemo } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData } from '../data/api.js';
import { enrich, addr } from '../data/derive.js';
import { OBJECT_STATUS } from '../data/domain.js';
import { Chips, StatusChip, Bar, Loading, ErrorBox, Empty } from '../ui/kit.js';
import { dateLong, uah, isoDay, addDays, nWord } from '../lib/format.js';
import { navigate } from '../lib/router.js';
import { useSession } from '../data/session.js';

const F = [
  { id: 'active', label: 'Активні', test: (o) => ['lead', 'estimate', 'in_progress'].includes(o.status) },
  { id: 'work', label: 'У роботі', test: (o) => o.status === 'in_progress' },
  { id: 'done', label: 'Здані', test: (o) => ['handed_over', 'warranty'].includes(o.status) },
  { id: 'all', label: 'Усі', test: () => true },
];

export function Objects({ query = {} }) {
  const s = useSession();
  const worker = s.member.role === 'worker';
  const { data: ov, error } = useData(() => api.overview(), []);
  const objs = useMemo(() => (ov ? enrich(ov) : []), [ov]);
  const [f, setF] = useState('active');
  const [q, setQ] = useState('');
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;

  const pick = query.pick;
  const until = isoDay(addDays(new Date(), 13));
  let list = objs.filter(F.find((x) => x.id === f).test);
  if (query.today) list = objs.filter((o) => o.todayEntries.length);
  if (query.pay) list = objs.filter((o) => o.payments.some((p) => p.status !== 'paid' && p.due_on && p.due_on <= until));
  if (pick) list = objs.filter((o) => (pick === 'estimate' ? true : o.status !== 'lead'));
  list = list.filter((o) => `${addr(o)} ${o.client?.full_name || ''} ${o.district}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => OBJECT_STATUS[a.status].order === OBJECT_STATUS[b.status].order ? (a.due_date || '9').localeCompare(b.due_date || '9') : ({ in_progress: 0, estimate: 1, lead: 2, warranty: 3, handed_over: 3 }[a.status] - { in_progress: 0, estimate: 1, lead: 2, warranty: 3, handed_over: 3 }[b.status]));

  const PICK = { entry: ['Куди додати запис?', (o) => `/o/${o.id}/entry`], change: ['Для якого обʼєкта зміна?', (o) => `/o/${o.id}/change`], estimate: ['Для якого обʼєкта кошторис?', (o) => `/o/${o.id}/estimate`], defect: ['Де дефект?', (o) => `/o/${o.id}?t=defects`], materials: ['Для якого обʼєкта матеріали?', (o) => `/o/${o.id}?t=materials`] };
  const title = PICK[pick] ? PICK[pick][0] : query.today ? 'Записи сьогодні' : query.pay ? 'Очікуємо оплат' : null;
  const go = (o) => navigate(PICK[pick] ? PICK[pick][1](o) : query.today ? `/o/${o.id}/report` : `/o/${o.id}`);

  return html`<div class="screen">
    <div class="top">
      <h1 style="font-size:26px;font-weight:800;letter-spacing:-.04em">${title ? title : html`${worker ? 'Мої обʼєкти' : 'Обʼєкти'} <span style="color:var(--muted)">${objs.length}</span>`}</h1>
      ${!worker && !title ? html`<a class="icon-btn yellow" href="#/objects/new" aria-label="Новий обʼєкт"><${Icon} name="plus" stroke=${2.2} /></a>` : title ? html`<a class="icon-btn" href="#/objects" aria-label="Усі обʼєкти"><${Icon} name="x" /></a>` : html`<span class="spacer44"></span>`}
    </div>
    <input class="input mt12" placeholder="Пошук: вулиця, клієнт, район" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Пошук обʼєктів" />
    ${!title && html`<div class="mt12"><${Chips} items=${F.map((x) => ({ ...x, n: objs.filter(x.test).length }))} value=${f} onChange=${setF} /></div>`}
    <div class="stack mt12 desk-grid">
      ${list.length === 0 && html`<${Empty}>${worker ? 'Вас ще не додали до жодного обʼєкта. Попросіть прораба.' : objs.length === 0 ? html`Додайте перший обʼєкт: адресу, клієнта і дату здачі. Етапи створяться за шаблоном.<div class="mt12"><a class="btn btn-yellow sm" href="#/objects/new">Додати обʼєкт</a></div>` : 'У цьому фільтрі обʼєктів немає.'}<//>`}
      ${list.map((o) => {
        const pay = query.pay && o.payments.filter((p) => p.status !== 'paid' && p.due_on && p.due_on <= until);
        return html`<button class="card" style="text-align:left;width:100%" key=${o.id} onClick=${() => go(o)}>
          <div class="between" style="align-items:center"><span class="row-title ellipsis">${addr(o)}</span><${StatusChip} status=${o.status} /></div>
          <div class="meta mt4">${[o.client?.full_name, o.kind, o.area_m2 && `${o.area_m2} м²`].filter(Boolean).join(' · ')}</div>
          ${o.status === 'in_progress' && html`<div class="center-row mt12"><div class="grow"><${Bar} pct=${o.progress} /></div><span class="strong" style="font-size:12px">${o.progress}%</span></div>
            <div class="between mt8"><span class="meta" style="color:var(--text2)">${o.stageLabel}</span><span class="meta">здача ${o.due_date ? dateLong(o.due_date) : '—'}</span></div>`}
          ${(o.status === 'lead' || o.status === 'estimate') && html`<div class="meta mt8" style="color:var(--text2)">${o.status === 'lead' ? 'Замір' : 'Старт'} ${o.start_date ? dateLong(o.start_date) : 'не заплановано'}</div>`}
          ${query.today && html`<div class="meta mt8" style="color:var(--yellow)">${nWord(o.todayEntries.length, ['запис', 'записи', 'записів'])} сьогодні · ${o.reportToday?.status === 'sent' ? 'звіт надіслано' : 'відкрити звіт дня'}</div>`}
          ${pay && pay.map((p) => html`<div class="between mt8"><span class="meta" style="color:var(--text2)">${p.title}</span><span class="strong">${uah(p.amount)} · ${dateLong(p.due_on)}</span></div>`)}
        </button>`;
      })}
    </div>
  </div>`;
}
