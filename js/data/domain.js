// Предметна область: статуси, ролі, шари, розрахунки. Спільне для демо й Supabase.
import { isoDay, dayDiff } from '../lib/format.js';

export const ROLES = {
  owner: { label: 'Власник', money: true, all: true },
  foreman: { label: 'Прораб', money: true, all: true },
  worker: { label: 'Майстер', money: false, all: false },
};

export const OBJECT_STATUS = {
  lead: { label: 'Замір', color: '#FFFFFF', order: 1 },
  estimate: { label: 'Кошторис', color: '#FFFFFF', order: 2 },
  in_progress: { label: 'У роботі', color: '#FFC83D', order: 3 },
  handed_over: { label: 'Здано', color: '#8E9196', order: 4 },
  warranty: { label: 'На гарантії', color: '#8E9196', order: 5 },
};
export const statusChip = (s) => ({
  lead: { bg: '#FFFFFF', fg: '#000' },
  estimate: { bg: '#FFFFFF', fg: '#000' },
  in_progress: { bg: '#FFC83D', fg: '#000' },
  handed_over: { bg: '#2F3237', fg: '#E4E5E7' },
  warranty: { bg: '#2F3237', fg: '#E4E5E7' },
}[s] || { bg: '#2F3237', fg: '#fff' });

export const OBJECT_KINDS = ['Квартира', 'Будинок', 'Санвузол', 'Кухня', 'Комерційне приміщення', 'Окрема кімната'];

// Шари інженерії на плані й у паспорті
export const LAYERS = {
  electric: { label: 'Електрика', color: '#FFC83D', short: 'Е' },
  water: { label: 'Вода', color: '#5AA9E6', short: 'В' },
  sewer: { label: 'Каналізація', color: '#8E9196', short: 'К' },
  heating: { label: 'Опалення', color: '#FF7A59', short: 'О' },
  floor_heating: { label: 'Тепла підлога', color: '#F2994A', short: 'Т' },
  other: { label: 'Інше', color: '#FFFFFF', short: '•' },
};

export const CHANGE_STATUS = {
  pending: { label: 'чекає клієнта', tone: 'alert' },
  approved: { label: 'погоджено', tone: 'yellow' },
  rejected: { label: 'відхилено', tone: '' },
  cancelled: { label: 'скасовано', tone: '' },
};

export const WARRANTY_STATUS = {
  new: { label: 'Нова', tone: 'alert' },
  scheduled: { label: 'Призначено', tone: 'yellow' },
  done: { label: 'Виконано', tone: '' },
};

export const WARRANTY_REASONS = [
  { id: 'tap', label: 'Протікає змішувач', low: 'протікає змішувач' },
  { id: 'crack', label: 'Тріщина', low: 'тріщина' },
  { id: 'tile', label: 'Відклеїлась плитка', low: 'відклеїлась плитка' },
  { id: 'socket', label: 'Не працює розетка', low: 'не працює розетка' },
  { id: 'door', label: 'Двері чи вікна', low: 'двері чи вікна' },
  { id: 'other', label: 'Інше', low: 'інша проблема' },
];

// Типова послідовність етапів ремонту квартири. hidden — етап з прихованими роботами:
// його не закрити, доки немає фото стін до оздоблення.
export const STAGE_TEMPLATE = [
  { name: 'Демонтаж', days: 5 },
  { name: 'Електрика', days: 9, hidden: true, photos: 4 },
  { name: 'Сантехніка', days: 6, hidden: true, photos: 4 },
  { name: 'Штукатурка стін', days: 12 },
  { name: 'Стяжка підлоги', days: 10, hidden: true, photos: 2 },
  { name: 'Плитка', days: 12 },
  { name: 'Шпаклювання і фарбування', days: 10 },
  { name: 'Підлога і двері', days: 6 },
  { name: 'Прибирання і здача', days: 1 },
];

