// Мапа обʼєктів (макет 3): фільтри, мітки за статусом, надіслати обʼєкт працівнику
import { html, useState, useMemo, useEffect } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate } from '../data/api.js';
import { enrich, addr } from '../data/derive.js';
import { OBJECT_STATUS } from '../data/domain.js';
import { Chips, StatusChip, Bar, Sheet, Loading, ErrorBox } from '../ui/kit.js';
import { MapView } from '../ui/mapview.js';
import { navigate } from '../lib/router.js';
import { telegramShare, mapsLink, telegramChat } from '../lib/share.js';
import { dateLong, isoDay, addDays, time, dative, firstName } from '../lib/format.js';
import { useSession } from '../data/session.js';

const FILTERS = [
  { id: 'all', label: 'Усі', test: () => true },
  { id: 'work', label: 'У роботі', test: (o) => o.status === 'in_progress' },
  { id: 'lead', label: 'Замір і кошторис', test: (o) => o.status === 'lead' || o.status === 'estimate' },
  { id: 'done', label: 'Гарантія', test: (o) => o.status === 'handed_over' || o.status === 'warranty' },
];

export function MapScreen({ query }) {
  const s = useSession();
  const worker = s.member.role === 'worker';
  const { data: ov, error } = useData(() => api.overview(), []);
  const objs = useMemo(() => (ov ? enrich(ov) : []), [ov]);
  const [filter, setFilter] = useState('all');
  const [sel, setSel] = useState(query?.o || null);
  const [search, setSearch] = useState(false);
  const [focus, setFocus] = useState(null);
  const shown = objs.filter(FILTERS.find((f) => f.id === filter).test).filter((o) => o.lat && o.lng);
  useEffect(() => { if (!sel && shown.length) setSel((shown.find((o) => o.status === 'in_progress') || shown[0]).id); }, [ov]);
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;

  const cur = objs.find((o) => o.id === sel) || null;
  const noPin = objs.filter((o) => !o.lat || !o.lng).filter((o) => !['handed_over'].includes(o.status));
  const points = shown.map((o) => {
    const st = OBJECT_STATUS[o.status];
    const warn = o.warranty.some((w) => w.status === 'new');
    return { id: o.id, lat: o.lat, lng: o.lng, color: warn ? '#FF7A59' : st.color, hollow: o.status === 'lead' || o.status === 'estimate', label: addr(o), aria: `${addr(o)}, ${st.label}`, selected: o.id === sel, mark: o.id === sel && o.status === 'in_progress' ? '' : '' };
  });

  return html`<div class="screen">
    <div class="top">
      <h1 style="font-size:26px;font-weight:800;letter-spacing:-.04em">Мапа <span style="color:var(--muted)">обʼєктів</span></h1>
      <button class="icon-btn" aria-label="Знайти адресу" onClick=${() => setSearch(true)}><${Icon} name="search" size=${18} stroke=${2} /></button>
    </div>
    <div class="mt12"><${Chips} items=${FILTERS.map((f) => ({ ...f, n: objs.filter(f.test).length }))} value=${filter} onChange=${(v) => { setFilter(v); setSel(null); }} /></div>
    <div class="mt12" style="position:relative">
      <${MapView} points=${points} onSelect=${setSel} height="max(460px, calc(100dvh - 230px))" fitKey=${filter} focus=${focus} />
      ${shown.length === 0 && html`<div class="map-empty">${objs.length === 0 ? (worker ? 'Вас ще не додали до жодного обʼєкта.' : html`Обʼєктів ще немає. <a href="#/objects/new">Додати перший</a>`) : 'У цьому фільтрі обʼєктів з міткою немає.'}</div>`}
      ${!worker && noPin.length > 0 && html`<a class="map-nopin" href=${`#/o/${noPin[0].id}/edit`}>${noPin.length === 1 ? '1 обʼєкт' : `${noPin.length} обʼєкти`} без мітки: поставити</a>`}
      ${cur && html`<div class="map-sheet">${worker ? html`<${WorkerCard} o=${cur} />` : html`<${OwnerCard} o=${cur} members=${ov.members} dispatches=${ov.dispatches} key=${cur.id} />`}</div>`}
    </div>
    <${Sheet} open=${search} onClose=${() => setSearch(false)} title="Знайти обʼєкт">
      <${SearchList} objs=${objs} onPick=${(id) => { const o = objs.find((x) => x.id === id); setFilter('all'); setSel(id); setSearch(false); if (o?.lat) setFocus({ lat: o.lat, lng: o.lng, bottom: 260, key: Date.now() }); else if (!worker) navigate(`/o/${id}/edit`); }} />
    <//>
  </div>`;
}

function SearchList({ objs, onPick }) {
  const [q, setQ] = useState('');
  const list = objs.filter((o) => `${addr(o)} ${o.client?.full_name || ''} ${o.district}`.toLowerCase().includes(q.toLowerCase()));
  return html`<input class="input" autofocus placeholder="Вулиця, клієнт або район" value=${q} onInput=${(e) => setQ(e.target.value)} />
    <div class="stack mt12">${list.map((o) => html`<button class="list-row" onClick=${() => onPick(o.id)}><span class="dot" style=${`background:${OBJECT_STATUS[o.status].color}`}></span><span class="grow stack" style="gap:2px"><span class="row-title">${addr(o)}</span><span class="meta">${o.client?.full_name || 'без клієнта'} · ${o.district || o.city}</span></span>${!o.lat && html`<span class="tag">без мітки</span>`}</button>`)}</div>`;
}

