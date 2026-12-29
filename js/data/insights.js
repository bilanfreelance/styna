// Помічник Styna: правила над даними застосунку, без AI.
// Рахує ризики обʼєктів, прогноз здачі, гроші на тижні вперед, завантаження майстрів,
// план на сьогодні й завтра, і складає тексти звітів для власника й клієнта.
import { isoDay, addDays, dayDiff, dateLong, dateShort, uah, nWord, firstName } from '../lib/format.js';
import { stageBlocked, overdue, warrantyLeft, checklistLeft } from './domain.js';
import { addr } from './derive.js';

const SEV = { high: 3, mid: 2, low: 1 };
export const LEVEL = {
  high: { label: 'Високий ризик', color: '#FF7A59' },
  mid: { label: 'Є питання', color: '#FFC83D' },
  ok: { label: 'Усе за планом', color: '#8E9196' },
};
const WET = /стяжк|штукатур|гідроізол|шпаклюв|фарбув|вирівнюв|плитк/i;

// Прогноз здачі за темпом: скільки зроблено за час, що минув
export function forecast(o, today = new Date()) {
  if (o.status !== 'in_progress' || !o.start_date || !o.due_date) return null;
  const pct = o.progress;
  const elapsed = dayDiff(today, o.start_date);
  const planned = Math.max(1, dayDiff(o.due_date, o.start_date));
  if (elapsed < 7 || pct < 8) return { enough: false, planned, elapsed };
  const totalNeeded = Math.round((elapsed / pct) * 100);
  const finish = addDays(o.start_date, totalNeeded);
  const delay = dayDiff(finish, o.due_date);
  const expectedPct = Math.min(100, Math.round((elapsed / planned) * 100));
  return { enough: true, finish: isoDay(finish), delay, expectedPct, planned, elapsed, pct };
}

// Повнота даних: чого бракує, щоб застосунок працював на повну
export function completeness(o, money) {
  const checks = [
    ['мітка на мапі', !!(o.lat && o.lng)],
    ['клієнт', !!o.client],
    ['дата здачі', !!o.due_date],
    ['етапи з датами', o.stages.length > 0 && o.stages.every((s) => s.starts_on && s.ends_on)],
    ['майстри', (o.worker_ids || []).length > 0],
    ['Telegram-чат', !!o.telegram_chat_title],
  ];
  if (money) checks.push(['кошторис', Number(o.budget_total) > 0], ['графік оплат', o.payments.length > 0]);
  const missing = checks.filter(([, okk]) => !okk).map(([k]) => k);
  return { pct: Math.round(((checks.length - missing.length) / checks.length) * 100), missing };
}

