// «Сьогодні» для майстра: куди їхати, що робити, як зайти
import { html, useMemo } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData } from '../data/api.js';
import { enrich, addr } from '../data/derive.js';
import { Avatar, Bar, Loading, ErrorBox, Empty } from '../ui/kit.js';
import { weekdayLong, isoDay, dateLong, firstName, when, nWord } from '../lib/format.js';
import { mapsLink, telegramChat } from '../lib/share.js';

export function WorkerHome() {
  const { data: ov, error } = useData(() => api.overview(), []);
  const objs = useMemo(() => (ov ? enrich(ov) : []), [ov]);
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;
  const me = ov.me;
  const today = isoDay();
  const mine = ov.dispatches.filter((d) => d.member_id === me.id && d.for_date >= today).sort((a, b) => a.for_date.localeCompare(b.for_date));
  const active = objs.filter((o) => o.status === 'in_progress');
  const myToday = ov.entriesToday.filter((e) => e.author_id === me.id);
  const myDefects = (ov.defects || []).filter((d) => d.status === 'open' && d.assignee_id === me.id).sort((x, y) => (x.due_on || '9').localeCompare(y.due_on || '9'));
  const myReq = (ov.material_requests || []).filter((r) => r.author_id === me.id && ['approved', 'rejected', 'bought'].includes(r.status) && r.decided_at && (Date.now() - new Date(r.decided_at)) < 3 * 86400000);
  const RQ = { approved: 'погоджено, прораб купує', rejected: 'відхилено', bought: 'куплено, вже в обліку' };

  return html`<div class="screen">
    <div class="top">
      <div class="stack" style="gap:2px"><span class="meta">${weekdayLong()}</span><span style="font-size:15px;font-weight:600">${ov.company.name} · ${me.full_name}</span></div>
      <${Avatar} name=${me.full_name} href="#/settings" />
    </div>
    <h1 class="mt24" style="font-size:44px;font-weight:800;letter-spacing:-.05em;line-height:1">Привіт, <span style="color:var(--yellow)">${firstName(me.full_name)}</span></h1>
    <p class="txt txt2 mt8">${myToday.length ? `Сьогодні ви додали ${nWord(myToday.length, ['запис', 'записи', 'записів'])}.` : 'Фото робіт додавайте одразу: так прораб і клієнт бачать прогрес без дзвінків.'}</p>

    ${mine.length > 0 && html`<div class="between mt24"><h2 class="h-section">Завдання</h2></div>
      <div class="stack mt12">${mine.map((d) => { const o = objs.find((x) => x.id === d.object_id); if (!o) return null; return html`<div class="card" key=${d.id}>
        <div class="between"><span class="meta">${d.for_date === today ? 'сьогодні' : dateLong(d.for_date)}</span><span class="meta">надіслано ${when(d.sent_at)}</span></div>
        <a class="row-title mt4" style="display:block;color:#fff;text-decoration:none" href=${`#/o/${o.id}`}>${addr(o)}</a>
        <p class="txt mt4">${d.task || 'Завдання не вказано'}</p>
        <p class="meta mt4">${[o.entrance, o.door_code && `код ${o.door_code}`].filter(Boolean).join(' · ')}</p>
        <div class="row-btns mt12"><a class="btn btn-yellow sm grow" href=${mapsLink(o.lat, o.lng, addr(o) + ', ' + o.city)} target="_blank" rel="noopener"><${Icon} name="nav" size=${14} /> Навігація</a><a class="btn btn-ghost sm" href=${`#/o/${o.id}/entry`}><${Icon} name="camera" size=${14} /> Фото</a></div>
      </div>`; })}</div>`}

    ${myDefects.length > 0 && html`<div class="between mt24"><h2 class="h-section">Мої <span>доробки</span></h2><span class="meta">${myDefects.length}</span></div>
      <div class="stack mt12">${myDefects.map((d) => { const o = objs.find((x) => x.id === d.object_id); if (!o) return null; const late = d.due_on && d.due_on < today; return html`<a class="list-row" key=${d.id} href=${`#/o/${o.id}?t=defects`}>
        <span class="dot" style=${`background:${late ? '#FF7A59' : '#FFC83D'}`}></span>
        <span class="grow stack" style="gap:3px"><span class="row-title">${d.title}</span><span class="meta">${addr(o)}${d.due_on ? ` · ${late ? 'строк був' : 'до'} ${dateLong(d.due_on)}` : ''}${d.source === 'client' ? ' · від клієнта' : ''}</span></span>
      </a>`; })}</div>`}

    ${myReq.length > 0 && html`<div class="stack mt16">${myReq.map((r) => { const o = objs.find((x) => x.id === r.object_id); return html`<a class="list-row" key=${r.id} href=${`#/o/${r.object_id}?t=materials`}>
      <span class="dot" style=${`background:${r.status === 'rejected' ? '#FF7A59' : '#9A9A9A'}`}></span>
      <span class="grow stack" style="gap:3px"><span class="row-title">Заявка на матеріали: ${RQ[r.status]}</span><span class="meta">${o ? addr(o) : ''}${r.status === 'rejected' && r.comment ? ` · ${r.comment}` : ''}</span></span>
    </a>`; })}</div>`}

    <div class="between mt24"><h2 class="h-section">Мої <span>обʼєкти</span></h2><span class="meta">${active.length}</span></div>
    <div class="stack mt12">
      ${active.length === 0 && html`<${Empty}>Вас ще не додали до обʼєкта. Попросіть прораба.<//>`}
      ${active.map((o) => html`<a class="card" style="display:block;color:inherit;text-decoration:none" href=${`#/o/${o.id}`} key=${o.id}>
        <div class="between"><span class="row-title">${addr(o)}</span><span class="meta">${o.progress}%</span></div>
        <div class="mt8"><${Bar} pct=${o.progress} /></div>
        <div class="between mt8"><span class="meta" style="color:var(--text2)">Зараз: ${o.stageLabel}</span>${o.foreman && html`<span class="meta">прораб ${firstName(o.foreman.full_name)}</span>`}</div>
      </a>`)}
    </div>
  </div>`;
}
