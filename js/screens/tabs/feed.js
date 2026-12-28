// Стрічка обʼєкта: фото, голосові, записи з Telegram і застосунку
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate } from '../../data/api.js';
import { LAYERS } from '../../data/domain.js';
import { Media, Sheet, Viewer, Voice, Chips, Toggle, Field, Empty } from '../../ui/kit.js';
import { when, nWord, firstName } from '../../lib/format.js';
import { navigate } from '../../lib/router.js';

export function FeedTab({ b, manager, me }) {
  const [room, setRoom] = useState('all');
  const [open, setOpen] = useState(null);
  const photos = b.entries.reduce((a, e) => a + e.media_ids.filter((m) => !(b.media[m]?.mime || '').startsWith('audio')).length, 0);
  const voices = b.entries.filter((e) => e.kind === 'voice').length;
  const usedRooms = b.rooms.filter((r) => b.entries.some((e) => e.room_id === r.id));
  const list = b.entries.filter((e) => room === 'all' || (room === 'hidden' ? e.hidden_work : e.room_id === room));
  const pendingByEntry = Object.fromEntries(b.changes.filter((c) => c.entry_id).map((c) => [c.entry_id, c]));

  return html`
    <div class="between"><h2 class="h-card">Стрічка з обʼєкта</h2><span class="meta">${nWord(photos, ['фото', 'фото', 'фото'])} · ${nWord(voices, ['голосове', 'голосових', 'голосових'])}</span></div>
    <a class="btn btn-yellow block mt12" href=${`#/o/${b.object.id}/entry`}><${Icon} name="camera" size=${16} /> Додати фото чи голосове</a>
    ${(usedRooms.length > 0 || b.entries.some((e) => e.hidden_work)) && html`<div class="mt12"><${Chips} sm items=${[{ id: 'all', label: 'Усе' }, { id: 'hidden', label: 'Приховані роботи' }, ...usedRooms.map((r) => ({ id: r.id, label: r.name }))]} value=${room} onChange=${setRoom} /></div>`}
    <div class="stack mt12">
      ${list.length === 0 && html`<${Empty}>Записів ще немає. Бригада може скидати фото й голосові в Telegram-чат обʼєкта або додавати тут.<//>`}
      ${list.map((e) => {
        const first = b.media[e.media_ids[0]];
        const ch = pendingByEntry[e.id];
        const roomName = b.rooms.find((r) => r.id === e.room_id)?.name;
        return html`<button class="card tight center-row" key=${e.id} style="align-items:flex-start;text-align:left;width:100%" onClick=${() => setOpen(e)}>
          ${first ? html`<${Media} m=${first} alt=${e.text} style="width:96px;height:96px" />` : html`<div class="thumb" style="width:96px;height:96px;display:flex;align-items:center;justify-content:center;color:var(--grey)"><${Icon} name="doc" size=${28} /></div>`}
          <div class="grow stack" style="gap:6px">
            <span class="meta">${firstName(e.author_name)}${e.author_trade ? `, ${e.author_trade}` : ''} · ${when(e.created_at)}</span>
            <span class="txt" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${e.text || e.transcript || 'Без опису'}</span>
            <div class="tags">
              ${e.source === 'telegram' && html`<span class="tag">з Telegram${e.media_ids.length > 1 ? ` · ${e.media_ids.length} фото` : ''}</span>`}
              ${e.source === 'client' && html`<span class="tag">від клієнта</span>`}
              ${e.source === 'app' && e.media_ids.length > 1 && html`<span class="tag">${e.media_ids.length} фото</span>`}
              ${e.kind === 'voice' && html`<span class="tag">голосове ${Math.floor(e.duration / 60)}:${String(Math.round(e.duration % 60)).padStart(2, '0')}</span>`}
              ${roomName && html`<span class="tag">${roomName}</span>`}
              ${ch?.status === 'pending' && html`<span class="tag alert">чекає рішення</span>`}
              ${e.hidden_work && html`<span class="tag yellow">приховані роботи${e.layer ? ` · ${LAYERS[e.layer]?.label.toLowerCase()}` : ''}</span>`}
              ${!e.hidden_work && e.in_passport && html`<span class="tag yellow">у паспорті ремонту</span>`}
            </div>
          </div>
        </button>`;
      })}
    </div>
    <${EntrySheet} e=${open} b=${b} manager=${manager} me=${me} onClose=${() => setOpen(null)} />`;
}

function EntrySheet({ e, b, manager, me, onClose }) {
  const [view, setView] = useState(null);
  if (!e) return null;
  const media = e.media_ids.map((id) => b.media[id]).filter(Boolean);
  const pics = media.filter((m) => !(m.mime || '').startsWith('audio'));
  const voice = media.find((m) => (m.mime || '').startsWith('audio'));
  const canEdit = manager || e.author_id === me.id;
  const upd = (patch) => mutate(() => api.updateEntry(e.id, patch)).then(() => Object.assign(e, patch));
  const del = async () => { if (!confirm('Видалити запис зі стрічки?')) return; await mutate(() => api.deleteEntry(e.id), 'Запис видалено'); onClose(); };
  return html`<${Sheet} open=${!!e} onClose=${onClose} title=${`${firstName(e.author_name)} · ${when(e.created_at)}`}>
    <div class="stack g12">
      ${pics.length > 0 && html`<div class="grid4">${pics.map((m, i) => html`<${Media} m=${m} alt=${`Фото ${i + 1}`} style="height:80px" onClick=${() => setView(i)} />`)}</div>`}
      ${(e.kind === 'voice' || voice) && html`<div class="card"><${Voice} m=${voice} duration=${e.duration} who=${firstName(e.author_name)} />${e.transcript && html`<p class="txt txt2 mt12">«${e.transcript}»</p>`}${!e.transcript && html`<p class="help mt8">Розшифровка голосових зʼявиться після підключення AI на сервері.</p>`}</div>`}
      ${canEdit ? html`<${Field} label="Опис"><textarea class="textarea" value=${e.text} onChange=${(ev) => upd({ text: ev.target.value })}></textarea><//>` : html`<p class="txt">${e.text}</p>`}
      ${canEdit && html`
        <div class="form-grid">
          <${Field} label="Кімната"><select class="select" value=${e.room_id || ''} onChange=${(ev) => upd({ room_id: ev.target.value || null })}><option value="">не вказано</option>${b.rooms.map((r) => html`<option value=${r.id}>${r.name}</option>`)}</select><//>
          <${Field} label="Етап"><select class="select" value=${e.stage_id || ''} onChange=${(ev) => upd({ stage_id: ev.target.value || null })}><option value="">не вказано</option>${b.stages.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select><//>
        </div>
        <${Toggle} checked=${e.hidden_work} onChange=${(v) => upd({ hidden_work: v, in_passport: v || e.in_passport })} label="Приховані роботи" help="Кабель, труби, тепла підлога до закриття. Зараховується в обовʼязкові фото етапу." />
        ${e.hidden_work && html`<${Field} label="Що на фото"><select class="select" value=${e.layer || ''} onChange=${(ev) => upd({ layer: ev.target.value || null })}><option value="">не вказано</option>${Object.entries(LAYERS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}</select><//>`}
        <${Toggle} checked=${e.in_passport} onChange=${(v) => upd({ in_passport: v })} label="Показати в паспорті ремонту" help="Клієнт бачитиме це фото після здачі." />
        <div class="row-btns" style="flex-wrap:wrap">
          <button class="btn btn-dark sm" onClick=${() => { onClose(); navigate(`/o/${b.object.id}?t=plan&entry=${e.id}`); }}><${Icon} name="pin" size=${16} /> Позначити на плані</button>
          ${manager && html`<button class="btn btn-dark sm" onClick=${() => { onClose(); navigate(`/o/${b.object.id}/change?entry=${e.id}`); }}><${Icon} name="money" size=${16} /> Зробити зміну з ціною</button>`}
          <button class="btn btn-ghost sm" style="color:#FF9C82" onClick=${del}>Видалити</button>
        </div>`}
    </div>
    ${view !== null && html`<${Viewer} items=${pics} index=${view} captions=${pics.map(() => e.text)} onClose=${() => setView(null)} />`}
  <//>`;
}
