// Демо-бекенд: усі дані в localStorage, файли в IndexedDB. Той самий інтерфейс, що й у Supabase-бекенду.
import { buildDemo } from './demo-seed.js';
import { putFile, getFile, clearFiles } from './idb.js';
import { buildStages, ROLES } from './domain.js';
import { isoDay } from '../lib/format.js';

const KEY = 'styna:demo:v1';
const SKEY = 'styna:demo:session';
let db = null;
const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const now = () => new Date().toISOString();

function load() {
  if (db) return db;
  try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { db = null; }
  if (!db || db.version !== 1) { db = buildDemo(); save(); }
  return db;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { console.warn('Демо-сховище переповнене', e); throw new Error('Місце в демо-сховищі браузера закінчилось. Скиньте демо в налаштуваннях.'); }
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const by = (arr, key, val) => arr.filter((r) => r[key] === val);

async function storeFiles(objectId, files = []) {
  const ids = [];
  for (const f of files) {
    const mid = uid('md');
    await putFile(mid, f.blob);
    db.media.push({ id: mid, object_id: objectId, url: null, blob: true, mime: f.mime || f.blob.type || 'image/jpeg', width: f.width || null, height: f.height || null, duration: f.duration || 0, created_at: now() });
    ids.push(mid);
  }
  return ids;
}

const urlCache = new Map();
export async function resolveMedia(m) {
  if (!m) return null;
  if (m.url) return m.url;
  if (urlCache.has(m.id)) return urlCache.get(m.id);
  const blob = await getFile(m.id);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urlCache.set(m.id, u);
  return u;
}

function me() {
  load();
  const s = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (!s) return null;
  const member = db.members.find((x) => x.id === s.member_id);
  return member ? { member, company: db.company } : null;
}
function requireMe() { const s = me(); if (!s) throw new Error('Потрібно увійти'); return s; }
const canMoney = () => ROLES[requireMe().member.role]?.money;

function visibleObjects() {
  const { member } = requireMe();
  if (ROLES[member.role].all) return db.objects;
  return db.objects.filter((o) => o.worker_ids?.includes(member.id) || o.foreman_id === member.id);
}

function bundleFor(o, { money = true } = {}) {
  const mediaIds = new Set();
  const entries = by(db.entries, 'object_id', o.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  entries.forEach((e) => e.media_ids.forEach((x) => mediaIds.add(x)));
  const media = Object.fromEntries(db.media.filter((m) => m.object_id === o.id).map((m) => [m.id, m]));
  return clone({
    object: money ? o : { ...o, budget_total: null },
    company: db.company,
    client: db.clients.find((c) => c.id === o.client_id) || null,
    foreman: db.members.find((m) => m.id === o.foreman_id) || null,
    workers: db.members.filter((m) => o.worker_ids?.includes(m.id)),
    stages: by(db.stages, 'object_id', o.id).sort((a, b) => a.position - b.position),
    entries, media,
    changes: money ? by(db.changes, 'object_id', o.id).sort((a, b) => b.number - a.number) : [],
    payments: money ? by(db.payments, 'object_id', o.id).sort((a, b) => a.position - b.position) : [],
    receipts: money ? by(db.receipts, 'object_id', o.id).sort((a, b) => b.purchased_on.localeCompare(a.purchased_on)) : [],
    floors: by(db.floors, 'object_id', o.id).sort((a, b) => a.position - b.position),
    rooms: by(db.rooms, 'object_id', o.id).sort((a, b) => a.position - b.position),
    pins: by(db.pins, 'object_id', o.id),
    materials: by(db.materials, 'object_id', o.id),
    reports: by(db.reports, 'object_id', o.id).sort((a, b) => b.date.localeCompare(a.date)),
    warranty: by(db.warranty, 'object_id', o.id).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    reminders: by(db.reminders, 'object_id', o.id).sort((a, b) => a.due_on.localeCompare(b.due_on)),
    dispatches: by(db.dispatches, 'object_id', o.id).sort((a, b) => b.sent_at.localeCompare(a.sent_at)),
  });
}

export const demo = {
  mode: 'demo',
  resolveMedia,

  // ── вхід ──
  async getSession() { load(); const s = me(); return s ? { ...clone(s), user: { email: s.member.email, name: s.member.full_name } } : null; },
  async signInDemo(role = 'owner') {
    load();
    const member = role === 'worker' ? db.members.find((m) => m.trade === 'плиточник') : db.members.find((m) => m.role === role);
    localStorage.setItem(SKEY, JSON.stringify({ member_id: member.id }));
    return this.getSession();
  },
  async signInGoogle() { return this.signInDemo('owner'); },
  async signOut() { localStorage.removeItem(SKEY); },
  async resetDemo() { localStorage.removeItem(KEY); await clearFiles(); db = null; load(); },

  // ── огляд для головної, мапи, списку ──
  async overview() {
    load();
    const money = canMoney();
    const objs = visibleObjects();
    const ids = new Set(objs.map((o) => o.id));
    const today = isoDay();
    return clone({
      company: db.company,
      me: requireMe().member,
      members: db.members,
      clients: db.clients,
      objects: money ? objs : objs.map((o) => ({ ...o, budget_total: null })),
      stages: db.stages.filter((s) => ids.has(s.object_id)),
      changes: money ? db.changes.filter((c) => ids.has(c.object_id)) : [],
      payments: money ? db.payments.filter((p) => ids.has(p.object_id)) : [],
      warranty: db.warranty.filter((w) => ids.has(w.object_id)),
      entriesToday: db.entries.filter((e) => ids.has(e.object_id) && isoDay(e.created_at) === today).map((e) => ({ id: e.id, object_id: e.object_id, kind: e.kind, photos: e.media_ids.length, stage_id: e.stage_id, author_id: e.author_id })),
      hiddenEntries: db.entries.filter((e) => ids.has(e.object_id) && e.hidden_work).map((e) => ({ object_id: e.object_id, stage_id: e.stage_id, hidden_work: true, media_ids: e.media_ids })),
      reportsToday: db.reports.filter((r) => ids.has(r.object_id) && r.date === today),
      dispatches: db.dispatches.filter((d) => ids.has(d.object_id)),
    });
  },

  async objectBundle(id) {
    load();
    const o = visibleObjects().find((x) => x.id === id);
    if (!o) throw new Error('Обʼєкт не знайдено або немає доступу');
    return bundleFor(o, { money: canMoney() });
  },

  // ── обʼєкти ──
  async saveObject(data) {
    load(); requireMe();
    const { client: cl, ...rest } = data;
    let clientId = rest.client_id;
    if (cl && (cl.full_name || '').trim()) {
      if (clientId) Object.assign(db.clients.find((c) => c.id === clientId) || {}, cl);
      else { clientId = uid('c'); db.clients.push({ id: clientId, company_id: db.company.id, email: '', ...cl }); }
    }
    if (rest.id) {
      const o = db.objects.find((x) => x.id === rest.id);
      Object.assign(o, rest, clientId !== undefined ? { client_id: clientId } : {});
      save(); return clone(o);
    }
    const o = { id: uid('o'), company_id: db.company.id, city: db.company.city, warranty_months: 24, warranty_scope: 'усі виконані роботи', public_on_map: false, worker_ids: [], handed_over_at: null, client_token: uid('t').replace('t_', ''), created_at: now(), status: 'lead', ...rest, client_id: clientId };
    db.objects.push(o);
    buildStages(o.start_date).forEach((s) => db.stages.push({ id: uid('s'), object_id: o.id, ...s }));
    const f = { id: uid('f'), object_id: o.id, name: o.kind === 'Будинок' ? '1 поверх' : 'Квартира', position: 1, plan_media_id: null };
    db.floors.push(f);
    ['Кухня', 'Санвузол', 'Кімната', 'Коридор'].forEach((name, i) => db.rooms.push({ id: uid('r'), object_id: o.id, floor_id: f.id, name, position: i + 1 }));
    save(); return clone(o);
  },
  async deleteObject(id) {
    load();
    for (const t of ['stages', 'entries', 'changes', 'payments', 'receipts', 'floors', 'rooms', 'pins', 'materials', 'reports', 'warranty', 'reminders', 'dispatches', 'media']) db[t] = db[t].filter((r) => r.object_id !== id);
    db.objects = db.objects.filter((o) => o.id !== id); save();
  },

  // ── етапи ──
  async saveStage(s) {
    load();
    if (s.id) Object.assign(db.stages.find((x) => x.id === s.id), s);
    else { const pos = Math.max(0, ...by(db.stages, 'object_id', s.object_id).map((x) => x.position)) + 1; db.stages.push({ id: uid('s'), position: pos, status: 'todo', progress: 0, hidden_work: false, required_photos: 0, ...s }); }
    save();
  },
  async deleteStage(id) { load(); db.stages = db.stages.filter((s) => s.id !== id); save(); },

  // ── стрічка ──
  async addEntry({ files = [], ...e }) {
    load(); const { member } = requireMe();
    const media_ids = await storeFiles(e.object_id, files);
    const kind = e.kind || (files.some((f) => (f.mime || '').startsWith('audio')) ? 'voice' : files.length ? 'photo' : 'text');
    const row = { id: uid('e'), author_id: member.id, author_name: member.full_name, author_trade: member.trade, source: 'app', kind, text: '', transcript: '', room_id: null, stage_id: null, hidden_work: false, in_passport: false, layer: null, duration: 0, created_at: now(), ...e, media_ids };
    if (row.hidden_work) row.in_passport = true;
    db.entries.push(row); save(); return clone(row);
  },
  async updateEntry(id, patch) { load(); Object.assign(db.entries.find((e) => e.id === id), patch); save(); },
  async deleteEntry(id) { load(); db.entries = db.entries.filter((e) => e.id !== id); db.pins.forEach((p) => { if (p.entry_id === id) p.entry_id = null; }); save(); },

  // ── зміни ──
  async addChange(c) {
    load(); const { member } = requireMe();
    const number = Math.max(0, ...by(db.changes, 'object_id', c.object_id).map((x) => x.number)) + 1;
    const row = { id: uid('ch'), number, status: 'pending', created_by_name: member.full_name, created_at: now(), decided_at: null, decided_by: '', client_comment: '', extra_days: 0, entry_id: null, ...c, amount: Number(c.amount) || 0 };
    db.changes.push(row); save(); return clone(row);
  },
  async updateChange(id, patch) { load(); Object.assign(db.changes.find((c) => c.id === id), patch); save(); },

  // ── оплати ──
  async savePayment(p) {
    load();
    if (p.id) Object.assign(db.payments.find((x) => x.id === p.id), p);
    else { const pos = Math.max(0, ...by(db.payments, 'object_id', p.object_id).map((x) => x.position)) + 1; db.payments.push({ id: uid('p'), position: pos, status: 'planned', paid_at: null, retention: false, ...p }); }
    save();
  },
  async deletePayment(id) { load(); db.payments = db.payments.filter((p) => p.id !== id); save(); },

  // ── чеки ──
  async addReceipt({ file, ...r }) {
    load();
    const [media_id] = file ? await storeFiles(r.object_id, [file]) : [null];
    db.receipts.push({ id: uid('rc'), recognized: false, paid_by: 'company', items: [], created_at: now(), ...r, media_id, total: Number(r.total) || 0 });
    save();
  },
  async deleteReceipt(id) { load(); db.receipts = db.receipts.filter((r) => r.id !== id); save(); },
  async recognizeReceipt() { return { ok: false, reason: 'Розпізнавання чеків працює після підключення AI на сервері (див. README, розділ «AI»).' }; },

  // ── план ──
  async saveFloor({ file, ...f }) {
    load();
    const [mid] = file ? await storeFiles(f.object_id, [file]) : [null];
    if (f.id) { const x = db.floors.find((y) => y.id === f.id); Object.assign(x, f); if (mid) x.plan_media_id = mid; }
    else { const pos = Math.max(0, ...by(db.floors, 'object_id', f.object_id).map((x) => x.position)) + 1; db.floors.push({ id: uid('f'), position: pos, ...f, plan_media_id: mid }); }
    save();
  },
  async saveRoom(r) { load(); if (r.id) Object.assign(db.rooms.find((x) => x.id === r.id), r); else db.rooms.push({ id: uid('r'), position: 99, ...r }); save(); },
  async savePin({ file, ...p }) {
    load();
    const [mid] = file ? await storeFiles(p.object_id, [file]) : [null];
    if (p.id) Object.assign(db.pins.find((x) => x.id === p.id), p, mid ? { media_id: mid } : {});
    else db.pins.push({ id: uid('pn'), created_at: now(), entry_id: null, media_id: null, ...p, ...(mid ? { media_id: mid } : {}) });
    save();
  },
  async deletePin(id) { load(); db.pins = db.pins.filter((p) => p.id !== id); save(); },

  // ── матеріали ──
  async saveMaterial(m) { load(); if (m.id) Object.assign(db.materials.find((x) => x.id === m.id), m); else db.materials.push({ id: uid('mt'), ...m }); save(); },
  async deleteMaterial(id) { load(); db.materials = db.materials.filter((m) => m.id !== id); save(); },

  // ── звіти ──
  async saveReport(r) {
    load(); const { member } = requireMe();
    const ex = db.reports.find((x) => x.object_id === r.object_id && x.date === r.date);
    if (ex) Object.assign(ex, r); else db.reports.push({ id: uid('rp'), author_name: member.full_name, status: 'draft', sent_at: null, ...r });
    save();
  },
  async draftReportAI() { return { ok: false, reason: 'AI-звіт складається на сервері після підключення Supabase і ключа AI. У демо чернетка збирається з текстів записів дня.' }; },

  // ── гарантія ──
  async updateWarranty(id, patch) { load(); Object.assign(db.warranty.find((w) => w.id === id), patch); save(); },
  async saveReminder(r) { load(); if (r.id) Object.assign(db.reminders.find((x) => x.id === r.id), r); else db.reminders.push({ id: uid('rm'), ...r }); save(); },
  async deleteReminder(id) { load(); db.reminders = db.reminders.filter((r) => r.id !== id); save(); },

  // ── надіслати обʼєкт ──
  async addDispatch(d) { load(); db.dispatches.push({ id: uid('d'), sent_at: now(), ...d }); save(); },

  // ── команда й компанія ──
  async inviteMember(m) { load(); db.members.push({ id: uid('m'), company_id: db.company.id, user_id: null, active: true, phone: '', telegram_username: '', ...m }); save(); },
  async updateMember(id, patch) { load(); Object.assign(db.members.find((m) => m.id === id), patch); save(); },
  async removeMember(id) { load(); db.members = db.members.filter((m) => m.id !== id); db.objects.forEach((o) => { o.worker_ids = (o.worker_ids || []).filter((x) => x !== id); }); save(); },
  async updateCompany(patch) { load(); Object.assign(db.company, patch); save(); },
  async saveClient(c) { load(); Object.assign(db.clients.find((x) => x.id === c.id), c); save(); },

  // ── сторона клієнта (без входу, за посиланням) ──
  async clientBundle(token) {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    if (!o) return null;
    const b = bundleFor(o);
    b.entries = b.entries.filter((e) => e.in_passport || e.hidden_work || b.reports.some((r) => r.status === 'sent' && r.media_ids?.some((m) => e.media_ids.includes(m))));
    b.reports = b.reports.filter((r) => r.status === 'sent');
    b.receipts = b.receipts.filter((r) => r.paid_by === 'client');
    delete b.dispatches;
    b.workers = b.workers.map((w) => ({ id: w.id, full_name: w.full_name, trade: w.trade }));
    return b;
  },
  async clientDecide(token, changeId, decision, comment = '') {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    const c = db.changes.find((x) => x.id === changeId && x.object_id === o?.id);
    if (!c || c.status !== 'pending') throw new Error('Цю зміну вже вирішено');
    const cl = db.clients.find((x) => x.id === o.client_id);
    Object.assign(c, { status: decision === 'approve' ? 'approved' : 'rejected', decided_at: now(), decided_by: cl?.full_name || 'Клієнт', client_comment: comment });
    save();
  },
  async clientUndo(token, changeId) {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    const c = db.changes.find((x) => x.id === changeId && x.object_id === o?.id);
    if (!c || !c.decided_at || Date.now() - new Date(c.decided_at) > 15 * 60000) throw new Error('Скасувати можна протягом 15 хвилин після рішення');
    Object.assign(c, { status: 'pending', decided_at: null, decided_by: '', client_comment: '' });
    save();
  },
  async clientWarranty(token, { file, ...w }) {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    if (!o) throw new Error('Посилання недійсне');
    const [media_id] = file ? await storeFiles(o.id, [file]) : [null];
    db.counters.warranty = (db.counters.warranty || 0) + 1;
    const row = { id: uid('w'), object_id: o.id, number: db.counters.warranty, status: 'new', created_at: now(), scheduled_for: null, media_id, ...w };
    db.warranty.push(row); save(); return clone(row);
  },
  async clientCancelWarranty(token, id) {
    load(); const o = db.objects.find((x) => x.client_token === token);
    db.warranty = db.warranty.filter((w) => !(w.id === id && w.object_id === o?.id && w.status === 'new')); save();
  },
  async clientAddPhoto(token, { file, room_id, text }) {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    const media_ids = await storeFiles(o.id, [file]);
    const cl = db.clients.find((x) => x.id === o.client_id);
    db.entries.push({ id: uid('e'), object_id: o.id, author_id: null, author_name: cl?.full_name || 'Клієнт', author_trade: 'власник квартири', source: 'client', kind: 'photo', text: text || 'Фото від власника квартири', transcript: '', room_id: room_id || null, stage_id: null, hidden_work: false, in_passport: true, layer: null, media_ids, duration: 0, created_at: now() });
    save();
  },

  // ── публічна мапа для сайту ──
  async publicObjects() {
    load();
    return clone(db.objects.filter((o) => o.public_on_map && ['handed_over', 'warranty'].includes(o.status)).map((o) => {
      const es = by(db.entries, 'object_id', o.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
      const first = es.find((e) => e.media_ids.length), last = [...es].reverse().find((e) => e.in_passport && e.media_ids.length);
      const m = (id) => db.media.find((x) => x.id === id) || null;
      return { id: o.id, district: o.district, city: o.city, kind: o.kind, area_m2: o.area_m2, finished_on: o.handed_over_at, lat: Math.round(o.lat * 200) / 200, lng: Math.round(o.lng * 200) / 200, before: m(first?.media_ids[0]), after: m(last?.media_ids[0]) };
    }));
  },
  async publicCompany() { load(); return clone(db.company); },
};