// Чек-листи етапів: що перевірити й сфотографувати перед закриттям
const CHECKS = [
  [/демонтаж/i, ['Вивезено сміття', 'Стіни й підлога оглянуті на тріщини', 'Фото приміщення після демонтажу']],
  [/електрик/i, ['Траси кабелю сфотографовані з рулеткою', 'Підрозетники на рівні за проєктом', 'Групи підписані в щитку', 'Мегаомметр: ізоляція в нормі']],
  [/сантехнік|монтаж сантех/i, ['Труби сфотографовані до закриття', 'Опресовка 6 бар, 30 хвилин без падіння', 'Виводи на висоті за проєктом']],
  [/штукатур|вирівнюв/i, ['Маяки виставлені за рівнем', 'Кути 90°, перевірено косинцем', 'Перепад не більше 2 мм на 2 м']],
  [/стяжк|гідроізол/i, ['Гідроізоляція з заходом на стіни 20 см', 'Тест водою 24 години без протікань', 'Рівень стяжки перевірено, перепад до 2 мм']],
  [/плитк|фартух/i, ['Розкладка погоджена з клієнтом', 'Шви рівні, без пустот під плиткою', 'Затирка й силікон без розривів']],
  [/шпаклюв|фарбув/i, ['Перевірено під бічним світлом', 'Кути й відкоси рівні', 'Фарба без смуг у два шари']],
  [/підлог|двер/i, ['Компенсаційний зазор по периметру', 'Двері зачиняються без тертя', 'Плінтус і пороги закріплені']],
  [/прибиран|здач/i, ['Генеральне прибирання', 'Матеріали в запасі підписані й залишені клієнту', 'Паспорт ремонту перевірено']],
];
export function defaultChecklist(name = '') {
  const hit = CHECKS.find(([re]) => re.test(name));
  return hit ? hit[1].map((text) => ({ text, done: false })) : [];
}
export const checklistLeft = (s) => (s.checklist || []).filter((c) => !c.done).length;

// Графік оплат за етапами: аванс і далі пропорційно тривалості етапів, 5% утримання до здачі
export function scheduleFromStages(stages, total, { advancePct = 30, retentionPct = 5 } = {}) {
  const t = Math.round(Number(total) || 0);
  if (!t || !stages.length) return [];
  const adv = Math.round((t * advancePct) / 100 / 100) * 100, ret = Math.round((t * retentionPct) / 100 / 100) * 100;
  const rest = t - adv - ret;
  const dur = stages.map((s) => (s.starts_on && s.ends_on ? Math.max(1, (new Date(s.ends_on) - new Date(s.starts_on)) / 86400000 + 1) : 1));
  const sum = dur.reduce((a, d) => a + d, 0);
  // Обʼєднуємо дрібні етапи, щоб платежів було не більше 5
  const groups = []; let cur = null;
  stages.forEach((s, i) => {
    if (!cur) cur = { stages: [], days: 0 };
    cur.stages.push(s); cur.days += dur[i];
    if (cur.days / sum >= 0.18 || i === stages.length - 1) { groups.push(cur); cur = null; }
  });
  // Хвіст із дрібних етапів (менше 9% тривалості) приєднуємо до попереднього платежу
  if (groups.length > 1 && groups[groups.length - 1].days / sum < 0.09) { const last = groups.pop(); const prev = groups[groups.length - 1]; prev.stages.push(...last.stages); prev.days += last.days; }
  const rows = [{ title: 'Аванс на старт', amount: adv, due_on: stages[0].starts_on || null, stage_id: null, retention: false }];
  let left = rest;
  groups.forEach((g, i) => {
    const last = g.stages[g.stages.length - 1];
    const amount = i === groups.length - 1 ? left : Math.round((rest * g.days) / sum / 100) * 100;
    left -= amount;
    rows.push({ title: `Після етапу «${last.name}»`, amount, due_on: last.ends_on || null, stage_id: last.id || null, retention: false });
  });
  if (ret) rows.push({ title: 'Утримання до здачі', amount: ret, due_on: stages[stages.length - 1].ends_on || null, stage_id: null, retention: true });
  return rows.filter((r) => r.amount > 0);
}

// Кошторис: рядок = робота чи матеріал, кількість, одиниця, ціна
export const estimateTotal = (lines = []) => lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
export const ESTIMATE_UNITS = ['м²', 'м.п.', 'шт', 'точка', 'компл.', 'посл.', 'кг', 'м³'];

// Окремі шаблони для невеликих робіт: санвузол і кухня не потребують штукатурки всієї квартири
export const STAGE_TEMPLATES = {
  'Санвузол': [
    { name: 'Демонтаж', days: 2 }, { name: 'Сантехніка', days: 3, hidden: true, photos: 4 }, { name: 'Електрика', days: 1, hidden: true, photos: 2 },
    { name: 'Гідроізоляція і стяжка', days: 4, hidden: true, photos: 2 }, { name: 'Плитка', days: 6 }, { name: 'Монтаж сантехніки', days: 2 }, { name: 'Прибирання і здача', days: 1 },
  ],
  'Кухня': [
    { name: 'Демонтаж', days: 2 }, { name: 'Електрика', days: 3, hidden: true, photos: 4 }, { name: 'Сантехніка', days: 2, hidden: true, photos: 2 },
    { name: 'Вирівнювання стін', days: 4 }, { name: 'Фартух і плитка', days: 4 }, { name: 'Шпаклювання і фарбування', days: 4 }, { name: 'Прибирання і здача', days: 1 },
  ],
  'Окрема кімната': [
    { name: 'Демонтаж', days: 2 }, { name: 'Електрика', days: 3, hidden: true, photos: 3 }, { name: 'Штукатурка стін', days: 5 },
    { name: 'Шпаклювання і фарбування', days: 5 }, { name: 'Підлога і двері', days: 3 }, { name: 'Прибирання і здача', days: 1 },
  ],
};

