// Демо-дані: вигадана компанія «Рівень» (Луцьк). Дати рахуються від сьогодні, щоб демо не старіло.
import { isoDay, addDays } from '../lib/format.js';
import { ill } from './illustrations.js';
import { defaultChecklist } from './domain.js';

let n = 0;
const id = (p) => `${p}_${(++n).toString(36)}`;
const D = (k) => isoDay(addDays(new Date(), k));
const at = (dayOffset, hh, mm = 0) => { const d = addDays(new Date(), dayOffset); d.setHours(hh, mm, 0, 0); return d.toISOString(); };

export function buildDemo() {
  n = 0;
  const company = { id: 'co_riven', name: 'Рівень', city: 'Луцьк', about: 'ремонти квартир і будинків', phone: '+380 50 000 00 00', telegram_username: 'riven_lutsk_demo', public_map: true, created_at: at(-400, 9) };

  const m = (full_name, role, trade, extra = {}) => ({ id: id('m'), company_id: company.id, user_id: null, email: '', full_name, role, trade, telegram_username: '', phone: '', active: true, ...extra });
  const taras = m('Тарас Гнатюк', 'owner', 'власник', { email: 'owner@demo.riven', telegram_username: 'taras_demo' });
  const igor = m('Ігор Савчук', 'foreman', 'прораб', { email: 'igor@demo.riven', telegram_username: 'igor_savchuk_demo' });
  const vitaliy = m('Віталій Бондар', 'worker', 'плиточник', { email: 'vitaliy@demo.riven', telegram_username: 'vitaliy_tile_demo' });
  const mykola = m('Микола Ткачук', 'worker', 'електрик', { email: 'mykola@demo.riven' });
  const serhiy = m('Сергій Мельник', 'worker', 'сантехнік', { email: 'serhiy@demo.riven' });
  const oksana = m('Оксана Кравець', 'worker', 'маляр', { email: 'oksana@demo.riven' });
  const members = [taras, igor, vitaliy, mykola, serhiy, oksana];

  const c = (full_name, phone, telegram_username = '') => ({ id: id('c'), company_id: company.id, full_name, phone, email: '', telegram_username });
  const olena = c('Олена Мисюк', '+380 67 000 00 01', 'olena_m_demo');
  const andriy = c('Андрій Ковальчук', '+380 67 000 00 02');
  const natalia = c('Наталія Савчин', '+380 67 000 00 03');
  const roman = c('Роман Дячук', '+380 67 000 00 04');
  const petro = c('Петро Гаврилюк', '+380 67 000 00 05');
  const iryna = c('Ірина Шевчук', '+380 67 000 00 06');
  const maria = c('Марія Литвин', '+380 67 000 00 07', 'maria_lytvyn_demo');
  const oleh = c('Олег Ничипорук', '+380 67 000 00 08');
  const yuriy = c('Юрій Пасічник', '+380 67 000 00 09');
  const clients = [olena, andriy, natalia, roman, petro, iryna, maria, oleh, yuriy];

  const o = (x) => ({ id: id('o'), company_id: company.id, city: 'Луцьк', warranty_months: 24, warranty_scope: 'плитка, електрика, сантехніка, стяжка й шпаклювання', public_on_map: false, entrance: '', door_code: '', notes: '', worker_ids: [], handed_over_at: null, created_at: at(-90, 10), ...x });
  const o1 = o({ title: 'Кравчука 21', apartment: 'кв. 48', district: '33-й мікрорайон', lat: 50.7703, lng: 25.3528, kind: 'Квартира', area_m2: 64, status: 'in_progress', start_date: D(-54), due_date: D(26), client_id: olena.id, foreman_id: igor.id, budget_total: 456200, client_token: 'demo-kravchuka', entrance: 'під\'їзд 2, 7 поверх', door_code: '48К1953', worker_ids: [vitaliy.id, mykola.id, serhiy.id, oksana.id], telegram_chat_title: 'Кравчука 21 · бригада' });
  const o2 = o({ title: 'Ковельська 45', apartment: 'кв. 7', district: 'Центр', lat: 50.7509, lng: 25.3098, kind: 'Санвузол', area_m2: 6, status: 'in_progress', start_date: D(-20), due_date: D(12), client_id: andriy.id, foreman_id: igor.id, budget_total: 96000, client_token: 'demo-kovelska', worker_ids: [vitaliy.id, serhiy.id] });
  const o3 = o({ title: 'Шевченка 12', apartment: 'кв. 3', district: 'Старе місто', lat: 50.7398, lng: 25.3241, kind: 'Квартира', area_m2: 52, status: 'in_progress', start_date: D(-61), due_date: D(18), client_id: natalia.id, foreman_id: igor.id, budget_total: 384000, client_token: 'demo-shevchenka', worker_ids: [oksana.id] });
  const o4 = o({ title: 'Соборності 11', apartment: 'кв. 90', district: 'Гнідава', lat: 50.7618, lng: 25.3641, kind: 'Квартира', area_m2: 71, status: 'in_progress', start_date: D(-12), due_date: D(78), client_id: roman.id, foreman_id: igor.id, budget_total: 512000, client_token: 'demo-sobornosti', worker_ids: [mykola.id] });
  const o5 = o({ title: 'Рівненська 76', apartment: 'будинок', district: 'Вишків', lat: 50.7372, lng: 25.3765, kind: 'Будинок', area_m2: 138, status: 'in_progress', start_date: D(-40), due_date: D(64), client_id: petro.id, foreman_id: igor.id, budget_total: 920000, client_token: 'demo-rivnenska', worker_ids: [serhiy.id, mykola.id] });
  const o6 = o({ title: 'Карпенка-Карого 6', apartment: 'кв. 21', district: 'Центр', lat: 50.7478, lng: 25.3372, kind: 'Квартира', area_m2: 47, status: 'estimate', start_date: D(15), due_date: D(90), client_id: iryna.id, foreman_id: igor.id, budget_total: 341000, client_token: 'demo-karpenka' });
  const o7 = o({ title: 'Глушець 3', apartment: 'кв. 12', district: 'Центр', lat: 50.7445, lng: 25.3107, kind: 'Квартира', area_m2: 58, status: 'warranty', start_date: D(-140), due_date: D(-44), handed_over_at: D(-44), client_id: maria.id, foreman_id: igor.id, budget_total: 402000, client_token: 'demo-hlushets', public_on_map: true, worker_ids: [vitaliy.id, mykola.id, serhiy.id] });
  const o8 = o({ title: 'Львівська 140', apartment: 'будинок', district: 'Теремно', lat: 50.7219, lng: 25.2968, kind: 'Будинок', area_m2: 120, status: 'lead', start_date: D(2), due_date: null, client_id: oleh.id, foreman_id: igor.id, budget_total: 0, client_token: 'demo-lvivska', notes: 'Замір у середу о 10:00. Клієнт хоче тепла підлога на першому поверсі.' });
  const o9 = o({ title: 'Дубнівська 18', apartment: 'кв. 5', district: 'Дубнівський', lat: 50.7322, lng: 25.3460, kind: 'Квартира', area_m2: 44, status: 'warranty', start_date: D(-330), due_date: D(-240), handed_over_at: D(-240), client_id: yuriy.id, foreman_id: igor.id, budget_total: 298000, client_token: 'demo-dubnivska', public_on_map: true });
  const objects = [o1, o2, o3, o4, o5, o6, o7, o8, o9];

  // Етапи
  const stages = [];
  const st = (obj, rows) => rows.forEach((r, i) => stages.push({ id: id('s'), object_id: obj.id, position: i + 1, name: r[0], starts_on: D(r[1]), ends_on: D(r[2]), status: r[3], progress: r[4] ?? (r[3] === 'done' ? 100 : 0), hidden_work: !!r[5], required_photos: r[5] || 0 }));
  st(o1, [['Демонтаж', -54, -50, 'done'], ['Електрика', -49, -40, 'done', 0, 4], ['Сантехніка', -39, -33, 'done', 0, 4], ['Штукатурка стін', -32, -19, 'done'], ['Стяжка підлоги', -18, -7, 'done', 0, 2], ['Плитка', -6, 7, 'doing', 60], ['Шпаклювання і фарбування', 8, 17, 'todo'], ['Підлога і двері', 18, 23, 'todo'], ['Прибирання і здача', 26, 26, 'todo']]);
  st(o2, [['Демонтаж', -20, -18, 'done'], ['Сантехніка', -17, -12, 'done', 0, 3], ['Гідроізоляція', -11, -9, 'done'], ['Плитка', -8, 5, 'doing', 55], ['Монтаж сантехніки й здача', 6, 12, 'todo']]);
  st(o3, [['Демонтаж', -61, -57, 'done'], ['Електрика', -56, -48, 'done', 0, 4], ['Сантехніка', -47, -42, 'done', 0, 3], ['Штукатурка стін', -41, -30, 'done'], ['Стяжка підлоги', -29, -20, 'done', 0, 2], ['Плитка', -19, -8, 'done'], ['Шпаклювання і фарбування', -7, 9, 'doing', 70], ['Підлога і двері', 10, 16, 'todo'], ['Прибирання і здача', 18, 18, 'todo']]);
  st(o4, [['Демонтаж', -12, -6, 'done'], ['Електрика', -5, 4, 'doing', 90, 4], ['Сантехніка', 5, 11, 'todo', 0, 4], ['Штукатурка стін', 12, 25, 'todo'], ['Стяжка підлоги', 26, 36, 'todo', 0, 2], ['Плитка', 37, 50, 'todo'], ['Шпаклювання і фарбування', 51, 62, 'todo'], ['Підлога і двері', 63, 72, 'todo'], ['Прибирання і здача', 78, 78, 'todo']]);
  st(o5, [['Демонтаж', -40, -34, 'done'], ['Електрика', -33, -22, 'done', 0, 6], ['Сантехніка й опалення', -21, -10, 'done', 0, 6], ['Штукатурка стін', -9, 12, 'doing', 45], ['Стяжка й тепла підлога', 13, 28, 'todo', 0, 4], ['Плитка', 29, 44, 'todo'], ['Шпаклювання і фарбування', 45, 58, 'todo'], ['Прибирання і здача', 64, 64, 'todo']]);
  st(o6, [['Демонтаж', 15, 19, 'todo'], ['Електрика', 20, 28, 'todo', 0, 4], ['Сантехніка', 29, 34, 'todo', 0, 4], ['Штукатурка стін', 35, 46, 'todo'], ['Плитка', 47, 58, 'todo'], ['Шпаклювання і фарбування', 59, 70, 'todo'], ['Прибирання і здача', 90, 90, 'todo']]);
  st(o7, [['Демонтаж', -140, -135, 'done'], ['Електрика', -134, -124, 'done', 0, 4], ['Сантехніка', -123, -116, 'done', 0, 4], ['Штукатурка стін', -115, -100, 'done'], ['Стяжка підлоги', -99, -88, 'done', 0, 2], ['Плитка', -87, -70, 'done'], ['Шпаклювання і фарбування', -69, -55, 'done'], ['Підлога і двері', -54, -46, 'done'], ['Прибирання і здача', -44, -44, 'done']]);
  st(o9, [['Демонтаж', -330, -326, 'done'], ['Інженерія', -325, -310, 'done'], ['Чорнові роботи', -309, -285, 'done'], ['Чистові роботи', -284, -245, 'done'], ['Прибирання і здача', -240, -240, 'done']]);
  const sid = (obj, name) => stages.find((s) => s.object_id === obj.id && s.name === name)?.id;

  // Поверхи, кімнати, план
  const media = [];
  const md = (obj, url, mime = 'image/svg+xml', extra = {}) => { const x = { id: id('md'), object_id: obj.id, url, mime, created_at: extra.created_at || at(-1, 12), ...extra }; media.push(x); return x.id; };
  const floors = [], rooms = [];
  const mkPlan = (obj) => {
    const f = { id: id('f'), object_id: obj.id, name: 'Квартира', position: 1, plan_media_id: md(obj, ill.plan(), 'image/svg+xml', { width: 800, height: 600 }) };
    floors.push(f);
    const r = {};
    ['Кухня', 'Санвузол', 'Спальня', 'Вітальня', 'Коридор'].forEach((name, i) => { const x = { id: id('r'), object_id: obj.id, floor_id: f.id, name, position: i + 1 }; rooms.push(x); r[name] = x.id; });
    return { f, r };
  };
  const p1 = mkPlan(o1);
  const p7 = mkPlan(o7);

  // Записи стрічки
  const entries = [];
  const en = (obj, author, dayOff, hh, mm, text, opts = {}) => {
    const e = { id: id('e'), object_id: obj.id, author_id: author.id, author_name: author.full_name, author_trade: author.trade, source: opts.source || 'telegram', kind: opts.kind || 'photo', text, transcript: opts.transcript || '', room_id: opts.room || null, stage_id: opts.stage || null, hidden_work: !!opts.hidden, in_passport: !!opts.passport || !!opts.hidden, layer: opts.layer || null, media_ids: [], duration: opts.duration || 0, created_at: at(dayOff, hh, mm) };
    (opts.imgs || []).forEach((u) => e.media_ids.push(md(obj, u, 'image/svg+xml', { created_at: e.created_at })));
    entries.push(e); return e;
  };
  // Кравчука 21
  en(o1, mykola, -44, 15, 30, 'Кухня до шпаклювання: 6 розеток під техніку, кабель ВВГнг 3×2,5. Траса на 30 см нижче стелі.', { room: p1.r['Кухня'], stage: sid(o1, 'Електрика'), hidden: true, layer: 'electric', imgs: [ill.cables(11), ill.cables(12)] });
  en(o1, mykola, -42, 11, 5, 'Спальня: вимикач біля дверей на 90 см, розетки по боках ліжка на 30 см.', { room: p1.r['Спальня'], stage: sid(o1, 'Електрика'), hidden: true, layer: 'electric', imgs: [ill.cables(13), ill.cables(14)] });
  en(o1, serhiy, -36, 13, 40, 'Санвузол: труби ХВП і ГВП на 20 см від підлоги, вертикально до змішувача на 105 см.', { room: p1.r['Санвузол'], stage: sid(o1, 'Сантехніка'), hidden: true, layer: 'water', imgs: [ill.pipes(15), ill.pipes(16), ill.pipes(17), ill.pipes(18)] });
  en(o1, igor, -12, 17, 10, 'Стяжка в санвузлі над теплою підлогою, крок труби 15 см. Терморегулятор біля дверей.', { room: p1.r['Санвузол'], stage: sid(o1, 'Стяжка підлоги'), hidden: true, layer: 'floor_heating', imgs: [ill.screed(19), ill.screed(20)] });
  en(o1, oksana, -1, 17, 45, 'Коридор: стіни заґрунтовано під шпаклювання, 14 м².', { room: p1.r['Коридор'], stage: sid(o1, 'Плитка'), imgs: [ill.plaster(21)] });
  en(o1, vitaliy, 0, 10, 10, 'Кухня: фартух розмічено під плитку 10×30, кути вирівняно.', { room: p1.r['Кухня'], stage: sid(o1, 'Плитка'), imgs: [ill.kitchen(22)] });
  const eVoice = en(o1, igor, 0, 12, 5, 'Кухня: тріщина 40 см біля вікна. Пропоную армувати сіткою, +1 200 грн.', { kind: 'voice', duration: 48, transcript: 'Олено, на кухні біля вікна пішла тріщина сантиметрів сорок. Пропоную армувати сіткою, це плюс тисяча двісті і плюс один день. Без цього під фарбою вона вилізе.', room: p1.r['Кухня'], stage: sid(o1, 'Плитка'), imgs: [ill.crack(23)] });
  en(o1, vitaliy, 0, 16, 20, 'Санвузол: плитка на 3 стінах з 4, Cersanit 30×60. Завтра затирка.', { room: p1.r['Санвузол'], stage: sid(o1, 'Плитка'), imgs: [ill.tiles(24), ill.tiles(25), ill.tiles(26), ill.tiles(27), ill.tiles(28), ill.tiles(29)] });
  // Інші об'єкти — сьогоднішні записи для звітів
  en(o2, vitaliy, 0, 11, 30, 'Санвузол: плитка на підлозі й 2 стінах, ніша під шампуні готова.', { stage: sid(o2, 'Плитка'), imgs: [ill.tiles(31), ill.tiles(32), ill.tiles(33)] });
  en(o3, oksana, 0, 14, 0, 'Вітальня: другий шар фарби, Caparol Indeko-W. Спальня — шліфування після шпаклювання.', { stage: sid(o3, 'Шпаклювання і фарбування'), imgs: [ill.finished(34, '#ECEBE7'), ill.plaster(35)] });
  en(o4, mykola, 0, 15, 15, 'Електрика у вітальні та коридорі. Кухня й санвузол — завтра.', { stage: sid(o4, 'Електрика'), hidden: true, layer: 'electric', imgs: [ill.cables(36)] });
  en(o5, serhiy, -1, 16, 0, 'Котельня: опалення на 2 поверхи, опресовка 6 бар, тримає.', { stage: sid(o5, 'Сантехніка й опалення'), hidden: true, layer: 'heating', imgs: [ill.pipes(37), ill.pipes(38)] });
  // Глушець 3 (паспорт)
  en(o7, mykola, -130, 15, 0, 'Кухня · стіна з мийкою: кабель на 30 см нижче стелі й вертикально до 5 розеток над стільницею на 110 см.', { room: p7.r['Кухня'], stage: sid(o7, 'Електрика'), hidden: true, layer: 'electric', imgs: [ill.wall({ opening: 'M480 70H570V230H480Z', zone: 'M30 60H440M120 60V200M200 60V200M280 60V200M360 60V200M440 60V290', cable: 'M30 60H440M120 60V200M200 60V200M280 60V200M360 60V200M440 60V290', pipe: 'M70 340V250M98 340V250', boxes: [[110, 200], [190, 200], [270, 200], [350, 200], [430, 290]], label: 'розетки на 110 см', lx: 116, ly: 250 }), ill.cables(41)] });
  en(o7, serhiy, -120, 12, 0, 'Санвузол · стіна з душем: труби ХВП і ГВП на 20 см від підлоги та вертикально до змішувача на 105 см. Полиці кріпити вище 1,2 м і не ближче 15 см від труб.', { room: p7.r['Санвузол'], stage: sid(o7, 'Сантехніка'), hidden: true, layer: 'water', imgs: [ill.wall({ opening: 'M450 60H570V350', cable: 'M30 50H360M360 50V130', zone: 'M30 50H360M360 50V130M30 320H300M180 320V190', pipe: 'M30 320H300M30 332H300M180 320V190M200 332V190', boxes: [[350, 130], [176, 172]], label: 'змішувач на 105 см', lx: 216, ly: 184 }), ill.pipes(42)] });
  en(o7, mykola, -128, 10, 0, 'Спальня · стіна за ліжком: кабель біля дверей до вимикача, по боках ліжка до розеток на 30 см. Картину над ліжком вішати по центру, між лініями кабелю.', { room: p7.r['Спальня'], stage: sid(o7, 'Електрика'), hidden: true, layer: 'electric', imgs: [ill.wall({ opening: 'M28 80H140V352', cable: 'M160 40H570M180 40V190M520 40V295M180 190V295M320 40V200', zone: 'M160 40H570M180 40V295M520 40V295M320 40V200', boxes: [[170, 190], [170, 290], [510, 290], [310, 200]], label: 'вимикач на 90 см', lx: 200, ly: 184 }), ill.cables(43)] });
  en(o7, igor, -45, 16, 0, 'Здача квартири: фото всіх кімнат після прибирання.', { stage: sid(o7, 'Прибирання і здача'), passport: true, imgs: [ill.finished(44), ill.finished(45, '#2F3237')] });
  en(o9, igor, -320, 12, 0, 'До ремонту: стан квартири на замірі.', { imgs: [ill.before(46)] });
  en(o9, igor, -241, 15, 0, 'Після ремонту: вітальня й кухня.', { passport: true, imgs: [ill.finished(47, '#ECEBE7')] });

  // Мітки на плані
  const pins = [];
  const pin = (obj, f, room, x, y, layer, title, note, entry) => pins.push({ id: id('pn'), object_id: obj.id, floor_id: f.id, room_id: room, x, y, layer, title, note, entry_id: entry?.id || null, media_id: entry?.media_ids?.[0] || null, created_at: entry?.created_at || at(-30, 12) });
  const eK = entries.find((e) => e.object_id === o1.id && e.layer === 'electric' && e.room_id === p1.r['Кухня']);
  const eB = entries.find((e) => e.object_id === o1.id && e.layer === 'water');
  const eH = entries.find((e) => e.object_id === o1.id && e.layer === 'floor_heating');
  const eS = entries.find((e) => e.object_id === o1.id && e.room_id === p1.r['Спальня'] && e.hidden_work);
  pin(o1, p1.f, p1.r['Кухня'], 30, 14, 'electric', 'Розетки над стільницею', 'Траса на 30 см нижче стелі, 6 розеток на 110 см.', eK);
  pin(o1, p1.f, p1.r['Санвузол'], 12, 47, 'water', 'Труби до змішувача', 'ХВП і ГВП на 20 см від підлоги, змішувач на 105 см.', eB);
  pin(o1, p1.f, p1.r['Санвузол'], 19, 52, 'floor_heating', 'Тепла підлога', 'Крок 15 см, терморегулятор біля дверей.', eH);
  pin(o1, p1.f, p1.r['Спальня'], 80, 30, 'electric', 'Розетки біля ліжка', 'По боках ліжка на 30 см.', eS);
  pin(o1, p1.f, p1.r['Коридор'], 46, 12, 'electric', 'Щиток', '12 автоматів, ПЗВ на санвузол і кухню.', null);
  const e7 = (room) => entries.find((e) => e.object_id === o7.id && e.room_id === p7.r[room]);
  pin(o7, p7.f, p7.r['Кухня'], 24, 12, 'electric', 'Кухня · стіна з мийкою', 'Розетки на 110 см, кабель під стелею.', e7('Кухня'));
  pin(o7, p7.f, p7.r['Санвузол'], 14, 48, 'water', 'Санвузол · стіна з душем', 'Труби до змішувача на 105 см.', e7('Санвузол'));
  pin(o7, p7.f, p7.r['Спальня'], 82, 22, 'electric', 'Спальня · стіна за ліжком', 'Вимикач на 90 см, розетки на 30 см.', e7('Спальня'));

  // Зміни
  const changes = [
    { id: id('ch'), object_id: o1.id, number: 1, title: 'Ще 3 розетки на кухні', description: 'Під посудомийку, духовку й варильну поверхню.', amount: 1800, extra_days: 0, status: 'approved', created_by_name: igor.full_name, created_at: at(-45, 11), decided_at: at(-45, 13), decided_by: olena.full_name, client_comment: '', entry_id: null },
    { id: id('ch'), object_id: o1.id, number: 2, title: 'Армування тріщини на кухні', description: 'Тріщина 40 см на кухні біля вікна. Без армування вона зʼявиться знову крізь шпаклівку й фарбу.', amount: 1200, extra_days: 1, status: 'pending', created_by_name: igor.full_name, created_at: at(0, 12, 10), decided_at: null, decided_by: '', client_comment: '', entry_id: eVoice.id },
    { id: id('ch'), object_id: o2.id, number: 1, title: 'Ніша під шампуні в душі', description: 'Ніша 30×60 з плиткою і підсвіткою.', amount: 2600, extra_days: 1, status: 'pending', created_by_name: igor.full_name, created_at: at(-2, 10), decided_at: null, decided_by: '', client_comment: '', entry_id: null },
  ];

  // Оплати
  const payments = [];
  const pay = (obj, rows) => rows.forEach((r, i) => payments.push({ id: id('p'), object_id: obj.id, position: i + 1, title: r[0], amount: r[1], due_on: r[2] == null ? null : D(r[2]), status: r[3], paid_at: r[3] === 'paid' ? D(r[2]) : null, retention: !!r[4] }));
  pay(o1, [['Аванс на старт', 120000, -54, 'paid'], ['Після електрики й сантехніки', 96000, -33, 'paid'], ['Після штукатурки і стяжки', 96000, -6, 'paid'], ['Після плитки', 64000, 7, 'planned'], ['Після шпаклювання і фарбування', 36200, 17, 'planned'], ['Утримання 10% до приймання', 45800, 26, 'planned', true]]);
  pay(o2, [['Аванс', 38000, -20, 'paid'], ['Після плитки', 38000, 5, 'planned'], ['Після здачі', 20000, 12, 'planned']]);
  pay(o3, [['Аванс', 110000, -61, 'paid'], ['Після інженерії', 90000, -42, 'paid'], ['Після плитки', 61200, -8, 'paid'], ['Після фарбування', 84400, 9, 'planned'], ['Утримання до приймання', 38400, 18, 'planned', true]]);
  pay(o4, [['Аванс', 150000, -12, 'paid'], ['Після електрики й сантехніки', 120000, 11, 'planned']]);
  pay(o5, [['Аванс', 250000, -40, 'paid'], ['Після штукатурки', 70000, -3, 'planned'], ['Після стяжки', 160000, 28, 'planned']]);
  pay(o7, [['Аванс', 120000, -140, 'paid'], ['Після інженерії', 100000, -116, 'paid'], ['Після чорнових', 100000, -88, 'paid'], ['Фінальний', 82000, -44, 'paid']]);

  // Чеки
  const receipts = [
    { id: id('rc'), object_id: o1.id, media_id: null, shop: 'Епіцентр', total: 14680, purchased_on: D(-8), items: [{ name: 'Клей для плитки Ceresit CM 17, 25 кг', qty: 8, price: 1240 }, { name: 'Затирка Ceresit CE 40, колір 07, 2 кг', qty: 4, price: 390 }, { name: 'Хрестики 2 мм', qty: 2, price: 120 }], recognized: true, paid_by: 'company', created_at: at(-8, 17) },
    { id: id('rc'), object_id: o1.id, media_id: null, shop: 'Нова Лінія', total: 3240, purchased_on: D(-2), items: [{ name: 'Ґрунтовка Ceresit CT 17, 10 л', qty: 3, price: 1080 }], recognized: false, paid_by: 'client', created_at: at(-2, 9) },
  ];

  // Матеріали (паспорт)
  const materials = [];
  const mat = (obj, rows) => rows.forEach((r) => materials.push({ id: id('mt'), object_id: obj.id, name: r[0], where_used: r[1], batch: r[2] || '', spare: r[3] || '' }));
  mat(o7, [['Плитка Cersanit Ferrata Grey 30×60', 'Санвузол', 'партія 2410', '2 уп. запасу на балконі'], ['Затирка Ceresit CE 40, колір 07', 'Шви плитки в санвузлі й кухонному фартусі'], ['Фарба Caparol Indeko-W, NCS S 0502-Y', 'Стіни кімнат', '', '2,5 л для підфарбування в коморі'], ['Змішувач Grohe Eurosmart', 'Санвузол, душ', '', 'гарантія виробника 5 років'], ['Ламінат Kronopol Ferrum Oak 33 кл.', 'Спальня, вітальня', 'партія 77-1', '1 уп. у коморі'], ['Автомати ABB S201, ПЗВ 30 мА', 'Щиток у коридорі', '', '']]);
  mat(o1, [['Плитка Cersanit Ferrata Grey 30×60', 'Санвузол', 'партія 2410'], ['Затирка Ceresit CE 40, колір 07', 'Санвузол, фартух']]);

  // Звіти минулих днів
  const reports = [
    { id: id('rp'), object_id: o1.id, date: D(-1), done: ['Коридор: стіни заґрунтовано під шпаклювання, 14 м².', 'Санвузол: плитка на 2 стінах з 4.'], next: ['Санвузол: плитка на 3-й стіні.'], needs: [], media_ids: entries.filter((e) => e.object_id === o1.id && e.created_at.startsWith(D(-1))).flatMap((e) => e.media_ids).slice(0, 4), status: 'sent', sent_at: at(-1, 18, 30), author_name: igor.full_name, counts: { photos: 9, voices: 1, messages: 2 } },
  ];

  const warranty = [
    { id: id('w'), object_id: o7.id, number: 47, reason: 'tap', description: 'Кран у ванній крапає, коли закритий.', media_id: null, status: 'new', created_at: at(0, 8, 30), scheduled_for: null },
  ];
  const reminders = [
    { id: id('rm'), object_id: o7.id, due_on: D(100), text: 'перевірити шви в душовій' },
    { id: id('rm'), object_id: o7.id, due_on: D(320), text: 'оновити силікон біля ванни' },
  ];

  // 2.0: чек-листи, акти, дефекти, матеріали, виплати, кошторис, відгук
  company.lead_token = 'demo-zamir';
  for (const s of stages) {
    s.checklist = defaultChecklist(s.name).map((c) => ({ ...c, done: s.status === 'done' }));
    if (s.status === 'doing') s.checklist.forEach((c, i) => { c.done = i < Math.floor(s.checklist.length * (s.progress || 0) / 100); });
    s.accepted_at = null; s.accepted_by = ''; s.client_note = '';
  }
  for (const s of stages.filter((x) => x.status === 'done' && [o3.id, o7.id, o9.id].includes(x.object_id))) { s.accepted_at = new Date(s.ends_on + 'T18:00:00').toISOString(); s.accepted_by = clients.find((c) => c.id === objects.find((ob) => ob.id === s.object_id).client_id).full_name; }
  for (const s of stages.filter((x) => x.object_id === o1.id && x.status === 'done').slice(0, 3)) { s.accepted_at = new Date(s.ends_on + 'T19:00:00').toISOString(); s.accepted_by = olena.full_name; }
  for (const ob of objects) { ob.estimate = []; ob.estimate_note = ''; ob.review = null; ob.lead_note = ''; ob.lead_source = ''; }
  o1.estimate = [
    ['Демонтаж плитки й старої стяжки', 64, 'м²', 180], ['Електромонтаж, точка', 86, 'точка', 450], ['Розводка сантехніки, точка', 14, 'точка', 1400],
    ['Штукатурка стін по маяках', 196, 'м²', 320], ['Стяжка підлоги до 6 см', 64, 'м²', 380], ['Укладання плитки 30×60', 38, 'м²', 950],
    ['Шпаклювання під фарбування', 196, 'м²', 260], ['Фарбування у два шари', 196, 'м²', 120], ['Ламінат і плінтус', 46, 'м²', 280], ['Монтаж дверей', 5, 'шт', 1600],
    ['Чорнові матеріали (суміші, ґрунт, профіль)', 1, 'компл.', 161880], ['Вивезення сміття', 4, 'посл.', 1500],
  ].map(([name, qty, unit, price]) => ({ name, qty, unit, price }));
  o1.estimate_note = 'Ціни дійсні 14 днів. Чистові матеріали (плитка, ламінат, двері, сантехніка) купує замовник або за окремим рахунком.';
  o7.review = { rating: 5, text: 'Усе вчасно, кожного дня бачила фото. Через місяць після здачі приїхали й підтягнули змішувач без питань.', public_ok: true, name: 'Марія', at: new Date(D(-40) + 'T12:00:00').toISOString() };
  o8.lead_note = 'Будинок 120 м², хочемо зрозуміти вартість ремонту під ключ. Зручно в будні після 17:00.'; o8.lead_source = 'form';
  const defects = [
    { id: id('de'), object_id: o1.id, title: 'Скол на плитці біля дверей санвузла', room_id: rooms.find((r) => r.object_id === o1.id && r.name === 'Санвузол')?.id || null, stage_id: sid(o1, 'Плитка'), media_id: null, assignee_id: vitaliy.id, due_on: D(2), status: 'open', fixed_at: null, fixed_media_id: null, source: 'crew', created_by_name: igor.full_name, created_at: at(-1, 17) },
    { id: id('de'), object_id: o1.id, title: 'Нерівний кут у коридорі під шпаклювання', room_id: null, stage_id: null, media_id: null, assignee_id: oksana.id, due_on: D(-1), status: 'open', fixed_at: null, fixed_media_id: null, source: 'client', created_by_name: olena.full_name, created_at: at(-3, 20) },
    { id: id('de'), object_id: o3.id, title: 'Підтягнути розетку на кухні', room_id: null, stage_id: null, media_id: null, assignee_id: mykola.id, due_on: D(-6), status: 'fixed', fixed_at: at(-5, 15), fixed_media_id: null, source: 'crew', created_by_name: igor.full_name, created_at: at(-8, 10) },
  ];
  const material_requests = [
    { id: id('mr'), object_id: o1.id, author_id: vitaliy.id, author_name: vitaliy.full_name, items: [{ name: 'Клей для плитки Ceresit CM 17', qty: 6, unit: 'мішок' }, { name: 'Хрестики 2 мм', qty: 2, unit: 'уп.' }], needed_by: D(1), status: 'new', comment: '', decided_at: null, created_at: at(0, 9, 40) },
    { id: id('mr'), object_id: o5.id, author_id: oksana.id, author_name: oksana.full_name, items: [{ name: 'Штукатурка гіпсова Knauf MP 75', qty: 20, unit: 'мішок' }], needed_by: D(-1), status: 'approved', comment: 'Замовив у Епіцентрі', decided_at: at(-2, 12), created_at: at(-2, 9) },
  ];
  const stock_items = [
    { id: id('sk'), object_id: o1.id, name: 'Клей для плитки Ceresit CM 17', unit: 'мішок', delivered: 16, used: 13, note: '', updated_at: at(0, 9) },
    { id: id('sk'), object_id: o1.id, name: 'Плитка Cersanit Ferrata Grey 30×60', unit: 'м²', delivered: 42, used: 31, note: 'запас 10% на підрізку', updated_at: at(-1, 18) },
    { id: id('sk'), object_id: o1.id, name: 'Шпаклівка Knauf Rotband Finish', unit: 'мішок', delivered: 12, used: 2, note: '', updated_at: at(-1, 18) },
    { id: id('sk'), object_id: o1.id, name: 'Ґрунтовка Ceresit CT 17', unit: 'л', delivered: 30, used: 28, note: '', updated_at: at(-2, 17) },
  ];
  const payouts = [];
  const po = (obj, stageName, who, amount, status, daysAgo) => payouts.push({ id: id('po'), object_id: obj.id, stage_id: sid(obj, stageName), member_id: who.id, amount, status, paid_on: status === 'paid' ? D(-daysAgo) : null, note: '', created_at: at(-daysAgo, 18) });
  po(o1, 'Електрика', mykola, 32000, 'paid', 39); po(o1, 'Сантехніка', serhiy, 21000, 'paid', 32); po(o1, 'Штукатурка стін', oksana, 46000, 'paid', 18);
  po(o1, 'Стяжка підлоги', vitaliy, 22000, 'planned', 6); po(o1, 'Плитка', vitaliy, 36000, 'planned', 1);
  po(o2, 'Сантехніка', serhiy, 12000, 'paid', 11);

  return { version: 2, company, members, clients, objects, stages, entries, media, changes, payments, receipts, floors, rooms, pins, materials, reports, warranty, reminders, defects, material_requests, stock_items, payouts, dispatches: [], counters: { warranty: 47 } };
}