export function analyze(ov, objs, { money = true, today = new Date() } = {}) {
  const t = isoDay(today);
  const tomorrow = isoDay(addDays(today, 1));
  const entries = ov.entriesRecent || [];
  const receipts = ov.receipts || [];
  const per = new Map();
  const items = [];
  const push = (o, sev, code, text, action) => {
    const r = { id: `${code}:${o.id}:${items.length}`, object: o, sev, code, text, action };
    items.push(r); per.get(o.id).reasons.push(r);
  };

  for (const o of objs) {
    const oe = entries.filter((e) => e.object_id === o.id);
    const last = oe.reduce((m, e) => (e.created_at > m ? e.created_at : m), '');
    const spent = receipts.filter((r) => r.object_id === o.id && r.paid_by !== 'client').reduce((a, r) => a + Number(r.total || 0), 0);
    const labour = (ov.payouts || []).filter((p) => p.object_id === o.id).reduce((a, p) => a + Number(p.amount || 0), 0);
    const labourDue = (ov.payouts || []).filter((p) => p.object_id === o.id && p.status !== 'paid').reduce((a, p) => a + Number(p.amount || 0), 0);
    const defects = (ov.defects || []).filter((d) => d.object_id === o.id && d.status === 'open');
    const fc = forecast(o, today);
    per.set(o.id, { reasons: [], lastEntryAt: last || null, spent, labour, labourDue, margin: o.total ? o.total - spent - labour : null, forecast: fc, completeness: completeness(o, money), defects: defects.length });
    for (const d of defects) if (d.due_on && d.due_on < t) push(o, dayDiff(today, d.due_on) > 3 ? 'high' : 'mid', 'defect', `Дефект «${d.title}» мали виправити до ${dateLong(d.due_on)}`, { label: 'Дефекти', to: `/o/${o.id}?t=defects` });
    if (defects.some((d) => d.source === 'client' && !d.assignee_id)) push(o, 'mid', 'defect-client', 'Клієнт повідомив про недолік, відповідального не призначено', { label: 'Дефекти', to: `/o/${o.id}?t=defects` });
    for (const r of (ov.material_requests || []).filter((x) => x.object_id === o.id && x.status === 'new')) push(o, r.needed_by && r.needed_by <= tomorrow ? 'high' : 'mid', 'matreq', `${r.author_name.split(' ')[0]} чекає матеріали${r.needed_by ? ` до ${dateLong(r.needed_by)}` : ''}: ${r.items.map((i) => i.name).slice(0, 2).join(', ')}${r.items.length > 2 ? ' та ін.' : ''}`, { label: 'Матеріали', to: `/o/${o.id}?t=materials` });

    if (o.status === 'in_progress') {
      const sinceStart = o.start_date && o.start_date <= t ? dayDiff(today, o.start_date) : 0;
      const quiet = last ? dayDiff(today, last) : sinceStart;
      if (quiet >= 4) push(o, quiet >= 7 ? 'high' : 'mid', 'quiet', last ? `Тиша ${nWord(quiet, ['день', 'дні', 'днів'])}: з обʼєкта немає фото й записів` : sinceStart > 45 ? 'Понад 45 днів з обʼєкта немає фото й записів' : `Роботи йдуть ${nWord(quiet, ['день', 'дні', 'днів'])}, а з обʼєкта ще немає жодного фото чи запису`, { label: 'Відкрити', to: `/o/${o.id}` });
      for (const s of o.stages) {
        if (s.status !== 'done' && s.ends_on && s.ends_on < t) push(o, dayDiff(today, s.ends_on) > 5 ? 'high' : 'mid', 'stage-late', `«${s.name}» мав закінчитись ${dateLong(s.ends_on)}, зараз ${s.status === 'doing' ? `${s.progress || 0}%` : 'не почато'}`, { label: 'Етапи', to: `/o/${o.id}?t=stages` });
        const bl = stageBlocked(s, (ov.hiddenEntries || []).filter((e) => e.object_id === o.id));
        if (bl && s.status === 'doing' && (s.progress || 0) >= 50) push(o, 'mid', 'photos', `«${s.name}»: є ${bl.have} з ${bl.need} фото прихованих робіт, а етап уже на ${s.progress}%`, { label: 'Етапи', to: `/o/${o.id}?t=stages` });
      }
      const notAccepted = o.stages.filter((s) => s.status === 'done' && !s.accepted_at && s.ends_on && dayDiff(today, s.ends_on) >= 3 && !defects.some((d) => d.stage_id === s.id));
      if (notAccepted.length && o.client) push(o, 'low', 'accept', notAccepted.length === 1 ? `Клієнт ще не прийняв етап «${notAccepted[0].name}»` : `Клієнт ще не прийняв ${nWord(notAccepted.length, ['етап', 'етапи', 'етапів'])}: ${notAccepted.slice(-2).map((s) => `«${s.name}»`).join(', ')}${notAccepted.length > 2 ? ' та інші' : ''}`, { label: 'Нагадати', kind: 'remind-accept', ref: notAccepted[notAccepted.length - 1], count: notAccepted.length });
      if (fc?.enough && fc.delay > 3) push(o, fc.delay > 10 ? 'high' : 'mid', 'forecast', `За нинішнім темпом здача ${dateLong(fc.finish)}, на ${nWord(fc.delay, ['день', 'дні', 'днів'])} пізніше плану`, { label: 'Етапи', to: `/o/${o.id}?t=stages` });
      const rep = (ov.reportsRecent || []).filter((r) => r.object_id === o.id && r.status === 'sent').map((r) => r.date).sort().pop();
      const repAge = rep ? dayDiff(today, rep) : null;
      if (oe.length && (repAge === null || repAge >= 3)) push(o, 'low', 'report', repAge === null ? 'Клієнт ще не отримував звітів за два тижні' : `Клієнт не отримував звіт ${nWord(repAge, ['день', 'дні', 'днів'])}`, { label: 'Звіт', to: `/o/${o.id}/report` });
      if (money && o.total > 0 && (spent + labour) / o.total > 0.85 && o.progress < 90) push(o, 'high', 'margin', `Витрати вже ${uah(spent + labour)} з ${uah(o.total)} кошторису при ${o.progress}% робіт: прибуток під загрозою`, { label: 'Гроші', to: `/o/${o.id}?t=money` });
      else if (money && o.total > 0 && spent > 0 && spent / o.total > 0.6 && o.progress < 50) push(o, 'mid', 'spend', `Матеріали вже ${uah(spent)} (${Math.round((spent / o.total) * 100)}% кошторису), а роботи виконано ${o.progress}%`, { label: 'Оплати', to: `/o/${o.id}?t=money` });
    }
    if (o.status === 'lead' && o.lead_source === 'form' && dayDiff(today, o.created_at) <= 14) push(o, dayDiff(today, o.created_at) >= 1 ? 'high' : 'mid', 'lead', `Нова заявка на замір з сайту${o.client ? ` від ${o.client.full_name}` : ''}: зателефонуйте й домовтеся про час`, { label: 'Відкрити', to: `/o/${o.id}` });
    if ((o.status === 'lead' || o.status === 'estimate') && o.start_date && o.start_date < t) push(o, 'mid', 'start', `Старт був ${dateLong(o.start_date)}, а обʼєкт досі «${o.status === 'lead' ? 'Замір' : 'Кошторис'}»`, { label: 'Змінити', to: `/o/${o.id}/edit` });
    if (money) {
      for (const p of o.payments) if (overdue(p, t)) push(o, dayDiff(today, p.due_on) > 7 ? 'high' : 'mid', 'pay', `«${p.title}»: ${uah(p.amount)}, строк був ${dateLong(p.due_on)}`, { label: 'Нагадати', kind: 'remind-pay', ref: p });
      for (const c of o.changes) if (c.status === 'pending' && dayDiff(today, c.created_at) >= 2) push(o, 'mid', 'change', `Клієнт ${nWord(dayDiff(today, c.created_at), ['день', 'дні', 'днів'])} не відповідає на зміну «${c.title}»`, { label: 'Нагадати', kind: 'remind-change', ref: c });
    }
    for (const w of o.warranty) if (w.status === 'new' && dayDiff(today, w.created_at) >= 1) push(o, 'high', 'warranty', `Гарантійна заявка №${w.number} без майстра вже ${nWord(dayDiff(today, w.created_at), ['день', 'дні', 'днів'])}`, { label: 'Гарантія', to: '/warranty' });
  }

  // Рівень обʼєкта: високий, якщо є хоч одна гостра проблема або кілька середніх; дрібниці на рівень не впливають
  for (const [, p] of per) {
    p.reasons.sort((a, b) => SEV[b.sev] - SEV[a.sev]);
    const mids = p.reasons.filter((r) => r.sev === 'mid').length;
    p.score = p.reasons.reduce((a, r) => a + SEV[r.sev], 0);
    p.level = p.reasons.some((r) => r.sev === 'high') || mids >= 3 ? 'high' : mids ? 'mid' : 'ok';
  }
  items.sort((a, b) => SEV[b.sev] - SEV[a.sev]);

  return { per, items, cash: money ? cashflow(objs, today) : null, crew: crewLoad(ov, objs, today), plan: dayPlan(ov, objs, t, tomorrow), service: serviceList(ov, objs, today), calendar: calendar(objs, today) };
}

