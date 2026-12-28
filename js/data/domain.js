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

export function buildStages(startISO) {
  let d = new Date(startISO || isoDay());
  return STAGE_TEMPLATE.map((t, i) => {
    const s = new Date(d); const e = new Date(d); e.setDate(e.getDate() + t.days - 1);
    d = new Date(e); d.setDate(d.getDate() + 1);
    return { position: i + 1, name: t.name, starts_on: isoDay(s), ends_on: isoDay(e), status: 'todo', progress: 0, hidden_work: !!t.hidden, required_photos: t.photos || 0 };
  });
}

export function objectProgress(stages = []) {
  if (!stages.length) return 0;
  const sum = stages.reduce((a, s) => a + (s.status === 'done' ? 100 : Math.min(100, s.progress || 0)), 0);
  return Math.round(sum / stages.length);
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
