// Новий запис у стрічку: фото, голосове, текст
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { LAYERS, currentStage } from '../data/domain.js';
import { addr } from '../data/derive.js';
import { Top, Field, Toggle, PhotoPick, VoiceRecorder, Loading, ErrorBox } from '../ui/kit.js';
import { navigate } from '../lib/router.js';

export function EntryNew({ id, query = {} }) {
  const { data: b, error } = useData(() => api.objectBundle(id), [id]);
  const [files, setFiles] = useState([]);
  const [voice, setVoice] = useState(null);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  if (error && !b) return html`<${ErrorBox} error=${error} />`;
  if (!b) return html`<${Loading} />`;
  const st = f || { text: '', room_id: '', stage_id: query.stage || currentStage(b.stages)?.id || '', hidden_work: !!query.hidden, layer: query.hidden ? 'electric' : '', in_passport: !!query.hidden };
  const set = (patch) => setF({ ...st, ...patch });
  const stage = b.stages.find((s) => s.id === st.stage_id);

  const save = async () => {
    if (!files.length && !voice && !st.text.trim()) { toast('Додайте фото, голосове або текст'); return; }
    setBusy(true);
    try {
      const all = [...files, ...(voice ? [voice] : [])];
      await mutate(() => api.addEntry({ object_id: id, text: st.text.trim(), room_id: st.room_id || null, stage_id: st.stage_id || null, hidden_work: st.hidden_work, in_passport: st.in_passport || st.hidden_work, layer: st.hidden_work ? st.layer || null : null, kind: voice ? 'voice' : files.length ? 'photo' : 'text', duration: voice?.duration || 0, files: all }), 'Запис додано в стрічку');
      navigate(`/o/${id}?t=feed`, { replace: true });
    } catch { setBusy(false); }
  };

  return html`<div class="screen no-nav">
    <${Top} title="Новий запис" sub=${addr(b.object)} backTo=${`/o/${id}`} />
    <div class="stack g16 mt16">
      <div class="field"><span>Фото ${files.length ? `· ${files.length}` : ''}</span>
        <div class="grid4">
          ${files.map((x, i) => html`<div class="thumb" style="height:80px"><img src=${x.preview} alt=${`Фото ${i + 1}`} /><button class="check" style="background:rgba(0,0,0,.6);color:#fff;width:24px;height:24px" aria-label="Прибрати фото" onClick=${() => setFiles(files.filter((_, j) => j !== i))}>✕</button></div>`)}
          <${PhotoPick} cls="add-tile" multiple=${true} onPick=${(fs) => setFiles([...files, ...fs])}><span style="height:80px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px"><${Icon} name="camera" size=${18} />Додати</span><//>
        </div>
      </div>
      <div class="field"><span>Голосове</span>${voice ? html`<div class="card center-row"><audio controls src=${URL.createObjectURL(voice.blob)} style="flex:1;height:36px" /><button class="btn btn-ghost xs" onClick=${() => setVoice(null)}>Прибрати</button></div>` : html`<div><${VoiceRecorder} onDone=${setVoice} /></div>`}</div>
      <${Field} label="Що зроблено" help="Конкретно: кімната, що, скільки. Наприклад: «Санвузол: плитка на 3 стінах з 4, завтра затирка»."><textarea class="textarea" value=${st.text} onInput=${(e) => set({ text: e.target.value })}></textarea><//>
      <div class="form-grid">
        <${Field} label="Кімната"><select class="select" value=${st.room_id} onChange=${(e) => set({ room_id: e.target.value })}><option value="">не вказано</option>${b.rooms.map((r) => html`<option value=${r.id}>${r.name}</option>`)}</select><//>
        <${Field} label="Етап"><select class="select" value=${st.stage_id} onChange=${(e) => set({ stage_id: e.target.value })}><option value="">не вказано</option>${b.stages.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select><//>
      </div>
      <${Toggle} checked=${st.hidden_work} onChange=${(v) => set({ hidden_work: v, layer: v ? st.layer || 'electric' : '' })} label="Приховані роботи" help=${stage?.hidden_work ? `Для етапу «${stage.name}» потрібно ${stage.required_photos} фото стін до оздоблення` : 'Кабель, труби, тепла підлога — до штукатурки чи стяжки'} />
      ${st.hidden_work && html`<${Field} label="Що на фото"><select class="select" value=${st.layer} onChange=${(e) => set({ layer: e.target.value })}>${Object.entries(LAYERS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}</select><//>`}
      ${!st.hidden_work && html`<${Toggle} checked=${st.in_passport} onChange=${(v) => set({ in_passport: v })} label="Показати в паспорті ремонту" />`}
      <button class="btn btn-yellow block md" onClick=${save} disabled=${busy}>${busy ? 'Зберігаю…' : 'Додати в стрічку'}</button>
      <p class="help">Порада: щоб фото лягло на план, після збереження відкрийте запис і натисніть «Позначити на плані».</p>
    </div>
  </div>`;
}
