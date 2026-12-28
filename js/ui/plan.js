// План обʼєкта з мітками: завантажений план (фото, скан, схема) + фото прихованих робіт, пришпилені до місця.
import { html, useState, useRef } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, mutate, useMediaUrl, toast } from '../data/api.js';
import { LAYERS } from '../data/domain.js';
import { Chips, Sheet, Field, Media, PhotoPick, Viewer, Empty } from './kit.js';
import { dateLong } from '../lib/format.js';

export function Plan({ b, editable = false, light = false, entryId = null, onAddPhoto }) {
  const floors = b.floors;
  const [floorId, setFloorId] = useState(floors[0]?.id || null);
  const [layer, setLayer] = useState('all');
  const [sel, setSel] = useState(null);
  const [picking, setPicking] = useState(!!entryId);
  const [draft, setDraft] = useState(null);
  const [floorSheet, setFloorSheet] = useState(false);
  const floor = floors.find((f) => f.id === floorId) || floors[0];
  const planMedia = floor?.plan_media_id ? b.media[floor.plan_media_id] : null;
  const planUrl = useMediaUrl(planMedia);
  const pins = b.pins.filter((p) => p.floor_id === floor?.id && (layer === 'all' || p.layer === layer));
  const usedLayers = [...new Set(b.pins.filter((p) => p.floor_id === floor?.id).map((p) => p.layer))];
  const box = useRef(null);

  const onPlanClick = (e) => {
    if (!picking || !editable) return;
    const r = box.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    const entry = entryId ? b.entries.find((x) => x.id === entryId) : null;
    setDraft({ object_id: b.object.id, floor_id: floor.id, x, y, layer: entry?.layer || 'electric', title: entry ? (entry.text || '').split(/[.:]/)[0].slice(0, 60) : '', note: entry?.text || '', room_id: entry?.room_id || null, entry_id: entry?.id || null, media_id: entry?.media_ids?.[0] || null });
    setPicking(false);
  };

  if (!floor) return html`<${Empty}>${editable ? html`Плану ще немає. <button class="btn btn-yellow sm mt12" onClick=${() => setFloorSheet(true)}>Додати план</button>` : 'План ще не додано.'}<//>
    <${FloorSheet} open=${floorSheet} b=${b} onClose=${() => setFloorSheet(false)} />`;

  return html`
    ${floors.length > 1 || editable ? html`<div class="center-row"><div class="grow"><${Chips} sm solid=${light} items=${floors.map((f) => ({ id: f.id, label: f.name }))} value=${floor.id} onChange=${(v) => { setFloorId(v); setSel(null); }} /></div>${editable && html`<button class="icon-btn" aria-label="Поверхи й план" onClick=${() => setFloorSheet(true)}><${Icon} name="settings" size=${18} /></button>`}</div>` : null}
    ${usedLayers.length > 1 && html`<div class="mt8"><${Chips} sm items=${[{ id: 'all', label: 'Усі шари' }, ...usedLayers.map((l) => ({ id: l, label: LAYERS[l]?.label || l }))]} value=${layer} onChange=${setLayer} /></div>`}
    ${picking && html`<div class="note-info mt8">Торкніться місця на плані, де зроблено фото. <button style="text-decoration:underline;font-weight:700" onClick=${() => setPicking(false)}>Скасувати</button></div>`}
    <div class=${`plan-box mt12${picking ? ' picking' : ''}`} ref=${box} onClick=${onPlanClick}>
      ${planUrl ? html`<img src=${planUrl} alt=${`План: ${floor.name}`} draggable="false" />` : html`<div style="aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;color:#5E5E5E;font-size:13px;padding:24px;text-align:center">${editable ? 'Завантажте фото плану, скан БТІ, PDF-скриншот чи схему від руки' : 'План ще не завантажено'}</div>`}
      ${pins.map((p) => html`<button class=${`plan-pin${sel?.id === p.id ? ' sel' : ''}`} key=${p.id} aria-label=${p.title || LAYERS[p.layer]?.label} onClick=${(e) => { e.stopPropagation(); if (!picking) setSel(p); }} style=${`left:${p.x}%;top:${p.y}%;background:${LAYERS[p.layer]?.color || '#fff'}`}>${LAYERS[p.layer]?.short || '•'}</button>`)}
    </div>
    <div class="legend mt8" style=${light ? '' : 'color:var(--text2)'}>${Object.entries(LAYERS).filter(([k]) => usedLayers.includes(k)).map(([k, v]) => html`<span><i style=${`width:10px;height:10px;border-radius:50%;background:${v.color};display:inline-block`}></i>${v.label}</span>`)}</div>
    ${editable && !picking && html`<div class="row-btns mt12"><button class="btn btn-yellow grow" onClick=${() => { if (!planUrl) { toast('Спершу завантажте план'); setFloorSheet(true); return; } setPicking(true); setSel(null); }}><${Icon} name="pin" size=${16} /> Додати мітку</button>${onAddPhoto && html`<button class="btn btn-ghost" onClick=${onAddPhoto}><${Icon} name="camera" size=${16} /></button>`}</div>`}
    ${sel && html`<${PinCard} p=${sel} b=${b} light=${light} editable=${editable} onClose=${() => setSel(null)} onEdit=${() => { setDraft(sel); setSel(null); }} />`}
    <${PinSheet} draft=${draft} b=${b} onClose=${() => setDraft(null)} key=${draft ? draft.id || `${draft.x}-${draft.y}` : 'none'} />
    <${FloorSheet} open=${floorSheet} b=${b} floor=${floor} onClose=${() => setFloorSheet(false)} />`;
}

