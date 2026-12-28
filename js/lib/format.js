// Формати українською
const MONTHS_GEN = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const MONTHS_SHORT = ['січ','лют','бер','кві','тра','чер','лип','сер','вер','жов','лис','гру'];
const MONTHS_NOM = ['січень','лютий','березень','квітень','травень','червень','липень','серпень','вересень','жовтень','листопад','грудень'];
const MONTHS_LOC = ['січні','лютому','березні','квітні','травні','червні','липні','серпні','вересні','жовтні','листопаді','грудні'];
const DAYS = ['Неділя','Понеділок','Вівторок','Середа','Четвер','Пʼятниця','Субота'];

export const toDate = (d) => (d instanceof Date ? d : new Date(d));
export const isoDay = (d = new Date()) => { const x = toDate(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const addDays = (d, n) => { const x = new Date(toDate(d)); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => isoDay(a) === isoDay(b);
export const dayDiff = (a, b) => Math.round((new Date(isoDay(a)) - new Date(isoDay(b))) / 86400000);

export function money(n, { short = false } = {}) {
  const v = Math.round(Number(n) || 0);
  if (short && Math.abs(v) >= 1000) {
    const t = v / 1000;
    return `${(Math.round(t * 10) / 10).toString().replace('.', ',')} тис.`;
  }
  return v.toLocaleString('uk-UA').replace(/\u00a0|,/g, ' ').replace(/\s/g, ' ');
}
export const uah = (n, o) => `${money(n, o)} грн`;

export function dateLong(d) { const x = toDate(d); return `${x.getDate()} ${MONTHS_GEN[x.getMonth()]}`; }
export function dateFull(d) { const x = toDate(d); return `${x.getDate()} ${MONTHS_GEN[x.getMonth()]} ${x.getFullYear()}`; }
export function dateShort(d) { const x = toDate(d); return `${x.getDate()} ${MONTHS_SHORT[x.getMonth()]}`; }
export function dateNum(d) { const x = toDate(d); return `${String(x.getDate()).padStart(2, '0')}.${String(x.getMonth() + 1).padStart(2, '0')}.${x.getFullYear()}`; }
export function monthYear(d) { const x = toDate(d); const m = MONTHS_NOM[x.getMonth()]; return `${m[0].toUpperCase()}${m.slice(1)} ${x.getFullYear()}`; }
export function inMonth(d) { return `у ${MONTHS_LOC[toDate(d).getMonth()]}`; }
export function weekdayLong(d = new Date()) { const x = toDate(d); return `${DAYS[x.getDay()]}, ${dateLong(x)}`; }
export const time = (d) => { const x = toDate(d); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };

const isoDayLocal = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export function range(a, b) {
  if (!a && !b) return '';
  if (!b) return dateShort(a);
  const x = toDate(a), y = toDate(b);
  if (isoDayLocal(x) === isoDayLocal(y)) return dateShort(x);
  if (x.getMonth() === y.getMonth()) return `${x.getDate()}–${y.getDate()} ${MONTHS_SHORT[y.getMonth()]}`;
  return `${dateShort(x)} – ${dateShort(y)}`;
}

// «сьогодні 16:20», «вчора 09:10», «18 листопада»
export function when(d) {
  const x = toDate(d), now = new Date();
  const diff = dayDiff(now, x);
  if (diff === 0) return `сьогодні ${time(x)}`;
  if (diff === 1) return `вчора ${time(x)}`;
  return dateLong(x);
}

// Відмінки: plural(3, ['фото','фото','фото']), plural(2, ['день','дні','днів'])
export function plural(n, [one, few, many]) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
export const nWord = (n, forms) => `${n} ${plural(n, forms)}`;

export function initials(name = '') {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '·';
}
export const firstName = (name = '') => name.trim().split(/\s+/)[0] || name;

// Кличний відмінок для коротких звертань на кнопках («Ігорю», «Олено»), з запасним варіантом
const VOC = { 'Ігор': 'Ігорю', 'Олена': 'Олено', 'Тарас': 'Тарасе', 'Марія': 'Маріє', 'Віталій': 'Віталію', 'Микола': 'Миколо', 'Андрій': 'Андрію', 'Оксана': 'Оксано', 'Сергій': 'Сергію', 'Дмитро': 'Дмитре', 'Юрій': 'Юрію', 'Наталія': 'Наталіє', 'Ірина': 'Ірино', 'Олег': 'Олеже', 'Роман': 'Романе', 'Петро': 'Петре' };
export function vocative(name = '') {
  const f = firstName(name);
  if (VOC[f]) return VOC[f];
  if (/а$/.test(f)) return f.replace(/а$/, 'о');
  if (/ія$/.test(f)) return f.replace(/ія$/, 'іє');
  if (/й$/.test(f)) return f.replace(/й$/, 'ю');
  if (/[бвгґджзклмнпрстфхцчшщ]$/i.test(f)) return f + 'е';
  return f;
}
// Давальний відмінок для «Надіслати Олені»
const DAT = { 'Ігор': 'Ігорю', 'Олена': 'Олені', 'Тарас': 'Тарасу', 'Марія': 'Марії', 'Віталій': 'Віталію', 'Микола': 'Миколі', 'Андрій': 'Андрію', 'Оксана': 'Оксані', 'Сергій': 'Сергію', 'Дмитро': 'Дмитру', 'Юрій': 'Юрію', 'Наталія': 'Наталії', 'Ірина': 'Ірині', 'Олег': 'Олегу', 'Роман': 'Роману', 'Петро': 'Петру' };
export function dative(name = '') {
  const f = firstName(name);
  if (DAT[f]) return DAT[f];
  if (/а$/.test(f)) return f.replace(/а$/, 'і');
  if (/ія$/.test(f)) return f.replace(/ія$/, 'ії');
  if (/й$/.test(f)) return f.replace(/й$/, 'ю');
  if (/[бвгґджзклмнпрстфхцчшщ]$/i.test(f)) return f + 'у';
  return f;
}
