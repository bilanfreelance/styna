// Дефекти й доробки: фото проблеми, відповідальний, строк, «виправлено» з фото
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate } from '../../data/api.js';
import { Sheet, Field, Media, PhotoPick, Empty, Viewer, Chips } from '../../ui/kit.js';
import { dateLong, isoDay, addDays, firstName, nWord } from '../../lib/format.js';
import { telegramShare, appUrl } from '../../lib/share.js';

export function DefectsTab({ b, manager, me }) {
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const [f, setF] = useState('open');
  const team = [b.foreman, ...(b.workers || [])].filter(Boolean).filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i);
  const name = (id) => team.find((m) => m.id === id)?.full_name || '';
  const t = isoDay();
  const open = b.defects.filter((d) => d.status === 'open');
  const list = (f === 'open' ? open : f === 'mine' ? open.filter((d) => d.assignee_id === me.id) : b.defects.filter((d) => d.status === 'fixed'));
  const late = open.filter((d) => d.due_on && d.due_on < t).length;
  const room = (id) => b.rooms.find((r) => r.id === id)?.name;
  const stage = (id) => b.stages.find((s) => s.id === id)?.name;
  const send = (d) => telegramShare(`Доробка на ${b.object.title}: ${d.title}${d.due_on ? `. Строк: ${dateLong(d.due_on)}` : ''}. Відмітьте «Виправлено» з фото в Styna:`, appUrl(`/o/${b.object.id}?t=defects`));
  return html`
    <div class="grid2">
      <div class="card"><span class="meta">Відкриті</span><div class="num mt4" style="font-size:20px">${open.length}</div></div>
      <div class="card"><span class="meta">Прострочені</span><div class="num mt4" style=${`font-size:20px;${late ? 'color:#FF7A59' : ''}`}>${late}</div></div>
    </div>
    <button class="btn btn-yellow block mt12" onClick=${() => setEdit({ object_id: b.object.id, title: '', room_id: '', stage_id: '', assignee_id: '', due_on: isoDay(addDays(new Date(), 3)) })}><${Icon} name="flag" size=${16} /> Додати дефект</button>
    <div class="mt12"><${Chips} sm items=${[{ id: 'open', label: 'Відкриті', n: open.length }, ...(manager ? [] : [{ id: 'mine', label: 'Мої' }]), { id: 'fixed', label: 'Виправлені' }]} value=${f} onChange=${setF} /></div>
    <div class="stack mt12">
      ${list.length === 0 && html`<${Empty}>${f === 'fixed' ? 'Виправлених ще немає.' : 'Відкритих дефектів немає. Сюди потрапляють недоліки, які помітили прораб або клієнт.'}<//>`}
      ${list.map((d) => { const isLate = d.status === 'open' && d.due_on && d.due_on < t;
        return html`<div class="card" key=${d.id}>
          <div class="center-row" style="align-items:flex-start;gap:12px">
            ${d.media_id && b.media[d.media_id] && html`<${Media} m=${b.media[d.media_id]} alt="Фото дефекту" style="width:56px;height:56px;flex:0 0 56px" onClick=${() => setView(b.media[d.media_id])} />`}
            <div class="grow stack" style="gap:4px">
              <span class="row-title">${d.title}</span>
              <span class="meta">${[room(d.room_id), stage(d.stage_id), d.source === 'client' ? `від клієнта: ${d.created_by_name}` : d.created_by_name].filter(Boolean).join(' · ')}</span>
              <span class="meta" style=${isLate ? 'color:var(--alert-text)' : ''}>${d.status === 'fixed' ? `виправлено ${dateLong(d.fixed_at)}` : `${d.assignee_id ? firstName(name(d.assignee_id)) : 'відповідального не призначено'}${d.due_on ? ` · до ${dateLong(d.due_on)}` : ''}${isLate ? ' · прострочено' : ''}`}</span>
            </div>
            ${d.fixed_media_id && b.media[d.fixed_media_id] && html`<${Media} m=${b.media[d.fixed_media_id]} alt="Фото після виправлення" style="width:56px;height:56px;flex:0 0 56px" onClick=${() => setView(b.media[d.fixed_media_id])} />`}
          </div>
          ${d.status === 'open' && html`<div class="row mt12" style="gap:8px;flex-wrap:wrap">
            <${PhotoPick} multiple=${false} capture=${true} cls="btn btn-white sm" label="Виправлено, з фото" onPick=${([x]) => mutate(() => api.saveRow('defects', { id: d.id, status: 'fixed', fixed_at: new Date().toISOString(), fixFile: x }), 'Відмічено як виправлене')} />
            <button class="btn btn-ghost sm" onClick=${() => mutate(() => api.saveRow('defects', { id: d.id, status: 'fixed', fixed_at: new Date().toISOString() }), 'Відмічено як виправлене')}>Без фото</button>
            ${manager && html`<button class="btn btn-ghost sm" onClick=${() => setEdit({ ...d, room_id: d.room_id || '', stage_id: d.stage_id || '', assignee_id: d.assignee_id || '', due_on: d.due_on || '' })}>Змінити</button>`}
            ${manager && d.assignee_id && html`<button class="btn btn-ghost sm" onClick=${() => send(d)}><${Icon} name="telegram" size=${14} /> ${firstName(name(d.assignee_id))}</button>`}
          </div>`}
          ${d.status === 'fixed' && manager && html`<button class="meta mt8" style="color:var(--grey)" onClick=${() => mutate(() => api.saveRow('defects', { id: d.id, status: 'open', fixed_at: null }), 'Дефект знову відкрито')}>Повернути в роботу</button>`}
        </div>`; })}
    </div>
    ${view && html`<${Viewer} items=${[view]} onClose=${() => setView(null)} />`}
    ${edit && html`<${DefectSheet} d=${edit} b=${b} team=${team} manager=${manager} onClose=${() => setEdit(null)} />`}`;
}

function DefectSheet({ d, b, team, manager, onClose }) {
  const [f, setF] = useState(d);
  const [file, setFile] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.title.trim()) return;
    const row = { ...f, title: f.title.trim(), room_id: f.room_id || null, stage_id: f.stage_id || null, assignee_id: f.assignee_id || null, due_on: f.due_on || null, ...(file ? { file } : {}) };
    await mutate(() => api.saveRow('defects', row), d.id ? 'Збережено' : 'Дефект додано');
    onClose();
  };
  const del = async () => { if (!confirm('Видалити дефект?')) return; await mutate(() => api.deleteRow('defects', d.id)); onClose(); };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${d.id ? 'Дефект' : 'Новий дефект'}>
    <div class="stack g12">
      <${Field} label="Що не так"><input class="input" value=${f.title} onInput=${set('title')} placeholder="Скол на плитці біля дверей" /><//>
      <div class="form-grid">
        <${Field} label="Кімната"><select class="select" value=${f.room_id} onChange=${set('room_id')}><option value="">не вказано</option>${b.rooms.map((r) => html`<option value=${r.id}>${r.name}</option>`)}</select><//>
        <${Field} label="Етап"><select class="select" value=${f.stage_id} onChange=${set('stage_id')}><option value="">не вказано</option>${b.stages.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select><//>
      </div>
      ${manager && html`<div class="form-grid">
        <${Field} label="Хто виправляє"><select class="select" value=${f.assignee_id} onChange=${set('assignee_id')}><option value="">не призначено</option>${team.map((m) => html`<option value=${m.id}>${m.full_name}</option>`)}</select><//>
        <${Field} label="Строк"><input class="input" type="date" value=${f.due_on} onInput=${set('due_on')} /><//>
      </div>`}
      ${!d.id && html`<${PhotoPick} multiple=${false} capture=${true} cls="btn btn-dark block" label=${file ? 'Фото додано, замінити' : 'Сфотографувати дефект'} onPick=${([x]) => setFile(x)} />`}
      <button class="btn btn-yellow block" onClick=${save} disabled=${!f.title.trim()}>${d.id ? 'Зберегти' : 'Додати дефект'}</button>
      ${d.id && manager && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${del}>Видалити</button>`}
    </div>
  <//>`;
}
