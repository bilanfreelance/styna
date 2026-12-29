// Мапа обʼєктів (макет 3): фільтри, мітки за статусом, надіслати обʼєкт працівнику
import { html, useState, useMemo, useEffect } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate } from '../data/api.js';
import { enrich, addr, decisions } from '../data/derive.js';
import { kindIcon, MAP_STATE, mapState } from '../lib/pins.js';
import { orderStops, buildRoute, googleRoute, km } from '../lib/route.js';
import { OBJECT_STATUS } from '../data/domain.js';
import { Chips, StatusChip, Bar, Sheet, Loading, ErrorBox } from '../ui/kit.js';
import { MapView } from '../ui/mapview.js';
import { navigate } from '../lib/router.js';
import { nearbyStores, STORE_FILTERS } from '../lib/stores.js';
import { telegramShare, mapsLink, telegramChat } from '../lib/share.js';
import { dateLong, isoDay, addDays, time, dative, firstName, nWord } from '../lib/format.js';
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
  const [showStores, setShowStores] = useState(localStorage.getItem('styna:map:stores') === '1');
  const [stores, setStores] = useState({ list: [], state: '' });
  const [shop, setShop] = useState(null);
  const [storeCat, setStoreCat] = useState('all');
  const [routeOpen, setRouteOpen] = useState(false);
  const [route, setRoute] = useState(null);
  const toggleStores = () => { const v = !showStores; setShowStores(v); localStorage.setItem('styna:map:stores', v ? '1' : '0'); if (!v) setShop(null); };
  useEffect(() => {
    if (!showStores || !ov || stores.state) return;
    setStores({ list: [], state: 'loading' });
    nearbyStores(enrich(ov)).then((list) => setStores({ list, state: 'ok' })).catch((e) => setStores({ list: [], state: 'error', msg: e.message }));
  }, [showStores, ov]);
  const pick = (id) => { if (String(id).startsWith('shop:')) { setShop(stores.list.find((s) => s.id === id) || null); return; } setShop(null); setSel(id); };
  const shown = objs.filter(FILTERS.find((f) => f.id === filter).test).filter((o) => o.lat && o.lng);
  useEffect(() => { if (!sel && shown.length) setSel((shown.find((o) => o.status === 'in_progress') || shown[0]).id); }, [ov]);
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;

  const cur = objs.find((o) => o.id === sel) || null;
  const alertIds = new Set(decisions(ov, objs).map((d) => d.object.id));
  const stateColor = (o) => MAP_STATE[mapState(o, alertIds)].color;
  const routeNo = (id) => { const i = route?.stops?.findIndex((s) => s.id === id); return i >= 0 ? String(i + 1) : ''; };
  const noPin = objs.filter((o) => !o.lat || !o.lng).filter((o) => !['handed_over'].includes(o.status));
  const points = shown.map((o) => {
    const st = OBJECT_STATUS[o.status];
    const warn = o.warranty.some((w) => w.status === 'new');
    return { id: o.id, lat: o.lat, lng: o.lng, color: stateColor(o), icon: kindIcon(o.kind), label: addr(o), aria: `${addr(o)}, ${o.kind}, ${alertIds.has(o.id) ? 'потребує рішення' : st.label}${warn ? ', гарантійна заявка' : ''}`, selected: o.id === sel, mark: routeNo(o.id) };
  }).concat(showStores ? stores.list.filter((s) => storeCat === 'all' || s.cat === storeCat).map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, shop: true, aria: `${s.name}, ${s.kind}`, selected: false })) : []);

  return html`<div class="screen">
    <div class="top">
      <h1 style="font-size:26px;font-weight:800;letter-spacing:-.04em">Мапа <span style="color:var(--muted)">обʼєктів</span></h1>
      <div class="center-row" style="gap:8px">
        <button class="btn btn-ghost sm" onClick=${() => setRouteOpen(true)}><${Icon} name="nav" size=${16} /> Маршрут на день</button>
        <button class="icon-btn" aria-label="Знайти адресу" onClick=${() => setSearch(true)}><${Icon} name="search" size=${18} stroke=${2} /></button>
      </div>
    </div>
    <div class="center-row mt12" style="gap:8px;align-items:center"><div class="grow" style="min-width:0"><${Chips} items=${FILTERS.map((f) => ({ ...f, n: objs.filter(f.test).length })).filter((f) => f.id === 'all' || f.n > 0 || f.id === filter)} value=${filter} onChange=${(v) => { setFilter(v); setSel(null); }} /></div>
      <button class=${`chip${showStores ? ' on' : ''}`} style="flex-shrink:0" aria-pressed=${showStores} onClick=${toggleStores}>${showStores ? (stores.state === 'loading' ? 'Магазини…' : `Магазини ${stores.list.length}`) : 'Магазини'}</button></div>
    ${showStores && stores.state === 'error' && html`<p class="help mt8" style="color:var(--alert-text)">${stores.msg}</p>`}
    ${showStores && stores.state === 'ok' && html`<div class="mt8"><${Chips} items=${STORE_FILTERS.map((f) => ({ ...f, n: stores.list.filter((s) => f.id === 'all' || s.cat === f.id).length }))} value=${storeCat} onChange=${(v) => { setStoreCat(v); setShop(null); }} /></div>`}
    <div class="map-layout mt12">
    <aside class="map-aside desk-only">
      ${cur && html`<div class="card map-aside-card">${worker ? html`<${WorkerCard} o=${cur} />` : html`<${OwnerCard} o=${cur} members=${ov.members} dispatches=${ov.dispatches} key=${cur.id} />`}</div>`}
      <div class="meta mt16">${nWord(shown.length, ['обʼєкт', 'обʼєкти', 'обʼєктів'])} на мапі</div>
      <div class="stack mt8" style="gap:6px">${shown.map((o) => html`<button class=${`list-row${o.id === sel ? ' sel' : ''}`} key=${o.id} onClick=${() => { setSel(o.id); setFocus({ lat: o.lat, lng: o.lng, bottom: 0, key: Date.now() }); }}>
        <span class="dot" style=${`background:${stateColor(o)}`}></span>
        <span class="grow stack" style="gap:2px;min-width:0"><span class="row-title ellipsis">${addr(o)}</span><span class="meta ellipsis">${[OBJECT_STATUS[o.status].label, o.client?.full_name].filter(Boolean).join(' · ')}</span></span>
        ${o.status === 'in_progress' && html`<span class="strong" style="font-size:13px">${o.progress}%</span>`}
      </button>`)}</div>
    </aside>
    <div class="map-main" style="position:relative">
      <${MapView} points=${points} onSelect=${pick} height="max(460px, calc(100dvh - 230px))" fitKey=${filter} focus=${focus} route=${route} />
      <div class="map-legend">${Object.entries(MAP_STATE).map(([k, v]) => html`<span key=${k}><i style=${`background:${v.color}`}></i>${v.label}</span>`)}</div>
      ${route && html`<div class="map-routebar"><span class="grow ellipsis">${route.title}: ${nWord(route.stops.length, ['обʼєкт', 'обʼєкти', 'обʼєктів'])} · ${route.total}</span><button class="btn btn-ghost xs" onClick=${() => setRouteOpen(true)}>Список</button><button class="btn btn-ghost xs" onClick=${() => setRoute(null)}>Сховати</button></div>`}
      ${shown.length === 0 && html`<div class="map-empty">${objs.length === 0 ? (worker ? 'Вас ще не додали до жодного обʼєкта.' : html`Обʼєктів ще немає. <a href="#/objects/new">Додати перший</a>`) : 'У цьому фільтрі обʼєктів з міткою немає.'}</div>`}
      ${!worker && noPin.length > 0 && html`<a class="map-nopin" href=${`#/o/${noPin[0].id}/edit`}>${noPin.length === 1 ? '1 обʼєкт' : `${noPin.length} обʼєкти`} без мітки: поставити</a>`}
      ${shop && html`<div class="map-sheet shop-sheet"><${ShopCard} s=${shop} onClose=${() => setShop(null)} /></div>`}
      ${cur && !shop && html`<div class="map-sheet mob-only">${worker ? html`<${WorkerCard} o=${cur} />` : html`<${OwnerCard} o=${cur} members=${ov.members} dispatches=${ov.dispatches} key=${cur.id} />`}</div>`}
    </div>
    </div>
    <${Sheet} open=${routeOpen} onClose=${() => setRouteOpen(false)} title="Маршрут на день">
      <${RouteSheet} objs=${objs} members=${ov.members} worker=${worker} me=${s.member} current=${route} onShow=${(r) => { setRoute(r); setRouteOpen(false); setFilter('all'); }} />
    <//>
    <${Sheet} open=${search} onClose=${() => setSearch(false)} title="Знайти обʼєкт">
      <${SearchList} objs=${objs} onPick=${(id) => { const o = objs.find((x) => x.id === id); setFilter('all'); setSel(id); setSearch(false); if (o?.lat) setFocus({ lat: o.lat, lng: o.lng, bottom: window.innerWidth >= 1100 ? 0 : 260, key: Date.now() }); else if (!worker) navigate(`/o/${id}/edit`); }} />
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
    <div class="row-btns mt12"><a class="btn btn-white sm grow" href=${`#/o/${o.id}`}>Відкрити обʼєкт</a>${o.lat && html`<a class="btn btn-ghost sm" href=${mapsLink(o.lat, o.lng, addr(o) + ', ' + o.city)} target="_blank" rel="noopener"><${Icon} name="nav" size=${16} /> Маршрут</a>`}</div>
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
    <a class="btn btn-white block mt8" href=${`#/o/${o.id}`}>Відкрити обʼєкт</a>
    ${o.foreman?.telegram_username && html`<a class="btn btn-dark block mt8" href=${telegramChat(o.foreman.telegram_username)} target="_blank" rel="noopener">Написати прорабу</a>`}`;
}

function ShopCard({ s, onClose }) {
  return html`<div class="between" style="align-items:flex-start;gap:12px"><div class="stack" style="gap:2px;min-width:0"><span class="row-title">${s.name}</span><span class="meta">${[s.kind, s.street].filter(Boolean).join(' · ')}</span></div>
      <button class="icon-btn" style="width:36px;height:36px" aria-label="Закрити" onClick=${onClose}><${Icon} name="x" size=${16} /></button></div>
    ${s.hours && html`<div class="meta mt8" style="color:var(--text2)">Години роботи: ${s.hours}</div>`}
    <div class="row-btns mt12"><a class="btn btn-yellow sm grow" href=${mapsLink(s.lat, s.lng, s.name)} target="_blank" rel="noopener"><${Icon} name="nav" size=${16} /> Маршрут</a>${s.phone && html`<a class="btn btn-ghost sm" href=${`tel:${s.phone.replace(/[^+\d]/g, '')}`}>Подзвонити</a>`}</div>
    <p class="help mt8">Дані OpenStreetMap: години й телефон можуть бути застарілими.</p>`;
}

// Маршрут на день: обʼєкти бригади в порядку обʼїзду, час у дорозі, надіслати в Telegram
function RouteSheet({ objs, members, worker, me, current, onShow }) {
  const inWork = objs.filter((o) => o.status === 'in_progress' && o.lat && o.lng);
  const crew = worker ? [] : members.filter((m) => m.role === 'worker' && inWork.some((o) => o.worker_ids?.includes(m.id)));
  const [who, setWho] = useState(worker ? me.id : 'all');
  const [fromMe, setFromMe] = useState(false);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const pickObjs = who === 'all' ? inWork : inWork.filter((o) => o.worker_ids?.includes(who));
  const whoName = who === 'all' ? 'Усі обʼєкти в роботі' : (members.find((m) => m.id === who)?.full_name || '');

  const calc = async () => {
    setBusy(true);
    let start = null;
    if (fromMe && navigator.geolocation) {
      start = await new Promise((ok) => navigator.geolocation.getCurrentPosition((p) => ok({ id: 'me', lat: p.coords.latitude, lng: p.coords.longitude, me: true }), () => ok(null), { timeout: 8000 }));
    }
    const stops = orderStops(pickObjs.map((o) => ({ id: o.id, lat: o.lat, lng: o.lng, o })), start);
    const pts = start ? [start, ...stops] : stops;
    const r = pts.length > 1 ? await buildRoute(pts) : { exact: true, coords: pts.map((p) => [p.lng, p.lat]), legs: [] };
    const min = r.legs.reduce((a, l) => a + l.min, 0), dist = r.legs.reduce((a, l) => a + l.km, 0);
    const total = pts.length > 1 ? `${min >= 60 ? `${Math.floor(min / 60)} год ${min % 60} хв` : `${min} хв`} у дорозі, ${dist.toFixed(1).replace('.', ',')} км` : 'один обʼєкт';
    setRes({ stops, start, legs: start ? r.legs : [null, ...r.legs], allLegs: r.legs, exact: r.exact, coords: r.coords, total, title: who === 'all' ? 'Маршрут' : firstName(whoName), key: Date.now(), gmaps: googleRoute(stops) });
    setBusy(false);
  };
  useEffect(() => { setRes(null); }, [who, fromMe]);

  const send = () => {
    const lines = [`Маршрут на ${dateLong(new Date())}:`, ...res.stops.map((s, i) => `${i + 1}. ${addr(s.o)}${s.o.entrance ? ` (${s.o.entrance})` : ''}${s.o.stage ? `: ${s.o.stage.name.toLowerCase()}` : ''}`), `У дорозі: ${res.total}`, `Навігація: ${res.gmaps}`];
    telegramShare(lines.join('\n'));
  };

  return html`<div class="stack g12">
    ${!worker && html`<div><span class="meta">Чий маршрут</span><div class="chips wrap mt8" style="margin:0;padding:0">
      <button class=${`chip sm${who === 'all' ? ' on' : ''}`} onClick=${() => setWho('all')}>Усі в роботі ${inWork.length}</button>
      ${crew.map((m) => html`<button class=${`chip sm${who === m.id ? ' on' : ''}`} onClick=${() => setWho(m.id)}>${firstName(m.full_name)} ${inWork.filter((o) => o.worker_ids?.includes(m.id)).length}</button>`)}
    </div></div>`}
    <label class="center-row" style="gap:10px;font-size:14px"><input type="checkbox" checked=${fromMe} onChange=${(e) => setFromMe(e.target.checked)} /> Почати з мого місця</label>
    ${pickObjs.length === 0 ? html`<div class="empty">Немає обʼєктів у роботі з міткою на мапі.</div>`
      : !res ? html`<button class="btn btn-yellow block" onClick=${calc} disabled=${busy}>${busy ? 'Рахую маршрут…' : `Скласти маршрут: ${nWord(pickObjs.length, ['обʼєкт', 'обʼєкти', 'обʼєктів'])}`}</button>`
      : html`
        <div class="card"><div class="row-title">${res.total}</div><p class="meta mt4">${res.exact ? 'Час за дорогами, без заторів.' : 'Сервер маршрутів не відповів, тому відстань пораховано по прямій з запасом на дороги.'}</p></div>
        <div class="stack" style="gap:6px">
          ${res.start && html`<div class="list-row" style="min-height:52px"><span class="stage-mark" style="width:24px;height:24px;font-size:11px;background:#2F3237;color:#fff">•</span><span class="grow row-title">Ваше місце</span></div>`}
          ${res.stops.map((s, i) => html`<div class="list-row" key=${s.id}>
            <span class="stage-mark" style="width:24px;height:24px;font-size:12px;background:var(--yellow);color:#000">${i + 1}</span>
            <span class="grow stack" style="gap:2px;min-width:0"><span class="row-title ellipsis">${addr(s.o)}</span><span class="meta ellipsis">${[s.o.stage?.name, s.o.entrance].filter(Boolean).join(' · ')}</span></span>
            ${res.legs[i] && html`<span class="meta" style="white-space:nowrap">${res.legs[i].min} хв</span>`}
          </div>`)}
        </div>
        <div class="row-btns"><button class="btn btn-yellow grow" onClick=${() => onShow(res)}>Показати на мапі</button><a class="btn btn-ghost" href=${res.gmaps} target="_blank" rel="noopener">Google Maps</a></div>
        <button class="btn btn-ghost block" onClick=${send}><${Icon} name="send" size=${16} /> Надіслати маршрут у Telegram</button>`}
    <p class="help">Порядок обʼїзду рахується від найближчого обʼєкта до наступного. Маршрути будує безкоштовний сервіс OSRM на даних OpenStreetMap.</p>
  </div>`;
}