function OwnerCard({ o, members, dispatches }) {
  const team = [...o.workers, ...members.filter((m) => m.role === 'worker' && !o.worker_ids?.includes(m.id))];
  const [who, setWho] = useState(team[0]?.id || null);
  const tomorrow = isoDay(addDays(new Date(), 1));
  const [day, setDay] = useState(tomorrow);
  const [task, setTask] = useState(o.stage ? `${o.stage.name.toLowerCase()}${o.stage.status === 'doing' ? ', продовжити' : ', почати'}` : '');
  const [edit, setEdit] = useState(false);
  const w = team.find((m) => m.id === who);
  const last = dispatches.filter((d) => d.object_id === o.id && d.member_id === who).sort((a, b) => b.sent_at.localeCompare(a.sent_at))[0];
  const sentNow = last && Date.now() - new Date(last.sent_at) < 12 * 3600000;
  const send = async () => {
    const lines = [`Обʼєкт на ${dateLong(day)}: ${addr(o)}, ${o.city}`, o.entrance && `Як зайти: ${o.entrance}`, o.door_code && `Код домофону: ${o.door_code}`, task && `Завдання: ${task}`, `Навігація: ${mapsLink(o.lat, o.lng, addr(o) + ', ' + o.city)}`].filter(Boolean);
    await mutate(() => api.addDispatch({ object_id: o.id, member_id: who, task, for_date: day }));
    telegramShare(lines.join('\n'));
  };
  return html`
    <div class="between" style="align-items:center"><a href=${`#/o/${o.id}`} style="font-size:17px;font-weight:700;letter-spacing:-.02em;color:#fff;text-decoration:none" class="ellipsis">${addr(o)}</a><${StatusChip} status=${o.status} /></div>
    <div class="meta mt4">${[o.client?.full_name, o.stage && o.status === 'in_progress' ? `${o.stage.name}, етап ${o.stage.position} з ${o.stages.length}` : o.status === 'lead' ? `замір ${o.start_date ? dateLong(o.start_date) : ''}` : o.status === 'estimate' ? `старт ${o.start_date ? dateLong(o.start_date) : 'не визначено'}` : null].filter(Boolean).join(' · ')}</div>
    ${o.stages.length > 0 && html`<div class="center-row mt12"><div class="grow"><${Bar} pct=${o.progress} color=${OBJECT_STATUS[o.status].color === '#FFFFFF' ? '#9A9A9A' : OBJECT_STATUS[o.status].color} /></div><span class="strong" style="font-size:12px;color:var(--text3)">${o.progress}%</span></div>`}
    ${team.length > 0 && html`
      <div class="between mt12" style="border-top:1px solid rgba(255,255,255,.1);padding-top:12px"><span class="meta">Кому надіслати обʼєкт</span><span class="meta">адреса, вхід, завдання</span></div>
      <div class="chips mt8" style="margin:0;padding:0">${team.slice(0, 6).map((m) => html`<button class=${`chip sm${m.id === who ? ' on' : ''}`} onClick=${() => setWho(m.id)}>${firstName(m.full_name)}</button>`)}</div>
      ${edit
        ? html`<div class="form-grid mt8" style="grid-template-columns:120px 1fr"><input class="input" type="date" value=${day} onInput=${(e) => setDay(e.target.value)} /><input class="input" value=${task} onInput=${(e) => setTask(e.target.value)} placeholder="Що зробити" /></div>`
        : html`<button class="meta mt8 ellipsis" style="color:var(--text2);text-align:left;width:100%" onClick=${() => setEdit(true)}>${dateLong(day)}: ${task || 'додати завдання'} <span style="color:var(--yellow)">· змінити</span></button>`}
      ${sentNow
        ? html`<button class="btn btn-ghost block mt12" onClick=${send}>Надіслано ${dative(w?.full_name || '')} о ${time(last.sent_at)} · надіслати ще раз</button>`
        : html`<button class="btn btn-yellow block mt12" onClick=${send} disabled=${!who}><${Icon} name="send" size=${16} stroke=${2.2} /> Надіслати ${w ? dative(w.full_name) : ''} в Telegram</button>`}`}
    ${!o.lat && html`<p class="help mt8">Немає мітки на мапі. Поставте її в картці обʼєкта.</p>`}`;
}

function WorkerCard({ o }) {
  return html`<div class="between" style="align-items:center"><a href=${`#/o/${o.id}`} style="font-size:17px;font-weight:700;color:#fff;text-decoration:none">${addr(o)}</a><${StatusChip} status=${o.status} /></div>
    <div class="meta mt4">${[o.entrance, o.door_code && `код ${o.door_code}`].filter(Boolean).join(' · ') || o.city}</div>
    ${o.stage && html`<div class="meta mt4" style="color:var(--text2)">Зараз: ${o.stage.name}</div>`}
    <div class="row-btns mt12">
      <a class="btn btn-yellow grow" href=${mapsLink(o.lat, o.lng, addr(o) + ', ' + o.city)} target="_blank" rel="noopener"><${Icon} name="nav" size=${16} /> Навігація</a>
      <a class="btn btn-ghost" href=${`#/o/${o.id}/entry`}><${Icon} name="camera" size=${16} /> Фото</a>
    </div>
    ${o.foreman?.telegram_username && html`<a class="btn btn-dark block mt8" href=${telegramChat(o.foreman.telegram_username)} target="_blank" rel="noopener">Написати прорабу</a>`}`;
}
