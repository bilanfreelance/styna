// Етапи: послідовність, прогрес, обовʼязкові фото прихованих робіт
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate } from '../../data/api.js';
import { hiddenPhotoCount, stageBlocked, checklistLeft, defaultChecklist } from '../../data/domain.js';
import { Sheet, Field, Toggle, Bar } from '../../ui/kit.js';
import { range, dateLong, dateNum } from '../../lib/format.js';
import { navigate } from '../../lib/router.js';

export function StagesTab({ b, manager }) {
  const [open, setOpen] = useState(null);
  const rows = b.stages;
  if (!rows.length) return html`<div class="empty">Етапів ще немає.${manager ? html`<br /><button class="btn btn-yellow sm mt12" onClick=${() => mutate(() => api.addTemplateStages(b.object.id), 'Етапи додано за шаблоном')}>Додати етапи за шаблоном «${b.object.kind}»</button>` : ''}</div>`;
  return html`
    <div class="stack g4">
      ${rows.map((s) => {
        const now = s.status === 'doing', done = s.status === 'done';
        const bl = stageBlocked(s, b.entries);
        return html`<button class=${`stage-row${now ? ' now' : ''}`} key=${s.id} onClick=${() => setOpen(s)} aria-label=${`${s.name}, ${done ? 'виконано' : now ? 'зараз' : 'далі'}`}>
          <span class="stage-mark" style=${`background:${done ? '#8E9196' : now ? 'var(--yellow)' : 'transparent'};border:${!done && !now ? '2px solid #3A3A3A' : '0'}`}>${done ? '✓' : ''}</span>
          <span class="grow stack" style="gap:2px">
            <span style=${`font-size:14px;font-weight:600;color:${now ? 'var(--yellow)' : done ? '#fff' : 'var(--grey)'}`}>${s.name}${now && s.progress ? ` · ${s.progress}%` : ''}</span>
            ${s.hidden_work && s.required_photos > 0 && !done && html`<span class="meta" style=${bl ? 'color:var(--alert-text)' : ''}>${bl ? `фото прихованих робіт: ${bl.have} з ${bl.need}` : `фото прихованих робіт є`}</span>`}
            ${now && (s.checklist || []).length > 0 && html`<span class="meta">чек-лист: ${s.checklist.length - checklistLeft(s)} з ${s.checklist.length}</span>`}
            ${done && html`<span class="meta" style=${s.accepted_at ? 'color:var(--yellow)' : ''}>${s.accepted_at ? `прийнято клієнтом ${dateNum(s.accepted_at)}` : (b.defects || []).some((d) => d.stage_id === s.id && d.status === 'open') ? 'є невиправлений дефект, прийом після виправлення' : 'чекає прийому клієнтом'}</span>`}
          </span>
          <span class="meta" style=${now ? 'color:#fff' : ''}>${range(s.starts_on, s.ends_on)}</span>
        </button>`;
      })}
    </div>
    ${manager && html`<button class="btn btn-ghost block mt12" onClick=${() => setOpen({ object_id: b.object.id, name: '', starts_on: '', ends_on: '', status: 'todo', progress: 0, hidden_work: false, required_photos: 0 })}><${Icon} name="plus" size=${16} /> Додати етап</button>`}
    <p class="help mt12">Етап не закривається, доки не відмічено чек-лист і немає фото прихованих робіт (електрика, труби, тепла підлога). Після закриття клієнт приймає етап на своїй сторінці одним натиском.</p>
    <${StageSheet} s=${open} b=${b} manager=${manager} onClose=${() => setOpen(null)} key=${open?.id || 'new'} />`;
}