// Етапи за шаблоном. Якщо задано дату здачі, тривалості пропорційно підганяються під неї.
export function buildStages(startISO, dueISO = null, kind = 'Квартира') {
  const tpl = STAGE_TEMPLATES[kind] || STAGE_TEMPLATE;
  let d = new Date(startISO || isoDay());
  const total = tpl.reduce((a, t) => a + t.days, 0);
  const avail = dueISO ? Math.round((new Date(dueISO) - d) / 86400000) + 1 : 0;
  const k = avail >= tpl.length ? avail / total : 1;
  return tpl.map((t, i) => {
    const days = Math.max(1, Math.round(t.days * k));
    const s = new Date(d); const e = new Date(d); e.setDate(e.getDate() + days - 1);
    d = new Date(e); d.setDate(d.getDate() + 1);
    if (dueISO && i === tpl.length - 1 && k !== 1) { s.setTime(Math.min(s.getTime(), new Date(dueISO).getTime())); e.setTime(new Date(dueISO).getTime()); }
    return { position: i + 1, name: t.name, starts_on: isoDay(s), ends_on: isoDay(e), status: 'todo', progress: 0, hidden_work: !!t.hidden, required_photos: t.photos || 0, checklist: defaultChecklist(t.name) };
  });
}

// Готовність обʼєкта з урахуванням тривалості етапів: 12 днів штукатурки важать більше за день прибирання
export function objectProgress(stages = []) {
  if (!stages.length) return 0;
  const dur = (s) => (s.starts_on && s.ends_on ? Math.max(1, Math.round((new Date(s.ends_on) - new Date(s.starts_on)) / 86400000) + 1) : 1);
  const total = stages.reduce((a, s) => a + dur(s), 0);
  return Math.round(stages.reduce((a, s) => a + dur(s) * (s.status === 'done' ? 100 : Math.min(100, s.progress || 0)), 0) / total);
}
export const currentStage = (stages = []) => stages.find((s) => s.status === 'doing') || stages.find((s) => s.status === 'todo') || null;
export const doneCount = (stages = []) => stages.filter((s) => s.status === 'done').length;

// Скільки фото прихованих робіт уже є в етапі
export function hiddenPhotoCount(stage, entries = []) {
  return entries.filter((e) => e.stage_id === stage.id && e.hidden_work).reduce((a, e) => a + (e.media_ids?.length || 0), 0);
}
export function stageBlocked(stage, entries) {
  if (!stage.hidden_work || !stage.required_photos) return null;
  const have = hiddenPhotoCount(stage, entries);
  return have < stage.required_photos ? { have, need: stage.required_photos } : null;
}

export function budget(object, changes = []) {
  const approved = changes.filter((c) => c.status === 'approved').reduce((a, c) => a + Number(c.amount || 0), 0);
  return { base: Number(object.budget_total || 0), approved, total: Number(object.budget_total || 0) + approved };
}
export function paidSum(payments = []) { return payments.filter((p) => p.status === 'paid').reduce((a, p) => a + Number(p.amount || 0), 0); }
export function nextPayment(payments = []) { return payments.filter((p) => p.status !== 'paid').sort((a, b) => (a.due_on || '9').localeCompare(b.due_on || '9'))[0] || null; }
export function overdue(p, today = isoDay()) { return p.status !== 'paid' && p.due_on && p.due_on < today; }

export function warrantyLeft(object, now = new Date()) {
  if (!object.handed_over_at) return null;
  const start = new Date(object.handed_over_at);
  const end = new Date(start); end.setMonth(end.getMonth() + (object.warranty_months || 24));
  const months = Math.max(0, Math.round((end - now) / (30.44 * 86400000)));
  return { end, months, total: object.warranty_months || 24, daysLeft: dayDiff(end, now) };
}

export const MEDIA_KIND = (m) => (m?.mime || '').startsWith('audio') ? 'voice' : (m?.mime || '').startsWith('video') ? 'video' : 'photo';