// Гроші: що має надійти по тижнях на місяць уперед
export function cashflow(objs, today = new Date()) {
  const t = isoDay(today);
  const weeks = [0, 1, 2, 3].map((i) => ({ from: isoDay(addDays(today, i * 7)), to: isoDay(addDays(today, i * 7 + 6)), sum: 0, items: [] }));
  const late = { sum: 0, items: [] }, nodate = { sum: 0, items: [] };
  for (const o of objs) for (const p of o.payments) {
    if (p.status === 'paid') continue;
    const row = { o, p };
    if (!p.due_on) { nodate.sum += Number(p.amount); nodate.items.push(row); continue; }
    if (p.due_on < t) { late.sum += Number(p.amount); late.items.push(row); continue; }
    const w = weeks.find((x) => p.due_on >= x.from && p.due_on <= x.to);
    if (w) { w.sum += Number(p.amount); w.items.push(row); }
  }
  const month = weeks.reduce((a, w) => a + w.sum, 0);
  return { weeks, late, nodate, month };
}

// Який етап чий: за спеціальністю майстра. Якщо спеціальність не впізнали, майстер на всіх етапах свого обʼєкта.
const TRADES = [
  [/електр/i, /електр/i], [/сантех/i, /сантех|опален|гідроізол/i], [/плит/i, /плитк|фартух|гідроізол/i],
  [/маляр|шпакл|фарб/i, /шпаклюв|фарбув|штукатур|вирівнюв/i], [/штукатур/i, /штукатур|вирівнюв|стяжк/i],
  [/столяр|підлог|паркет/i, /підлог|двер/i],
];
export function stageFitsWorker(stage, member) {
  const t = TRADES.find(([re]) => re.test(member.trade || ''));
  return t ? t[1].test(stage.name) : true;
}

