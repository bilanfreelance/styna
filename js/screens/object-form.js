// Новий обʼєкт або редагування
import { html, useState, useEffect } from '../lib/html.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { OBJECT_STATUS, OBJECT_KINDS } from '../data/domain.js';
import { Top, Field, Toggle, Loading } from '../ui/kit.js';
import { MapView } from '../ui/mapview.js';
import { navigate, back } from '../lib/router.js';
import { isoDay, addDays, firstName } from '../lib/format.js';
import { useSession } from '../data/session.js';

export function ObjectForm({ id }) {
  const s = useSession();
  const { data: ov } = useData(() => api.overview(), []);
  const { data: b } = useData(() => (id ? api.objectBundle(id) : Promise.resolve(null)), [id]);
  const [geo, setGeo] = useState('');
  const [focus, setFocus] = useState(null);
  // Пошук координат за адресою (Photon, дані OpenStreetMap). Мітку потім можна поправити дотиком.
  const findAddress = async () => {
    setGeo('busy');
    try {
      const q = [f.title, f.city || 'Україна'].filter(Boolean).join(', ');
      const r = await fetch(`https://photon.komoot.io/api/?limit=1&lat=50.75&lon=25.33&q=${encodeURIComponent(q)}`);
      const j = await r.json();
      const c = j.features?.[0]?.geometry?.coordinates;
      if (!c) { toast('Адресу не знайдено. Поставте мітку дотиком на мапі.'); return; }
      const lat = Math.round(c[1] * 1e6) / 1e6, lng = Math.round(c[0] * 1e6) / 1e6;
      setF((x) => ({ ...x, lat, lng }));
      setFocus({ lat, lng, zoom: 16, key: Date.now() });
      toast('Мітку поставлено. Перевірте, чи це той будинок.');
    } catch { toast('Пошук адреси зараз недоступний. Поставте мітку дотиком на мапі.'); }
    finally { setGeo(''); }
  };
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ov || (id && !b)) return;
    if (f) return;
    if (b) {
      const o = b.object;
      setF({ ...o, client: { full_name: b.client?.full_name || '', phone: b.client?.phone || '', telegram_username: b.client?.telegram_username || '' } });
    } else {
      const foreman = ov.members.find((m) => m.role === 'foreman') || ov.me;
      setF({ title: '', apartment: '', city: ov.company.city || '', district: '', kind: 'Квартира', area_m2: '', status: 'lead', start_date: isoDay(addDays(new Date(), 7)), due_date: '', budget_total: '', foreman_id: foreman.id, worker_ids: [], entrance: '', door_code: '', notes: '', lat: null, lng: null, public_on_map: false, warranty_months: 24, warranty_scope: 'усі виконані роботи', client: { full_name: '', phone: '', telegram_username: '' } });
    }
  }, [ov, b]);

  if (!ov || !f) return html`<${Loading} />`;
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? (e.target.type === 'number' ? e.target.value : e.target.value) : e });
  const setC = (k) => (e) => setF({ ...f, client: { ...f.client, [k]: e.target.value } });
  const workers = ov.members.filter((m) => m.role !== 'owner');

  const submit = async (e) => {
    e.preventDefault();
    if (!f.title.trim()) { toast('Вкажіть адресу обʼєкта'); return; }
    if (f.start_date && f.due_date && f.due_date < f.start_date) { toast('Дата здачі раніша за старт. Перевірте дати.'); return; }
    if (f.budget_total !== '' && Number(f.budget_total) < 0) { toast('Кошторис не може бути відʼємним'); return; }
    setBusy(true);
    try {
      const payload = { ...f, area_m2: f.area_m2 === '' ? null : Number(f.area_m2), budget_total: f.budget_total === '' ? 0 : Number(f.budget_total), due_date: f.due_date || null, start_date: f.start_date || null };
      ['client_id_name'].forEach((k) => delete payload[k]);
      const saved = await mutate(() => api.saveObject(payload), id ? 'Збережено' : 'Обʼєкт створено, етапи додано за шаблоном');
      navigate(`/o/${saved.id || id}`, { replace: true });
    } catch { setBusy(false); }
  };
  const del = async () => {
    if (!confirm('Видалити обʼєкт разом із фото, етапами й оплатами? Це не можна скасувати.')) return;
    await mutate(() => api.deleteObject(id), 'Обʼєкт видалено');
    navigate('/objects', { replace: true });
  };

  return html`<form class="screen no-nav" onSubmit=${submit}>
    <${Top} title=${id ? 'Редагувати обʼєкт' : 'Новий обʼєкт'} backTo=${id ? `/o/${id}` : '/objects'} />
    <div class="stack g16 mt16">
      <div class="form-grid" style="grid-template-columns:2fr 1fr">
        <${Field} label="Вулиця й будинок"><input class="input" required value=${f.title} onInput=${set('title')} placeholder="Кравчука 21" /><//>
        <${Field} label="Квартира"><input class="input" value=${f.apartment} onInput=${set('apartment')} placeholder="кв. 48" /><//>
      </div>
      <div class="form-grid">
        <${Field} label="Місто"><input class="input" value=${f.city} onInput=${set('city')} /><//>
        <${Field} label="Район (для публічної мапи)"><input class="input" value=${f.district} onInput=${set('district')} placeholder="Центр" /><//>
      </div>
      <div class="form-grid">
        <${Field} label="Тип"><select class="select" value=${f.kind} onChange=${set('kind')}>${OBJECT_KINDS.map((k) => html`<option>${k}</option>`)}</select><//>
        <${Field} label="Площа, м²"><input class="input" type="number" inputmode="decimal" min="0" step="0.1" value=${f.area_m2 ?? ''} onInput=${set('area_m2')} /><//>
      </div>
      <${Field} label="Статус"><select class="select" value=${f.status} onChange=${set('status')}>${Object.entries(OBJECT_STATUS).map(([k, v]) => html`<option value=${k}>${v.label}</option>`)}</select><//>
      <div class="form-grid">
        <${Field} label=${f.status === 'lead' ? 'Дата заміру' : 'Старт робіт'}><input class="input" type="date" value=${f.start_date || ''} onInput=${set('start_date')} /><//>
        <${Field} label="Здача (план)"><input class="input" type="date" value=${f.due_date || ''} onInput=${set('due_date')} /><//>
      </div>
      <${Field} label="Кошторис, грн" help="Бачать лише власник і прораб. Погоджені зміни додаються до цієї суми."><input class="input" type="number" inputmode="numeric" min="0" value=${f.budget_total ?? ''} onInput=${set('budget_total')} /><//>

      <h2 class="h-card mt8">Клієнт</h2>
      <${Field} label="Імʼя й прізвище"><input class="input" value=${f.client.full_name} onInput=${setC('full_name')} placeholder="Олена Мисюк" /><//>
      <div class="form-grid">
        <${Field} label="Телефон"><input class="input" type="tel" value=${f.client.phone} onInput=${setC('phone')} placeholder="+380…" /><//>
        <${Field} label="Telegram"><input class="input" value=${f.client.telegram_username} onInput=${setC('telegram_username')} placeholder="@username" /><//>
      </div>

      <h2 class="h-card mt8">Команда</h2>
      <${Field} label="Прораб"><select class="select" value=${f.foreman_id || ''} onChange=${set('foreman_id')}>${ov.members.filter((m) => m.role !== 'worker').map((m) => html`<option value=${m.id}>${m.full_name}</option>`)}</select><//>
      <div class="field"><span>Майстри на обʼєкті (бачать його в застосунку)</span>
        <div class="chips wrap">${workers.filter((m) => m.role === 'worker').map((m) => { const on = f.worker_ids?.includes(m.id); return html`<button type="button" class=${`chip sm${on ? ' on' : ''}`} onClick=${() => setF({ ...f, worker_ids: on ? f.worker_ids.filter((x) => x !== m.id) : [...(f.worker_ids || []), m.id] })}>${firstName(m.full_name)} · ${m.trade}</button>`; })}
        ${workers.filter((m) => m.role === 'worker').length === 0 && html`<span class="help">Додайте майстрів у розділі «Команда».</span>`}</div>
      </div>

      <h2 class="h-card mt8">Як дістатися</h2>
      <${Field} label="Підʼїзд, поверх"><input class="input" value=${f.entrance} onInput=${set('entrance')} placeholder="підʼїзд 2, 7 поверх" /><//>
      <${Field} label="Код домофону" help="Не показується клієнту. Майстер отримує його разом з адресою."><input class="input" value=${f.door_code} onInput=${set('door_code')} /><//>
      <div class="field"><span>Мітка на мапі</span>
        <button type="button" class="btn btn-ghost sm" style="align-self:flex-start" onClick=${findAddress} disabled=${geo === 'busy' || !f.title}>${geo === 'busy' ? 'Шукаю…' : 'Знайти за адресою'}</button>
        <${MapView} focus=${focus} height=${280} points=${f.lat ? [{ id: 'x', lat: f.lat, lng: f.lng, color: '#FFC83D', label: f.title || 'Обʼєкт', selected: true }] : []} onPick=${(lat, lng) => setF((x) => ({ ...x, lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 }))} picking=${true} center=${f.lng ? [f.lng, f.lat] : undefined} />
        <span class="help">${f.lat ? `Мітка: ${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}` : 'Знайдіть за адресою або торкніться місця будинку на мапі'}</span>
      </div>
      <${Field} label="Нотатки для бригади"><textarea class="textarea" value=${f.notes} onInput=${set('notes')}></textarea><//>

      <h2 class="h-card mt8">Після здачі</h2>
      <div class="form-grid">
        <${Field} label="Гарантія, місяців"><input class="input" type="number" min="0" value=${f.warranty_months} onInput=${set('warranty_months')} /><//>
        <${Field} label="Що покриває"><input class="input" value=${f.warranty_scope} onInput=${set('warranty_scope')} /><//>
      </div>
      <${Toggle} checked=${f.public_on_map} onChange=${(v) => setF({ ...f, public_on_map: v })} label="Показати на мапі виконаних робіт на сайті" help="Видно лише район, тип, площу й фото до/після. Адреса й клієнт приховані." />

      <button class="btn btn-yellow block md" disabled=${busy}>${busy ? 'Зберігаю…' : id ? 'Зберегти' : 'Створити обʼєкт'}</button>
      ${id && s.member.role === 'owner' && html`<button type="button" class="btn btn-ghost block" style="color:#FF9C82" onClick=${del}>Видалити обʼєкт</button>`}
      <button type="button" class="btn btn-ghost block" onClick=${() => back(id ? `/o/${id}` : '/objects')}>Скасувати</button>
    </div>
  </form>`;
}
