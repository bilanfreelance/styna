// Supabase-бекенд: справжня база, вхід через Google, файли в приватному сховищі.
import { CONFIG } from '../config.js';
import { buildStages, ROLES } from './domain.js';
import { isoDay } from '../lib/format.js';

let sb = null;
let ctx = null; // { user, member, company }

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Не вдалося завантажити бібліотеку Supabase')); document.head.appendChild(s); });
}
const ok = ({ data, error }) => { if (error) throw new Error(humanError(error)); return data; };
function humanError(e) {
  const m = e?.message || String(e);
  if (/row-level security|permission denied/i.test(m)) return 'Немає прав на цю дію';
  if (/JWT|session/i.test(m)) return 'Сесія завершилась, увійдіть знову';
  return m;
}
const canMoney = () => ROLES[ctx?.member?.role]?.money;
const extOf = (mime) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'video/mp4': 'mp4' }[(mime || '').split(';')[0]] || 'bin');
const uuid = () => crypto.randomUUID();

const signed = new Map();
async function signPath(path) {
  const c = signed.get(path);
  if (c && c.exp > Date.now()) return c.url;
  const { data, error } = await sb.storage.from('media').createSignedUrl(path, 3600);
  if (error) return null;
  signed.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60000 });
  return data.signedUrl;
}

async function storeFiles(objectId, files = []) {
  const ids = [];
  for (const f of files) {
    const id = uuid();
    const path = `${ctx.company.id}/${objectId}/${id}.${extOf(f.mime || f.blob.type)}`;
    ok(await sb.storage.from('media').upload(path, f.blob, { contentType: f.mime || f.blob.type, upsert: false }));
    ok(await sb.from('media').insert({ id, object_id: objectId, storage_path: path, mime: f.mime || f.blob.type || 'image/jpeg', width: f.width || null, height: f.height || null, duration: f.duration || 0, created_by: ctx.member.id }));
    ids.push(id);
  }
  return ids;
}

async function fn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch {}
    throw new Error(msg);
  }
  return data;
}

const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

const APP_AUTH_URL = 'com.bilanfreelance.styna://auth';
// Плагіни Capacitor є лише всередині застосунку Android
function nativeApp() {
  const C = window.Capacitor;
  if (!C?.isNativePlatform?.() || !C.Plugins?.Browser) return null;
  return C.Plugins;
}

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); }