function PinCard({ p, b, light, editable, onClose, onEdit }) {
  const [view, setView] = useState(false);
  const m = p.media_id ? b.media[p.media_id] : null;
  const entry = p.entry_id ? b.entries.find((e) => e.id === p.entry_id) : null;
  const room = b.rooms.find((r) => r.id === p.room_id);
  const photos = entry ? entry.media_ids.map((id) => b.media[id]).filter(Boolean) : m ? [m] : [];
  return html`<div class="card mt12">
    <div class="between" style="align-items:center"><span class="h-sub">${p.title || LAYERS[p.layer]?.label}</span><button class="icon-btn" style="width:36px;height:36px" aria-label="Закрити" onClick=${onClose}><${Icon} name="x" size=${16} /></button></div>
    <div class="meta mt4">${[LAYERS[p.layer]?.label, room?.name, entry && dateLong(entry.created_at), entry && entry.author_name].filter(Boolean).join(' · ')}</div>
    ${photos.length > 0 && html`<div class="grid4 mt12">${photos.slice(0, 4).map((x, i) => html`<${Media} m=${x} alt=${p.title} style="height:72px" onClick=${() => setView(i)} />`)}</div>`}
    ${p.note && html`<p class="txt mt12">${p.note}</p>`}
    ${editable && html`<div class="row-btns mt12"><button class="btn btn-ghost sm" onClick=${onEdit}><${Icon} name="edit" size=${14} /> Змінити</button><button class="btn btn-ghost sm" style="color:#FF9C82" onClick=${async () => { if (confirm('Прибрати мітку з плану?')) { await mutate(() => api.deletePin(p.id)); onClose(); } }}>Прибрати</button></div>`}
    ${view !== false && html`<${Viewer} items=${photos} index=${view} captions=${photos.map(() => p.note)} onClose=${() => setView(false)} />`}
  </div>`;
}

