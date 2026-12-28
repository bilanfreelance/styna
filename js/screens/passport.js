// Паспорт ремонту (макет 7): що в стінах по кімнатах, план з мітками, фото до оздоблення
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate } from '../data/api.js';
import { LAYERS } from '../data/domain.js';
import { Lines, Media, Viewer, Chips, PhotoPick, Loading, Empty } from '../ui/kit.js';
import { Plan } from '../ui/plan.js';
import { dateFull, nWord } from '../lib/format.js';

export function Passport({ token }) {
  const { data: b, error, loading } = useData(() => api.clientBundle(token), [token]);
  const [tab, setTab] = useState('walls');
  const [room, setRoom] = useState(null);
  const [pick, setPick] = useState(0);
  const [view, setView] = useState(null);
  if (loading && !b) return html`<${Loading} />`;
  if (!b) return html`<div class="screen no-nav"><div class="empty mt32">${error?.message || 'Посилання недійсне. Попросіть у компанії нове посилання на паспорт.'}</div></div>`;
  const o = b.object;
  const isPic = (id) => b.media[id] && !(b.media[id].mime || '').startsWith('audio');
  const hidden = b.entries.filter((e) => e.hidden_work && e.media_ids.some(isPic));
  const roomsWith = b.rooms.filter((r) => hidden.some((e) => e.room_id === r.id));
  const curRoom = room || roomsWith[0]?.id || null;
  const roomEntries = hidden.filter((e) => e.room_id === curRoom).sort((a, c) => a.created_at.localeCompare(c.created_at));
  const e = roomEntries[Math.min(pick, roomEntries.length - 1)];
  const passportPhotos = b.entries.filter((x) => (x.in_passport || x.hidden_work) && (!curRoom || x.room_id === curRoom)).flatMap((x) => x.media_ids.filter(isPic).map((m) => ({ m: b.media[m], src: x.source, text: x.text })));
  const title = e ? (e.text.split(':')[0] || '').slice(0, 60) : '';
  const done = ['handed_over', 'warranty'].includes(o.status);

  return html`<div class="screen no-nav">
    <div class="top">
      <span class="top-title">Паспорт ремонту</span>
      <a class="btn btn-white sm" style="height:44px" href=${`#/p/${token}/warranty`}>Гарантія і матеріали <${Icon} name="next" size=${14} stroke=${2.2} /></a>
    </div>
    <div class="hero mt12" style="padding:20px">
      <${Lines} w=${350} h=${128} variant="wave" opacity=${0.18} />
      <div style="position:relative;display:flex;flex-direction:column">
        <span class="meta" style="color:var(--text2)">${[b.client?.full_name, `${o.kind.toLowerCase()}${o.area_m2 ? ` ${String(o.area_m2).replace('.', ',')} м²` : ''}`].filter(Boolean).join(' · ')}</span>
        <h1 style="font-size:30px;font-weight:800;letter-spacing:-.04em;line-height:1.05;margin-top:6px">${o.title}${o.apartment && html`, <span style="color:var(--yellow)">${o.apartment}</span>`}</h1>
        <span class="meta" style="color:var(--text3);margin-top:6px">${done ? `Здано ${dateFull(o.handed_over_at)}` : 'Ремонт триває, паспорт наповнюється'} · «${b.company.name}»${b.foreman ? `, прораб ${b.foreman.full_name}` : ''}</span>
      </div>
    </div>

    <div class="mt12"><${Chips} solid items=${[{ id: 'walls', label: 'Що в стінах' }, { id: 'plan', label: 'План' }]} value=${tab} onChange=${setTab} /></div>

    ${tab === 'walls' && html`
      ${roomsWith.length > 1 && html`<div class="mt12"><${Chips} solid sm items=${roomsWith.map((r) => ({ id: r.id, label: r.name }))} value=${curRoom} onChange=${(v) => { setRoom(v); setPick(0); }} /></div>`}
      ${!e && html`<div class="mt12"><${Empty}>Фото прихованих робіт ще немає. Бригада додає їх перед штукатуркою та стяжкою.<//></div>`}
      ${e && html`<div class="card mt12">
        <div class="between"><h2 class="h-card">${title}</h2><span class="meta">${e.author_trade || ''}</span></div>
        <${Media} m=${b.media[e.media_ids.find(isPic)]} alt=${e.text} cls="thumb" style="margin-top:12px;width:100%;aspect-ratio:600/380;height:auto;border-radius:16px" onClick=${() => setView({ items: e.media_ids.filter(isPic).map((x) => b.media[x]), i: 0, text: e.text })} />
        ${e.layer && html`<div class="legend mt12"><span><i style=${`width:16px;height:3px;border-radius:2px;background:${e.layer === 'electric' ? '#D9A400' : LAYERS[e.layer].color};display:inline-block`}></i>${LAYERS[e.layer].label}</span>${e.layer === 'electric' ? html`<span><i style="width:16px;height:10px;border-radius:3px;background:rgba(255,122,89,.3);display:inline-block"></i>Не свердлити</span><span><i style="width:10px;height:10px;border-radius:2px;border:2px solid #2F3237;display:inline-block"></i>Коробка</span>` : null}</div>`}
        <p class="txt mt12" style="color:#1E1E1E">${e.text.includes(':') ? e.text.split(':').slice(1).join(':').trim() : e.text}</p>
        ${roomEntries.length > 1 && html`<div class="chips wrap mt12">${roomEntries.map((x, i) => html`<button class=${`chip sm${i === pick ? ' on' : ''}`} onClick=${() => setPick(i)}>Стіна ${i + 1}</button>`)}</div>`}
      </div>`}
      <div class="card mt8">
        <div class="between"><h2 class="h-sub">${curRoom ? `Фото: ${(b.rooms.find((r) => r.id === curRoom)?.name || 'кімната').toLowerCase()}` : 'Фото стін до оздоблення'}</h2><span class="meta">${nWord(passportPhotos.length, ['фото', 'фото', 'фото'])}</span></div>
        <div class="grid4 mt12" style="gap:6px">
          ${passportPhotos.slice(0, 11).map((p, i) => html`<${Media} m=${p.m} alt=${p.text} badge=${p.src === 'client' ? 'Ваше фото' : null} style="height:72px;border-radius:12px" onClick=${() => setView({ items: passportPhotos.map((x) => x.m), i, text: p.text })} />`)}
          <${PhotoPick} cls="add-tile" multiple=${false} label="Додати фото в паспорт" onPick=${(fs) => mutate(() => api.clientAddPhoto(token, { file: fs[0], room_id: curRoom }), 'Фото додано в паспорт')}><span style="height:72px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px"><${Icon} name="plus" size=${18} />Додати фото</span><//>
        </div>
        <p class="help mt8">Свої фото (наприклад, де стоїть шафа чи що змінили потім) додавайте сюди, щоб усе було в одному місці.</p>
      </div>`}

    ${tab === 'plan' && html`<div class="card mt12"><${Plan} b=${b} light=${true} editable=${false} /><p class="help mt12">Торкніться мітки, щоб побачити фото проводки чи труб у цьому місці.</p></div>`}

    ${view && html`<${Viewer} items=${view.items} index=${view.i} captions=${view.items.map(() => view.text)} onClose=${() => setView(null)} />`}
  </div>`;
}