export const supa = {
  mode: 'supabase',

  async init() {
    if (!window.supabase) await loadScript(new URL('../../vendor/supabase.js', import.meta.url).href);
    sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
    const nat = nativeApp();
    if (nat?.App) {
      nat.App.addListener('appUrlOpen', async ({ url }) => {
        if (!url || !url.startsWith(APP_AUTH_URL)) return;
        try { await nat.Browser.close(); } catch {}
        const q = new URL(url.replace(APP_AUTH_URL, 'https://x/auth'));
        const code = q.searchParams.get('code');
        const err = q.searchParams.get('error_description');
        if (err) { alert(`Вхід не вдався: ${err}`); return; }
        if (!code) return;
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (error) { alert(`Вхід не вдався: ${humanError(error)}`); return; }
        location.hash = '#/';
        location.reload();
      });
    }
  },
  onAuthChange(cb) { sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') cb(); }); },

  async resolveMedia(m) {
    if (!m) return null;
    if (m.url) return m.url;
    if (m.storage_path) return signPath(m.storage_path);
    return null;
  },

  async getSession() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { ctx = null; return null; }
    const user = { id: session.user.id, email: session.user.email, name: session.user.user_metadata?.full_name || session.user.email };
    const members = ok(await sb.rpc('claim_invites'));
    const member = (members || [])[0] || null;
    const company = member ? ok(await sb.from('companies').select('*').eq('id', member.company_id).single()) : null;
    ctx = { user, member, company };
    return ctx;
  },
  async signInGoogle() {
    // У застосунку Android Google не пускає у вбудоване вікно, тому вхід відкривається в браузері телефону,
    // а назад повертаємось за посиланням com.bilanfreelance.styna://auth
    const nat = nativeApp();
    if (nat) {
      const data = ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP_AUTH_URL, skipBrowserRedirect: true } }));
      await nat.Browser.open({ url: data.url });
      return;
    }
    const redirectTo = location.origin + location.pathname;
    ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } }));
  },
  async signOut() { await sb.auth.signOut(); ctx = null; },
  async createCompany({ name, city, full_name }) { ok(await sb.rpc('create_company', { p_name: name, p_city: city, p_full_name: full_name })); return this.getSession(); },

  // ── огляд ──
  async overview() {
    const money = canMoney();
    const since45 = new Date(Date.now() - 45 * 86400000).toISOString(), since14 = isoDay(new Date(Date.now() - 14 * 86400000));
    const [objects, members, clients, stages, warranty, entriesToday, hidden, reportsToday, dispatches, finance, changes, payments, entriesRecent, reportsRecent, receipts, reminders, defects, material_requests, payouts] = await Promise.all([
      sb.from('objects').select('*').order('created_at').then(ok),
      sb.from('members').select('*').order('created_at').then(ok),
      sb.from('clients').select('*').then(ok),
      sb.from('stages').select('*').then(ok),
      money ? sb.from('warranty_requests').select('*').then(ok) : [],
      sb.from('entries').select('id,object_id,kind,media_ids,stage_id,author_id').gte('created_at', startOfToday()).then(ok),
      sb.from('entries').select('object_id,stage_id,hidden_work,media_ids').eq('hidden_work', true).then(ok),
      sb.from('reports').select('*').eq('date', isoDay()).then(ok),
      sb.from('dispatches').select('*').then(ok),
      money ? sb.from('object_finance').select('*').then(ok) : [],
      money ? sb.from('changes').select('*').then(ok) : [],
      money ? sb.from('payments').select('*').then(ok) : [],
      sb.from('entries').select('id,object_id,kind,media_ids,stage_id,author_id,created_at,hidden_work,room_id,text').gte('created_at', since45).then(ok),
      sb.from('reports').select('object_id,date,status,sent_at').gte('date', since14).then(ok),
      money ? sb.from('receipts').select('id,object_id,shop,total,purchased_on,paid_by,items').then(ok) : [],
      sb.from('reminders').select('*').then(ok),
      sb.from('defects').select('*').then(ok),
      sb.from('material_requests').select('*').then(ok),
      money ? sb.from('payouts').select('*').then(ok) : [],
    ]);
    const fin = Object.fromEntries(finance.map((f) => [f.object_id, f.budget_total]));
    return {
      company: ctx.company, me: ctx.member, members, clients,
      objects: objects.map((o) => ({ ...o, budget_total: money ? Number(fin[o.id] || 0) : null })),
      stages, changes, payments, warranty,
      entriesToday: entriesToday.map((e) => ({ ...e, photos: e.media_ids.length })),
      hiddenEntries: hidden, reportsToday, dispatches,
      entriesRecent: entriesRecent.map((e) => ({ ...e, photos: (e.media_ids || []).length })), reportsRecent, receipts, reminders, defects, material_requests, payouts,
    };
  },

  async objectBundle(id) {
    const money = canMoney();
    const q = (t, sel = '*') => sb.from(t).select(sel).eq('object_id', id);
    const object = ok(await sb.from('objects').select('*').eq('id', id).maybeSingle());
    if (!object) throw new Error('Обʼєкт не знайдено або немає доступу');
    const [stages, entries, media, floors, rooms, pins, materials, reports, dispatches, members, client, finance, changes, payments, receipts, warranty, reminders, defects, material_requests, stock_items, payouts] = await Promise.all([
      q('stages').order('position').then(ok), q('entries').order('created_at', { ascending: false }).then(ok), q('media').then(ok),
      q('floors').order('position').then(ok), q('rooms').order('position').then(ok), q('pins').then(ok), q('materials').then(ok),
      q('reports').order('date', { ascending: false }).then(ok), q('dispatches').order('sent_at', { ascending: false }).then(ok),
      sb.from('members').select('*').eq('company_id', object.company_id).then(ok),
      object.client_id ? sb.from('clients').select('*').eq('id', object.client_id).maybeSingle().then(ok) : null,
      money ? sb.from('object_finance').select('*').eq('object_id', id).maybeSingle().then(ok) : null,
      money ? q('changes').order('number', { ascending: false }).then(ok) : [],
      money ? q('payments').order('position').then(ok) : [],
      money ? q('receipts').order('purchased_on', { ascending: false }).then(ok) : [],
      money ? q('warranty_requests').order('created_at', { ascending: false }).then(ok) : [],
      money ? q('reminders').order('due_on').then(ok) : [],
      q('defects').order('created_at', { ascending: false }).then(ok), q('material_requests').order('created_at', { ascending: false }).then(ok), q('stock_items').order('name').then(ok),
      money ? q('payouts').then(ok) : [],
    ]);
    return {
      object: { ...object, budget_total: money ? Number(finance?.budget_total || 0) : null, estimate: money ? finance?.estimate || [] : [], estimate_note: money ? finance?.estimate_note || '' : '' },
      company: ctx.company, client,
      foreman: members.find((m) => m.id === object.foreman_id) || null,
      workers: members.filter((m) => object.worker_ids?.includes(m.id)),
      stages, entries, media: Object.fromEntries(media.map((m) => [m.id, m])),
      changes, payments, receipts, floors, rooms, pins, materials, reports, warranty, reminders, dispatches, defects, material_requests, stock_items, payouts,
    };
  },

  // ── обʼєкти ──
  async saveObject(data) {
    const { client: cl, budget_total, id, ...rest } = data;
    delete rest.company_id; delete rest.created_at; delete rest.client_token; delete rest.tg_bind_code;
    // Залишаємо лише стовпці таблиці objects
    const COLS = ['title', 'apartment', 'city', 'district', 'lat', 'lng', 'kind', 'area_m2', 'status', 'start_date', 'due_date', 'handed_over_at', 'warranty_months', 'warranty_scope', 'client_id', 'foreman_id', 'worker_ids', 'entrance', 'door_code', 'notes', 'public_on_map', 'telegram_chat_title'];
    for (const k of Object.keys(rest)) if (!COLS.includes(k)) delete rest[k];
    if (cl && (cl.full_name || '').trim()) {
      if (rest.client_id) ok(await sb.from('clients').update(cl).eq('id', rest.client_id));
      else rest.client_id = ok(await sb.from('clients').insert({ ...cl, company_id: ctx.company.id }).select('id').single()).id;
    }
    let objectId = id;
    if (id) { if (Object.keys(rest).length) ok(await sb.from('objects').update(rest).eq('id', id)); }
    else {
      // Без .select(): правило читання перевіряє обʼєкт через can_see_object, а новий рядок у тому ж запиті ще не видно
      const newId = uuid();
      ok(await sb.from('objects').insert({ status: 'lead', city: ctx.company.city, ...rest, id: newId, company_id: ctx.company.id }));
      const o = ok(await sb.from('objects').select('*').eq('id', newId).single());
      objectId = o.id;
      const st = buildStages(o.start_date, o.due_date, o.kind);
      ok(await sb.from('stages').insert(st.map((s) => ({ ...s, object_id: o.id }))));
      if (!o.due_date && o.start_date) ok(await sb.from('objects').update({ due_date: st[st.length - 1].ends_on }).eq('id', o.id));
      const f = ok(await sb.from('floors').insert({ object_id: o.id, name: o.kind === 'Будинок' ? '1 поверх' : 'Квартира', position: 1 }).select('id').single());
      ok(await sb.from('rooms').insert(['Кухня', 'Санвузол', 'Кімната', 'Коридор'].map((name, i) => ({ object_id: o.id, floor_id: f.id, name, position: i + 1 }))));
    }
    if (budget_total != null) ok(await sb.from('object_finance').upsert({ object_id: objectId, budget_total: Number(budget_total) || 0 }));
    return { id: objectId };
  },
  async deleteObject(id) { ok(await sb.from('objects').delete().eq('id', id)); },

  async saveStage(s) { if (s.id) { const { id, ...r } = s; ok(await sb.from('stages').update(r).eq('id', id)); } else ok(await sb.from('stages').insert({ position: 99, ...s })); },
  async deleteStage(id) { ok(await sb.from('stages').delete().eq('id', id)); },
  async saveChecklist(stageId, checklist) { ok(await sb.rpc('stage_checklist', { p_stage: stageId, p_checklist: checklist })); },
  async addTemplateStages(objectId) {
    const o = ok(await sb.from('objects').select('id,start_date,due_date,kind').eq('id', objectId).single());
    const have = ok(await sb.from('stages').select('id').eq('object_id', objectId));
    if (have.length) throw new Error('Етапи вже є');
    ok(await sb.from('stages').insert(buildStages(o.start_date, o.due_date, o.kind).map((s) => ({ ...s, object_id: objectId }))));
  },

  // ── дефекти, заявки на матеріали, облік матеріалів, виплати ──
  async saveRow(table, { file, fixFile, ...row }) {
    if (!['defects', 'material_requests', 'stock_items', 'payouts'].includes(table)) throw new Error('Невідома таблиця');
    let objectId = row.object_id;
    if (!objectId && row.id && (file || fixFile)) objectId = ok(await sb.from(table).select('object_id').eq('id', row.id).single()).object_id;
    if (file) [row.media_id] = await storeFiles(objectId, [file]);
    if (fixFile) [row.fixed_media_id] = await storeFiles(objectId, [fixFile]);
    if (table === 'stock_items') row.updated_at = new Date().toISOString();
    if (row.id) { const { id, ...x } = row; return ok(await sb.from(table).update(x).eq('id', id).select('*').single()); }
    if (table === 'defects') row.created_by_name = row.created_by_name || ctx.member.full_name;
    if (table === 'material_requests') { row.author_id = ctx.member.id; row.author_name = ctx.member.full_name; }
    return ok(await sb.from(table).insert(row).select('*').single());
  },
  async deleteRow(table, id) {
    if (!['defects', 'material_requests', 'stock_items', 'payouts'].includes(table)) throw new Error('Невідома таблиця');
    ok(await sb.from(table).delete().eq('id', id));
  },
  async saveEstimate(objectId, estimate, note = '') { ok(await sb.from('object_finance').upsert({ object_id: objectId, estimate, estimate_note: note })); },

  async addEntry({ files = [], ...e }) {
    const media_ids = await storeFiles(e.object_id, files);
    const kind = e.kind || (files.some((f) => (f.mime || '').startsWith('audio')) ? 'voice' : files.length ? 'photo' : 'text');
    const row = { author_id: ctx.member.id, author_name: ctx.member.full_name, author_trade: ctx.member.trade, source: 'app', ...e, kind, media_ids };
    if (row.hidden_work) row.in_passport = true;
    return ok(await sb.from('entries').insert(row).select('*').single());
  },
  async updateEntry(id, patch) { ok(await sb.from('entries').update(patch).eq('id', id)); },
  async deleteEntry(id) { ok(await sb.from('entries').delete().eq('id', id)); },

  async addChange(c) { return ok(await sb.from('changes').insert({ created_by_name: ctx.member.full_name, ...c, amount: Number(c.amount) || 0 }).select('*').single()); },
  async updateChange(id, patch) { ok(await sb.from('changes').update(patch).eq('id', id)); },

  async savePayment(p) { if (p.id) { const { id, ...r } = p; ok(await sb.from('payments').update(r).eq('id', id)); } else ok(await sb.from('payments').insert({ position: 99, ...p })); },
  async deletePayment(id) { ok(await sb.from('payments').delete().eq('id', id)); },

  async addReceipt({ file, ...r }) {
    const [media_id] = file ? await storeFiles(r.object_id, [file]) : [null];
    ok(await sb.from('receipts').insert({ ...r, media_id, total: Number(r.total) || 0 }));
  },
  async deleteReceipt(id) { ok(await sb.from('receipts').delete().eq('id', id)); },
  async recognizeReceipt(mediaId) {
    try { return await fn('daily-report', { action: 'receipt', media_id: mediaId }); }
    catch (e) { return { ok: false, reason: /Edge Function|FunctionsFetch|404|non-2xx/i.test(e.message || '') ? 'Розпізнавання чеків ще не підключено на сервері.' : e.message }; }
  },

  async saveFloor({ file, ...f }) {
    const [mid] = file ? await storeFiles(f.object_id, [file]) : [null];
    const row = { ...f, ...(mid ? { plan_media_id: mid } : {}) };
    if (f.id) { const { id, ...r } = row; ok(await sb.from('floors').update(r).eq('id', id)); } else ok(await sb.from('floors').insert({ position: 99, ...row }));
  },
  async saveRoom(r) { if (r.id) { const { id, ...x } = r; ok(await sb.from('rooms').update(x).eq('id', id)); } else ok(await sb.from('rooms').insert({ position: 99, ...r })); },
  async savePin({ file, ...p }) {
    const [mid] = file ? await storeFiles(p.object_id, [file]) : [null];
    const row = { ...p, ...(mid ? { media_id: mid } : {}) };
    if (p.id) { const { id, ...x } = row; ok(await sb.from('pins').update(x).eq('id', id)); } else ok(await sb.from('pins').insert(row));
  },
  async deletePin(id) { ok(await sb.from('pins').delete().eq('id', id)); },

  async saveMaterial(m) { if (m.id) { const { id, ...x } = m; ok(await sb.from('materials').update(x).eq('id', id)); } else ok(await sb.from('materials').insert(m)); },
  async deleteMaterial(id) { ok(await sb.from('materials').delete().eq('id', id)); },

  async saveReport(r) { ok(await sb.from('reports').upsert({ author_name: ctx.member.full_name, ...r }, { onConflict: 'object_id,date' })); },
  async draftReportAI(objectId, date) {
    try { return { ok: true, ...(await fn('daily-report', { action: 'draft', object_id: objectId, date })) }; }
    catch (e) { return { ok: false, reason: /Edge Function|FunctionsFetch|404|non-2xx/i.test(e.message || '') ? 'AI ще не підключено на сервері: потрібен ключ Anthropic (див. README).' : e.message }; }
  },

  async updateWarranty(id, patch) { ok(await sb.from('warranty_requests').update(patch).eq('id', id)); },
  async saveReminder(r) { if (r.id) { const { id, ...x } = r; ok(await sb.from('reminders').update(x).eq('id', id)); } else ok(await sb.from('reminders').insert(r)); },
  async deleteReminder(id) { ok(await sb.from('reminders').delete().eq('id', id)); },

  async addDispatch(d) { ok(await sb.from('dispatches').insert(d)); },

  async inviteMember(m) { ok(await sb.from('members').insert({ ...m, email: (m.email || '').trim().toLowerCase(), company_id: ctx.company.id })); },
  async updateMember(id, patch) { ok(await sb.from('members').update(patch).eq('id', id)); },
  async removeMember(id) { ok(await sb.from('members').delete().eq('id', id)); },
  async updateCompany(patch) { ok(await sb.from('companies').update(patch).eq('id', ctx.company.id)); ctx.company = { ...ctx.company, ...patch }; },
  async saveClient(c) { const { id, ...x } = c; ok(await sb.from('clients').update(x).eq('id', id)); },

  // ── сторона клієнта ──
  async clientBundle(token) {
    const b = ok(await sb.rpc('client_view', { p_token: token }));
    if (!b) return null;
    const ids = Object.keys(b.media || {});
    if (ids.length) {
      try {
        const { urls } = await fn('client-api', { action: 'sign', token, ids });
        for (const [id, url] of Object.entries(urls || {})) if (b.media[id]) b.media[id].url = url;
      } catch (e) { console.warn('Підписані посилання недоступні', e); }
    }
    return b;
  },
  async clientDecide(token, changeId, decision, comment = '') { ok(await sb.rpc('client_decide', { p_token: token, p_change: changeId, p_decision: decision, p_comment: comment })); },
  async clientAcceptStage(token, stageId, note = '') { ok(await sb.rpc('client_accept_stage', { p_token: token, p_stage: stageId, p_note: note })); },
  async clientReportDefect(token, title, stageId = null) { ok(await sb.rpc('client_report_defect', { p_token: token, p_title: title, p_stage: stageId })); },
  async clientReview(token, rating, text, publicOk) { ok(await sb.rpc('client_review', { p_token: token, p_rating: rating, p_text: text, p_public: !!publicOk })); },
  async clientUndo(token, changeId) { ok(await sb.rpc('client_undo', { p_token: token, p_change: changeId })); },
  async clientWarranty(token, { file, reason, description }) {
    let media = null;
    if (file) media = (await fn('client-api', { action: 'upload', token, mime: file.mime, data: await blobToBase64(file.blob) })).media_id;
    return ok(await sb.rpc('client_warranty', { p_token: token, p_reason: reason, p_description: description || '', p_media: media }));
  },
  async clientCancelWarranty(token, id) { ok(await sb.rpc('client_cancel_warranty', { p_token: token, p_id: id })); },
  async clientAddPhoto(token, { file, room_id, text }) {
    await fn('client-api', { action: 'add-photo', token, room_id, text, mime: file.mime, data: await blobToBase64(file.blob) });
  },

  // ── публічна мапа ──
  async publicObjects(companyId) {
    const list = ok(await sb.rpc('public_objects', { p_company: companyId })) || [];
    const ids = list.flatMap((o) => [o.before, o.after]).filter(Boolean);
    let urls = {};
    if (ids.length) { try { urls = (await fn('client-api', { action: 'public-sign', company: companyId, ids })).urls || {}; } catch {} }
    return list.map((o) => ({ ...o, before: o.before ? { id: o.before, url: urls[o.before] } : null, after: o.after ? { id: o.after, url: urls[o.after] } : null }));
  },
  async publicCompany(companyId) { return ok(await sb.rpc('public_company', { p_company: companyId })); },
  async leadCompany(token) { return ok(await sb.rpc('lead_company', { p_token: token })); },
  async submitLead(token, d) { ok(await sb.rpc('submit_lead', { p_token: token, p_name: d.name, p_phone: d.phone, p_address: d.address, p_kind: d.kind || '', p_note: d.note || '', p_lat: d.lat ?? null, p_lng: d.lng ?? null })); },

  async resetDemo() {},
};