function PinSheet({ draft, b, onClose }) {
  const [f, setF] = useState(draft ? { ...draft } : null);
  const [file, setFile] = useState(null);
  const [pick, setPick] = useState(false);
  if (!draft || !f) return null;
  const hidden = b.entries.filter((e) => e.media_ids.length && (e.hidden_work || e.in_passport));
  const linked = f.entry_id ? b.entries.find((e) => e.id === f.entry_id) : null;
  const save = async () => {
    if (!f.title.trim()) { toast('Напишіть, що тут: наприклад, «Розетки над стільницею»'); return; }
    await mutate(() => api.savePin({ ...f, file }), 'Мітку збережено');
    onClose();
  };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${f.id ? 'Мітка на плані' : 'Нова мітка'}>
    <div class="stack g12">
      <${Field} label="Що тут"><input class="input" value=${f.title} onInput=${(e) => setF({ ...f, title: e.target.value })} placeholder="Розетки над стільницею" /><//>
      <div class="form-grid">
        <${Field} label="Шар"><select class="select" value=${f.layer} onChange=${(e) => setF({ ...f, layer: e.target.value })}>${Object.entries(LAYERS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}</select><//>
        <${Field} label="Кімната"><select class="select" value=${f.room_id || ''} onChange=${(e) => setF({ ...f, room_id: e.target.value || null })}><option value="">—</option>${b.rooms.map((r) => html`<option value=${r.id}>${r.name}</option>`)}</select><//>
      </div>
      <${Field} label="Пояснення для власника квартири"><textarea class="textarea" value=${f.note} onInput=${(e) => setF({ ...f, note: e.target.value })} placeholder="Кабель на 30 см нижче стелі. Не свердлити над розетками."></textarea><//>
      <div class="field"><span>Фото</span>
        ${linked ? html`<div class="card center-row">${b.media[linked.media_ids[0]] && html`<${Media} m=${b.media[linked.media_ids[0]]} style="width:56px;height:56px" />`}<span class="grow txt">${linked.text}</span><button class="btn btn-ghost xs" onClick=${() => setF({ ...f, entry_id: null, media_id: null })}>Відʼєднати</button></div>`
          : file ? html`<div class="center-row"><img src=${file.preview} alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover" /><button class="btn btn-ghost xs" onClick=${() => setFile(null)}>Прибрати</button></div>`
          : html`<div class="row-btns"><${PhotoPick} multiple=${false} label="Нове фото" onPick=${(fs) => setFile(fs[0])} />${hidden.length > 0 && html`<button class="btn btn-dark sm" onClick=${() => setPick(!pick)}>Зі стрічки</button>`}</div>`}
        ${pick && !linked && html`<div class="grid4 mt8">${hidden.slice(0, 16).map((e) => html`<${Media} m=${b.media[e.media_ids[0]]} alt=${e.text} style="height:72px" onClick=${() => { setF({ ...f, entry_id: e.id, media_id: e.media_ids[0], layer: e.layer || f.layer, room_id: e.room_id || f.room_id, note: f.note || e.text }); setPick(false); }} />`)}</div>`}
      </div>
      <button class="btn btn-yellow block" onClick=${save}>Зберегти мітку</button>
    </div>
  <//>`;
}

function FloorSheet({ open, b, floor, onClose }) {
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  if (!open) return null;
  return html`<${Sheet} open=${open} onClose=${onClose} title="План і поверхи">
    <div class="stack g12">
      ${floor && html`<div class="card"><span class="h-sub">${floor.name}</span>
        <p class="help mt4">Підійде фото паперового плану, скан БТІ, скриншот PDF від проєктанта або схема від руки.</p>
        <div class="mt12"><${PhotoPick} multiple=${false} label=${floor.plan_media_id ? 'Замінити план' : 'Завантажити план'} cls="btn btn-yellow sm" onPick=${async (fs) => { await mutate(() => api.saveFloor({ id: floor.id, object_id: b.object.id, name: floor.name, file: fs[0] }), 'План завантажено'); }} /></div></div>`}
      <${Field} label="Додати поверх чи частину"><div class="row-btns"><input class="input grow" value=${name} onInput=${(e) => setName(e.target.value)} placeholder="2 поверх, підвал, горище" /><button class="btn btn-dark" onClick=${async () => { if (!name.trim()) return; await mutate(() => api.saveFloor({ object_id: b.object.id, name: name.trim() }), 'Поверх додано'); setName(''); }}>Додати</button></div><//>
      <${Field} label=${`Кімнати${floor ? ` · ${floor.name}` : ''}`}><div class="chips wrap">${b.rooms.filter((r) => !floor || r.floor_id === floor.id).map((r) => html`<span class="chip sm">${r.name}</span>`)}</div>
        <div class="row-btns mt8"><input class="input grow" value=${room} onInput=${(e) => setRoom(e.target.value)} placeholder="Ванна на 2 поверсі" /><button class="btn btn-dark" onClick=${async () => { if (!room.trim()) return; await mutate(() => api.saveRoom({ object_id: b.object.id, floor_id: floor?.id || null, name: room.trim() }), 'Кімнату додано'); setRoom(''); }}>Додати</button></div><//>
    </div>
  <//>`;
}
