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
  if (!db || db.version !== 2) { db = buildDemo(); save(); }
  if (upgrade(db)) save();
  return db;
}
// Дані з версії 1.0 доповнюються новими полями без втрати того, що вже внесено
const NEW_TABLES = ['defects', 'material_requests', 'stock_items', 'payouts'];
function upgrade(d) {
  let changed = false;
  for (const t of NEW_TABLES) if (!Array.isArray(d[t])) { d[t] = []; changed = true; }
  for (const s of d.stages) if (!Array.isArray(s.checklist)) { s.checklist = []; s.accepted_at = s.accepted_at || null; s.accepted_by = ''; s.client_note = ''; changed = true; }
  for (const o of d.objects) if (!('estimate' in o)) { o.estimate = []; o.estimate_note = ''; o.review = o.review || null; o.lead_note = ''; o.lead_source = ''; changed = true; }
  const U = { 'мішок': 'міш.', 'рулон': 'рул.' };
  for (const x of d.stock_items) if (U[x.unit]) { x.unit = U[x.unit]; changed = true; }
  for (const r of d.material_requests) for (const i of r.items || []) if (U[i.unit]) { i.unit = U[i.unit]; changed = true; }
  if (!d.company.lead_token) { d.company.lead_token = 'demo-zamir'; changed = true; }
  if (d.version !== 2) { d.version = 2; changed = true; }
  return changed;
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
    object: money ? o : { ...o, budget_total: null, estimate: [], estimate_note: '' },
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
    defects: by(db.defects, 'object_id', o.id).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    material_requests: by(db.material_requests, 'object_id', o.id).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    stock_items: by(db.stock_items, 'object_id', o.id),
    payouts: money ? by(db.payouts, 'object_id', o.id) : [],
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
      objects: money ? objs : objs.map((o) => ({ ...o, budget_total: null, estimate: [], estimate_note: '' })),
      stages: db.stages.filter((s) => ids.has(s.object_id)),
      changes: money ? db.changes.filter((c) => ids.has(c.object_id)) : [],
      payments: money ? db.payments.filter((p) => ids.has(p.object_id)) : [],
      warranty: db.warranty.filter((w) => ids.has(w.object_id)),
      entriesToday: db.entries.filter((e) => ids.has(e.object_id) && isoDay(e.created_at) === today).map((e) => ({ id: e.id, object_id: e.object_id, kind: e.kind, photos: e.media_ids.length, stage_id: e.stage_id, author_id: e.author_id })),
      hiddenEntries: db.entries.filter((e) => ids.has(e.object_id) && e.hidden_work).map((e) => ({ object_id: e.object_id, stage_id: e.stage_id, hidden_work: true, media_ids: e.media_ids })),
      reportsToday: db.reports.filter((r) => ids.has(r.object_id) && r.date === today),
      dispatches: db.dispatches.filter((d) => ids.has(d.object_id)),
      // Для помічника: записи за 45 днів, звіти за 14 днів, чеки, сервісні нагадування
      entriesRecent: db.entries.filter((e) => ids.has(e.object_id) && e.created_at >= new Date(Date.now() - 45 * 86400000).toISOString()).map((e) => ({ id: e.id, object_id: e.object_id, kind: e.kind, photos: e.media_ids.length, stage_id: e.stage_id, author_id: e.author_id, created_at: e.created_at, hidden_work: e.hidden_work, room_id: e.room_id, text: e.text })),
      reportsRecent: db.reports.filter((r) => ids.has(r.object_id) && r.date >= isoDay(new Date(Date.now() - 14 * 86400000))),
      receipts: money ? db.receipts.filter((r) => ids.has(r.object_id)).map((r) => ({ id: r.id, object_id: r.object_id, shop: r.shop, total: r.total, purchased_on: r.purchased_on, paid_by: r.paid_by, items: r.items })) : [],
      reminders: db.reminders.filter((r) => ids.has(r.object_id)),
      defects: db.defects.filter((r) => ids.has(r.object_id)),
      material_requests: db.material_requests.filter((r) => ids.has(r.object_id)),
      payouts: money ? db.payouts.filter((r) => ids.has(r.object_id)) : [],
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
    delete rest.estimate; delete rest.estimate_note; delete rest.review;
    if (rest.id) {
      const o = db.objects.find((x) => x.id === rest.id);
      Object.assign(o, rest, clientId !== undefined ? { client_id: clientId } : {});
      save(); return clone(o);
    }
    const o = { id: uid('o'), company_id: db.company.id, city: db.company.city, warranty_months: 24, warranty_scope: 'усі виконані роботи', public_on_map: false, worker_ids: [], handed_over_at: null, client_token: uid('t').replace('t_', ''), created_at: now(), status: 'lead', estimate: [], estimate_note: '', review: null, lead_note: '', lead_source: '', ...rest, client_id: clientId };
    db.objects.push(o);
    const st = buildStages(o.start_date, o.due_date, o.kind);
    st.forEach((s) => db.stages.push({ id: uid('s'), object_id: o.id, checklist: [], accepted_at: null, accepted_by: '', client_note: '', ...s }));
    if (!o.due_date && o.start_date) o.due_date = st[st.length - 1].ends_on;
    const f = { id: uid('f'), object_id: o.id, name: o.kind === 'Будинок' ? '1 поверх' : 'Квартира', position: 1, plan_media_id: null };
    db.floors.push(f);
    ['Кухня', 'Санвузол', 'Кімната', 'Коридор'].forEach((name, i) => db.rooms.push({ id: uid('r'), object_id: o.id, floor_id: f.id, name, position: i + 1 }));
    save(); return clone(o);
  },
  async deleteObject(id) {
    load();
    for (const t of ['stages', 'entries', 'changes', 'payments', 'receipts', 'floors', 'rooms', 'pins', 'materials', 'reports', 'warranty', 'reminders', 'dispatches', 'media', ...NEW_TABLES]) db[t] = db[t].filter((r) => r.object_id !== id);
    db.objects = db.objects.filter((o) => o.id !== id); save();
  },

  // ── етапи ──
  async saveStage(s) {
    load();
    if (s.id) Object.assign(db.stages.find((x) => x.id === s.id), s);
    else { const pos = Math.max(0, ...by(db.stages, 'object_id', s.object_id).map((x) => x.position)) + 1; db.stages.push({ id: uid('s'), position: pos, status: 'todo', progress: 0, hidden_work: false, required_photos: 0, ...s }); }
    save();
  },
  async saveChecklist(stageId, checklist) { load(); const s = db.stages.find((x) => x.id === stageId); if (!s || s.status === 'done') throw new Error('Етап уже закрито'); s.checklist = checklist; save(); },
  async addTemplateStages(objectId) {
    load(); const o = db.objects.find((x) => x.id === objectId);
    if (by(db.stages, 'object_id', objectId).length) throw new Error('Етапи вже є');
    buildStages(o.start_date, o.due_date, o.kind).forEach((s) => db.stages.push({ id: uid('s'), object_id: o.id, checklist: [], accepted_at: null, accepted_by: '', client_note: '', ...s }));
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

  // ── дефекти, заявки на матеріали, облік матеріалів, виплати ──
  async saveRow(table, { file, fixFile, ...row }) {
    load(); if (!NEW_TABLES.includes(table)) throw new Error('Невідома таблиця');
    const { member } = requireMe();
    if (table === 'payouts' || (table === 'material_requests' && row.id && row.status)) { if (!canMoney()) throw new Error('Немає прав на цю дію'); }
    if (file) [row.media_id] = await storeFiles(row.object_id || db[table].find((x) => x.id === row.id)?.object_id, [file]);
    if (fixFile) [row.fixed_media_id] = await storeFiles(row.object_id || db[table].find((x) => x.id === row.id)?.object_id, [fixFile]);
    if (row.id) { const x = db[table].find((r) => r.id === row.id); Object.assign(x, row, table === 'stock_items' ? { updated_at: now() } : {}); save(); return clone(x); }
    const base = { id: uid(table.slice(0, 2)), created_at: now() };
    if (table === 'defects') Object.assign(base, { status: 'open', source: 'crew', created_by_name: member.full_name, assignee_id: null, due_on: null, fixed_at: null, media_id: null, fixed_media_id: null, room_id: null, stage_id: null });
    if (table === 'material_requests') Object.assign(base, { status: 'new', author_id: member.id, author_name: member.full_name, comment: '', decided_at: null, needed_by: null, items: [] });
    if (table === 'stock_items') Object.assign(base, { unit: 'шт', delivered: 0, used: 0, note: '', updated_at: now() });
    if (table === 'payouts') Object.assign(base, { status: 'planned', paid_on: null, note: '', amount: 0 });
    const r = { ...base, ...row }; db[table].push(r); save(); return clone(r);
  },
  async deleteRow(table, id) { load(); if (!NEW_TABLES.includes(table)) throw new Error('Невідома таблиця'); db[table] = db[table].filter((r) => r.id !== id); save(); },
  async saveEstimate(objectId, estimate, note = '') {
    load(); if (!canMoney()) throw new Error('Немає прав на цю дію');
    const o = db.objects.find((x) => x.id === objectId); o.estimate = estimate; o.estimate_note = note; save();
  },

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
    delete b.dispatches; delete b.payouts; delete b.material_requests; delete b.stock_items;
    b.estimate = o.estimate || []; b.estimate_note = o.estimate_note || '';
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
  async clientAcceptStage(token, stageId, note = '') {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    const s = db.stages.find((x) => x.id === stageId && x.object_id === o?.id);
    if (!s || s.status !== 'done' || s.accepted_at) throw new Error('Цей етап ще не закрито або вже прийнято');
    if (db.defects.some((d) => d.stage_id === s.id && d.status === 'open')) throw new Error('На етапі є невиправлене зауваження. Приймете після виправлення.');
    const cl = db.clients.find((x) => x.id === o.client_id);
    Object.assign(s, { accepted_at: now(), accepted_by: cl?.full_name || 'Клієнт', client_note: (note || '').slice(0, 1000) }); save();
  },
  async clientReportDefect(token, title, stageId = null) {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    if (!o) throw new Error('Посилання недійсне');
    if (!(title || '').trim()) throw new Error('Опишіть, що не так');
    const cl = db.clients.find((x) => x.id === o.client_id);
    db.defects.push({ id: uid('de'), object_id: o.id, title: title.slice(0, 500), room_id: null, stage_id: stageId, media_id: null, assignee_id: null, due_on: null, status: 'open', fixed_at: null, fixed_media_id: null, source: 'client', created_by_name: cl?.full_name || 'Клієнт', created_at: now() });
    save();
  },
  async clientReview(token, rating, text, publicOk) {
    load();
    const o = db.objects.find((x) => x.client_token === token);
    if (!o) throw new Error('Посилання недійсне');
    if (!['handed_over', 'warranty'].includes(o.status)) throw new Error('Відгук можна залишити після здачі робіт');
    rating = Number(rating); if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Оцінка від 1 до 5');
    const cl = db.clients.find((x) => x.id === o.client_id);
    o.review = { rating, text: (text || '').slice(0, 2000), public_ok: !!publicOk, name: (cl?.full_name || 'Клієнт').split(' ')[0], at: now() }; save();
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
    return clone(db.objects.filter((o) => (o.public_on_map || o.review?.public_ok) && ['handed_over', 'warranty'].includes(o.status)).map((o) => {
      const es = by(db.entries, 'object_id', o.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
      const first = es.find((e) => e.media_ids.length), last = [...es].reverse().find((e) => e.in_passport && e.media_ids.length);
      const m = (id) => db.media.find((x) => x.id === id) || null;
      return { id: o.id, district: o.district, city: o.city, kind: o.kind, area_m2: o.area_m2, finished_on: o.handed_over_at, lat: Math.round(o.lat * 200) / 200, lng: Math.round(o.lng * 200) / 200, before: m(first?.media_ids[0]), after: m(last?.media_ids[0]), review: o.review?.public_ok ? { rating: o.review.rating, text: o.review.text, name: o.review.name, at: o.review.at } : null };
    }));
  },
  async publicCompany() { load(); return clone(db.company); },
  async leadCompany(token) { load(); return token === db.company.lead_token ? clone({ name: db.company.name, city: db.company.city, phone: db.company.phone, about: db.company.about }) : null; },
  async submitLead(token, { name, phone, address, kind, note, lat, lng }) {
    load();
    if (token !== db.company.lead_token) throw new Error('Форма недійсна');
    if (!name?.trim() || !phone?.trim() || !address?.trim()) throw new Error('Вкажіть імʼя, телефон і адресу');
    const c = { id: uid('c'), company_id: db.company.id, full_name: name.trim().slice(0, 120), phone: phone.trim().slice(0, 40), email: '', telegram_username: '', created_at: now() };
    db.clients.push(c);
    db.objects.push({ id: uid('o'), company_id: db.company.id, title: address.trim().slice(0, 200), apartment: '', city: db.company.city, district: '', lat: lat ?? null, lng: lng ?? null, kind: kind || 'Квартира', area_m2: null, status: 'lead', start_date: null, due_date: null, handed_over_at: null, warranty_months: 24, warranty_scope: 'усі виконані роботи', client_id: c.id, foreman_id: null, worker_ids: [], public_on_map: false, client_token: uid('t').replace('t_', ''), budget_total: 0, estimate: [], estimate_note: '', review: null, lead_note: (note || '').slice(0, 2000), lead_source: 'form', created_at: now() });
    save();
  },
};