// Завантаження майстрів: обʼєкти в роботі й етапи на два тижні
export function crewLoad(ov, objs, today = new Date()) {
  const t = isoDay(today), till = isoDay(addDays(today, 14));
  const work = objs.filter((o) => o.status === 'in_progress');
  return ov.members.filter((m) => m.role === 'worker').map((m) => {
    const mine = work.filter((o) => o.worker_ids?.includes(m.id));
    const upcoming = mine.flatMap((o) => o.stages.filter((s) => s.status !== 'done' && s.starts_on && s.starts_on <= till && (!s.ends_on || s.ends_on >= t) && stageFitsWorker(s, m)).map((s) => ({ o, s })));
    const busyNow = upcoming.filter(({ s }) => s.starts_on <= t).length;
    const freeFrom = upcoming.length ? upcoming.map(({ s }) => s.ends_on).sort().pop() : null;
    const sent = (ov.dispatches || []).filter((d) => d.member_id === m.id && d.for_date >= t).length;
    const level = busyNow >= 2 ? 'high' : upcoming.length === 0 ? 'free' : 'ok';
    return { m, objects: mine, upcoming, sent, level, busyNow, freeFrom };
  }).sort((a, b) => b.objects.length - a.objects.length);
}

// План на сьогодні й завтра: етапи, оплати, заміри, гарантійні візити
export function dayPlan(ov, objs, t, tomorrow) {
  const out = [];
  for (const o of objs) {
    for (const s of o.stages) {
      if (s.status !== 'done' && s.starts_on === t) out.push({ day: t, o, text: `Починається «${s.name}»` });
      if (s.status !== 'done' && s.starts_on === tomorrow) out.push({ day: tomorrow, o, text: `Завтра починається «${s.name}»` });
      if (s.status !== 'done' && s.ends_on === t) out.push({ day: t, o, text: `Сьогодні має закінчитись «${s.name}»` });
    }
    for (const p of o.payments) if (p.status !== 'paid' && (p.due_on === t || p.due_on === tomorrow)) out.push({ day: p.due_on, o, text: `Оплата «${p.title}»: ${uah(p.amount)}` });
    if (o.status === 'lead' && (o.start_date === t || o.start_date === tomorrow)) out.push({ day: o.start_date, o, text: 'Замір' });
    if (o.status === 'estimate' && (o.start_date === t || o.start_date === tomorrow)) out.push({ day: o.start_date, o, text: 'Старт робіт' });
    if (o.status === 'in_progress' && (o.due_date === t || o.due_date === tomorrow)) out.push({ day: o.due_date, o, text: 'Здача обʼєкта' });
    for (const w of o.warranty) if (w.status === 'scheduled' && (w.scheduled_for === t || w.scheduled_for === tomorrow)) out.push({ day: w.scheduled_for, o, text: `Гарантійний візит, заявка №${w.number}` });
    for (const d of (ov.defects || []).filter((x) => x.object_id === o.id && x.status === 'open' && (x.due_on === t || x.due_on === tomorrow))) out.push({ day: d.due_on, o, text: `Виправити: ${d.title}` });
    for (const r of (ov.material_requests || []).filter((x) => x.object_id === o.id && ['new', 'approved'].includes(x.status) && (x.needed_by === t || x.needed_by === tomorrow))) out.push({ day: r.needed_by, o, text: `Привезти матеріали: ${r.items.map((i) => i.name).slice(0, 2).join(', ')}` });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

// Після здачі: сервісні нагадування і кінець гарантії
export function serviceList(ov, objs, today = new Date()) {
  const t = isoDay(today), till = isoDay(addDays(today, 60));
  const out = [];
  for (const r of ov.reminders || []) {
    const o = objs.find((x) => x.id === r.object_id); if (!o) continue;
    if (r.due_on >= isoDay(addDays(today, -7)) && r.due_on <= till) out.push({ o, due: r.due_on, text: r.text, kind: 'service' });
  }
  for (const o of objs) {
    const wl = warrantyLeft(o, today);
    if (wl && wl.daysLeft >= 0 && wl.daysLeft <= 60) out.push({ o, due: isoDay(wl.end), text: 'закінчується гарантія', kind: 'warranty-end' });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

// Календар етапів на 6 тижнів
export function calendar(objs, today = new Date()) {
  const from = isoDay(addDays(today, -7)), to = isoDay(addDays(today, 35));
  return objs.filter((o) => o.status === 'in_progress' || o.status === 'estimate').map((o) => ({
    o, bars: o.stages.filter((s) => s.starts_on && s.ends_on && s.ends_on >= from && s.starts_on <= to),
  })).filter((r) => r.bars.length);
}

// Ранковий звіт власнику: що сьогодні, що горить, гроші
export function dailyDigest(ov, objs, a, { company = '', today = new Date(), money = true } = {}) {
  const t = isoDay(today);
  const L = [`${company ? `«${company}», ` : ''}ранок ${dateLong(today)}`, ''];
  const work = objs.filter((o) => o.status === 'in_progress');
  L.push(`У роботі ${nWord(work.length, ['обʼєкт', 'обʼєкти', 'обʼєктів'])}.`);
  const todayPlan = a.plan.filter((p) => p.day === t);
  if (todayPlan.length) { L.push('', 'Сьогодні:'); todayPlan.forEach((p) => L.push(`• ${addr(p.o)}: ${p.text}`)); }
  const where = a.crew.filter((c) => c.upcoming.some(({ s }) => s.starts_on <= t && s.ends_on >= t));
  if (where.length) { L.push('', 'Хто де:'); where.forEach((c) => { const x = c.upcoming.filter(({ s }) => s.starts_on <= t && s.ends_on >= t); L.push(`• ${firstName(c.m.full_name)}: ${x.map(({ o, s }) => `${o.title}, ${s.name.toLowerCase()}`).join('; ')}`); }); }
  const hot = a.items.filter((r) => r.sev === 'high');
  L.push('', hot.length ? `Горить (${hot.length}):` : 'Нічого не горить.');
  hot.slice(0, 6).forEach((r) => L.push(`• ${addr(r.object)}: ${r.text}`));
  if (money && a.cash) {
    const todayIn = a.cash.weeks[0].items.filter(({ p }) => p.due_on === t);
    L.push('', `Гроші: сьогодні мають сплатити ${uah(todayIn.reduce((s, { p }) => s + Number(p.amount), 0))}, за тиждень ${uah(a.cash.weeks[0].sum)}${a.cash.late.sum ? `, прострочено ${uah(a.cash.late.sum)}` : ''}.`);
  }
  return L.join('\n');
}

// Тиждень для власника: текст, який можна переслати собі чи партнеру
export function weeklyDigest(ov, objs, a, { company = '', today = new Date(), money = true } = {}) {
  const since = isoDay(addDays(today, -7));
  const e = (ov.entriesRecent || []).filter((x) => isoDay(x.created_at) >= since);
  const photos = e.reduce((s, x) => s + (x.photos || 0), 0);
  const active = new Set(e.map((x) => x.object_id)).size;
  const doneStages = objs.flatMap((o) => o.stages.filter((s) => s.status === 'done' && s.ends_on >= since && s.ends_on <= isoDay(today)).map((s) => `${addr(o)}: ${s.name.toLowerCase()}`));
  const paidIn = money ? objs.flatMap((o) => o.payments.filter((p) => p.status === 'paid' && p.paid_at && p.paid_at >= since)).reduce((s, p) => s + Number(p.amount), 0) : 0;
  const approved = money ? objs.flatMap((o) => o.changes.filter((c) => c.status === 'approved' && c.decided_at && isoDay(c.decided_at) >= since)) : [];
  const newW = objs.flatMap((o) => o.warranty.filter((w) => isoDay(w.created_at) >= since));
  const risky = objs.filter((o) => a.per.get(o.id)?.level === 'high');
  const L = [];
  L.push(`${company ? `«${company}»: ` : ''}тиждень до ${dateLong(today)}`);
  L.push('');
  L.push(`Робота: ${nWord(photos, ['фото', 'фото', 'фото'])} з ${nWord(active, ['обʼєкта', 'обʼєктів', 'обʼєктів'])}${doneStages.length ? `, закрито ${nWord(doneStages.length, ['етап', 'етапи', 'етапів'])}` : ''}.`);
  doneStages.slice(0, 6).forEach((s) => L.push(`• ${s}`));
  if (money) {
    L.push(`Гроші: надійшло ${uah(paidIn)}${approved.length ? `, погоджено змін на ${uah(approved.reduce((s, c) => s + Number(c.amount), 0))}` : ''}.`);
    if (a.cash) L.push(`Очікуємо за 7 днів: ${uah(a.cash.weeks[0].sum)}${a.cash.late.sum ? `, прострочено ${uah(a.cash.late.sum)}` : ''}.`);
  }
  if (newW.length) L.push(`Гарантія: ${nWord(newW.length, ['нова заявка', 'нові заявки', 'нових заявок'])}.`);
  L.push('');
  L.push(risky.length ? `Потребують уваги (${risky.length}):` : 'Обʼєктів з високим ризиком немає.');
  risky.slice(0, 5).forEach((o) => L.push(`• ${addr(o)}: ${a.per.get(o.id).reasons[0]?.text || ''}`));
  const soon = objs.filter((o) => o.status === 'in_progress' && o.due_date && o.due_date <= isoDay(addDays(today, 14)));
  if (soon.length) { L.push(''); L.push('Здача за 2 тижні:'); soon.forEach((o) => L.push(`• ${addr(o)}: ${dateLong(o.due_date)}, готово ${o.progress}%`)); }
  return L.join('\n');
}

// Тижневий лист клієнту по обʼєкту
export function clientWeekly(o, entries, { today = new Date() } = {}) {
  const since = isoDay(addDays(today, -7));
  const done = entries.filter((e) => e.object_id === o.id && isoDay(e.created_at) >= since && e.text).map((e) => e.text.replace(/\s+/g, ' ').trim()).slice(0, 6);
  const cur = o.stage, nextStage = o.stages.find((s) => s.status === 'todo' && s !== cur);
  const name = o.client ? firstName(o.client.full_name) : '';
  const L = [`${name ? `${name}, добрий день` : 'Добрий день'}! Підсумок тижня по ремонту ${addr(o)}.`, ''];
  L.push(`Готово ${o.progress}%. ${cur ? `Зараз: ${cur.name.toLowerCase()}${cur.status === 'doing' && cur.progress ? `, ${cur.progress}%` : ''}.` : ''}`);
  if (done.length) { L.push('Що зроблено:'); done.forEach((d) => L.push(`• ${d}`)); }
  if (nextStage) L.push(`Далі: ${nextStage.name.toLowerCase()}${nextStage.starts_on ? ` з ${dateLong(nextStage.starts_on)}` : ''}.`);
  if (o.next) L.push(`Наступна оплата: ${uah(o.next.amount)}${o.next.due_on ? ` до ${dateLong(o.next.due_on)}` : ''}.`);
  const pend = o.changes.filter((c) => c.status === 'pending');
  if (pend.length) L.push(`Чекаємо вашого рішення: ${pend.map((c) => `«${c.title}»`).join(', ')}.`);
  if (o.due_date) L.push(`Здача за планом: ${dateLong(o.due_date)}.`);
  L.push('', 'Фото й деталі на сторінці ремонту:');
  return L.join('\n');
}

// Готові повідомлення клієнту
export function templates(o, fc) {
  const name = o.client ? firstName(o.client.full_name) : '';
  const hi = name ? `${name}, добрий день!` : 'Добрий день!';
  const list = [];
  if (o.next) list.push({ id: 'pay', title: 'Нагадати про оплату', text: `${hi} Нагадую про оплату «${o.next.title}»: ${uah(o.next.amount)}${o.next.due_on ? ` до ${dateLong(o.next.due_on)}` : ''}. Хід робіт і графік оплат:` });
  if (fc?.enough && fc.delay > 0) list.push({ id: 'delay', title: 'Попередити про зсув строку', text: `${hi} Чесно попереджаю: за нинішнім темпом здача зсувається приблизно на ${nWord(fc.delay, ['день', 'дні', 'днів'])}, орієнтовно ${dateLong(fc.finish)}. Причину й план поясню телефоном. Хід робіт:` });
  list.push({ id: 'visit', title: 'Запросити подивитися обʼєкт', text: `${hi} Запрошуємо подивитися, як іде ремонт${o.stage ? `: зараз ${o.stage.name.toLowerCase()}` : ''}. Коли вам зручно цього тижня?` });
  if (o.status === 'in_progress' && o.progress >= 85) list.push({ id: 'accept', title: 'Запросити на приймання', text: `${hi} Ремонт майже завершено. Пропонуємо зустрітися на обʼєкті й прийняти роботи. Які дні вам підходять?` });
  if (o.status === 'warranty' || o.status === 'handed_over') list.push({ id: 'review', title: 'Подякувати й попросити відгук', text: `${hi} Дякуємо, що довірили нам ремонт! Будемо вдячні за короткий відгук. Паспорт ремонту з фото прихованих робіт і гарантією завжди тут:` });
  return list;
}

// Погода: попередження для «мокрих» етапів (стяжка, штукатурка, шпаклювання) при морозі
let weatherCache = null;
export async function weatherWarnings(objs) {
  const work = objs.filter((o) => o.status === 'in_progress' && o.lat && o.lng && o.stage && WET.test(o.stage.name));
  if (!work.length) return [];
  const lat = work.reduce((a, o) => a + o.lat, 0) / work.length, lng = work.reduce((a, o) => a + o.lng, 0) / work.length;
  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  try {
    if (!weatherCache || weatherCache.key !== key || Date.now() - weatherCache.at > 3 * 3600000) {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&daily=temperature_2m_min,precipitation_sum&forecast_days=3&timezone=auto`);
      const j = await r.json();
      weatherCache = { key, at: Date.now(), days: j.daily.time.map((d, i) => ({ day: d, min: j.daily.temperature_2m_min[i], rain: j.daily.precipitation_sum[i] })) };
    }
  } catch { return []; }
  const cold = weatherCache.days.filter((d) => d.min < 5);
  if (!cold.length) return [];
  return work.map((o) => ({ o, text: `${o.kind === 'Будинок' ? 'У будинку' : 'На обʼєкті'} «${o.stage.name.toLowerCase()}», а ${dateShort(cold[0].day)} до ${Math.round(cold[0].min)}°C. Для розчинів потрібно не нижче +5°C: перевірте опалення.` }));
}