function StageSheet({ s, b, manager, onClose }) {
  const [f, setF] = useState(s ? { ...s } : null);
  if (!s || !f) return null;
  const have = s.id ? hiddenPhotoCount(s, b.entries) : 0;
  const need = Number(f.required_photos) || 0;
  const blocked = f.hidden_work && need > 0 && have < need;
  const checklist = f.checklist || [];
  const left = checklist.filter((c) => !c.done).length;
  const [newItem, setNewItem] = useState('');
  const toggle = (i) => setF({ ...f, checklist: checklist.map((c, k) => (k === i ? { ...c, done: !c.done } : c)) });
  const addItem = () => { if (!newItem.trim()) return; setF({ ...f, checklist: [...checklist, { text: newItem.trim(), done: false }] }); setNewItem(''); };
  const removeItem = (i) => setF({ ...f, checklist: checklist.filter((_, k) => k !== i) });
  const checklistView = (edit) => html`<div class="card">
    <div class="between"><span class="strong">Чек-лист перед здачею етапу</span><span class="meta">${checklist.length - left} з ${checklist.length}</span></div>
    ${checklist.length === 0 && html`<p class="help mt8">Пунктів немає.${edit ? html` <button class="meta" style="color:var(--yellow)" onClick=${() => setF({ ...f, checklist: defaultChecklist(f.name) })}>Підставити типові</button>` : ''}</p>`}
    <div class="mt8">${checklist.map((c, i) => html`<div class="check-row" key=${i}><button class=${`check-box${c.done ? ' on' : ''}`} aria-label=${c.done ? 'Зняти відмітку' : 'Відмітити'} onClick=${() => toggle(i)}>${c.done ? '✓' : ''}</button><span class="grow" style=${`font-size:14px;line-height:1.4;${c.done ? 'color:var(--grey)' : ''}`} onClick=${() => toggle(i)}>${c.text}</span>${edit && html`<button class="meta" aria-label="Видалити пункт" onClick=${() => removeItem(i)}>✕</button>`}</div>`)}</div>
    ${edit && html`<div class="row mt8" style="gap:8px"><input class="input grow" value=${newItem} onInput=${(e) => setNewItem(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && (e.preventDefault(), addItem())} placeholder="Новий пункт" /><button class="btn btn-dark sm" onClick=${addItem}>Додати</button></div>`}
  </div>`;
  const save = async (patch = {}) => {
    const row = { ...f, ...patch, required_photos: Number(f.required_photos) || 0, progress: Number((patch.progress ?? f.progress)) || 0 };
    if (!row.name.trim()) return;
    // Етап повернули в роботу: попередній прийом клієнтом уже не діє
    if (s.status === 'done' && row.status !== 'done' && s.accepted_at) { if (!confirm('Клієнт уже прийняв цей етап. Повернути в роботу? Прийом доведеться підтвердити знову.')) return; Object.assign(row, { accepted_at: null, accepted_by: '', client_note: '' }); }
    await mutate(() => api.saveStage(row), 'Етап збережено');
    onClose();
  };
  const close = () => { if (blocked || left) return; save({ status: 'done', progress: 100 }); };
  const accepted = s.accepted_at && html`<div class="card"><span class="strong" style="color:var(--yellow)">Прийнято клієнтом ${dateLong(s.accepted_at)}</span><p class="meta mt4">${s.accepted_by}${s.client_note ? ` · «${s.client_note}»` : ''}</p></div>`;
  const del = async () => { if (!confirm(`Видалити етап «${s.name}»?`)) return; await mutate(() => api.deleteStage(s.id)); onClose(); };
  if (!manager) return html`<${Sheet} open=${true} onClose=${onClose} title=${s.name}>
    <p class="txt txt2">${range(s.starts_on, s.ends_on)} · ${s.status === 'done' ? 'виконано' : s.status === 'doing' ? `зараз, ${s.progress}%` : 'далі'}</p>
    ${s.hidden_work && need > 0 && html`<div class="card mt12"><span class="strong">Фото прихованих робіт: ${have} з ${need}</span><p class="help mt4">Сфотографуйте кожну стіну з кабелем чи трубами до шпаклювання, з рулеткою в кадрі.</p></div>`}
    <div class="mt12">${checklistView(false)}</div>
    ${checklist.length > 0 && s.status !== 'done' && html`<button class="btn btn-ghost block mt8" onClick=${async () => { await mutate(() => api.saveChecklist(s.id, checklist), 'Чек-лист збережено'); onClose(); }}>Зберегти відмітки</button>`}
    ${accepted && html`<div class="mt12">${accepted}</div>`}
    <button class="btn btn-yellow block mt12" onClick=${() => { onClose(); navigate(`/o/${b.object.id}/entry?stage=${s.id}${s.hidden_work ? '&hidden=1' : ''}`); }}><${Icon} name="camera" size=${16} /> Додати фото до етапу</button>
  <//>`;
  return html`<${Sheet} open=${true} onClose=${onClose} title=${s.id ? s.name : 'Новий етап'}>
    <div class="stack g12">
      <${Field} label="Назва"><input class="input" value=${f.name} onInput=${(e) => setF({ ...f, name: e.target.value })} placeholder="Наприклад, Гідроізоляція" /><//>
      <div class="form-grid">
        <${Field} label="Початок"><input class="input" type="date" value=${f.starts_on || ''} onInput=${(e) => setF({ ...f, starts_on: e.target.value })} /><//>
        <${Field} label="Кінець"><input class="input" type="date" value=${f.ends_on || ''} onInput=${(e) => setF({ ...f, ends_on: e.target.value })} /><//>
      </div>
      <${Field} label="Стан"><select class="select" value=${f.status} onChange=${(e) => setF({ ...f, status: e.target.value })}><option value="todo">Далі</option><option value="doing">Зараз у роботі</option><option value="done" disabled=${blocked || left > 0}>Виконано</option></select><//>
      ${f.status === 'doing' && html`<${Field} label=${`Прогрес етапу: ${f.progress}%`}><input class="range" type="range" min="0" max="100" step="5" value=${f.progress} onInput=${(e) => setF({ ...f, progress: Number(e.target.value) })} /><//>`}
      <${Toggle} checked=${f.hidden_work} onChange=${(v) => setF({ ...f, hidden_work: v, required_photos: v && !f.required_photos ? 4 : f.required_photos })} label="Є приховані роботи" help="Без фото етап не закриється" />
      ${f.hidden_work && html`<${Field} label="Скільки фото потрібно"><input class="input" type="number" min="0" value=${f.required_photos} onInput=${(e) => setF({ ...f, required_photos: e.target.value })} /><//>
        ${s.id && html`<div class="card"><div class="between"><span class="strong">Фото є: ${have} з ${need}</span>${blocked && html`<span class="tag alert">етап не закрити</span>`}</div><div class="mt8"><${Bar} pct=${need ? (have / need) * 100 : 100} /></div>
          <button class="btn btn-dark sm mt12" onClick=${() => { onClose(); navigate(`/o/${b.object.id}/entry?stage=${s.id}&hidden=1`); }}><${Icon} name="camera" size=${16} /> Додати фото прихованих робіт</button></div>`}`}
      ${checklistView(true)}
      ${accepted}
      <div class="row-btns">
        ${s.id && s.status !== 'done' && html`<button class="btn btn-white grow" onClick=${close} disabled=${blocked || left > 0}>${blocked ? `Бракує ${need - have} фото` : left ? `Ще ${left} в чек-листі` : 'Закрити етап'}</button>`}
        <button class="btn btn-yellow grow" onClick=${() => save()}>Зберегти</button>
      </div>
      ${s.id && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${del}>Видалити етап</button>`}
    </div>
  <//>`;
}
