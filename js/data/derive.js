// Обчислення для списків: прогрес, етап, гроші, що потребує рішення
import { objectProgress, currentStage, budget, paidSum, nextPayment, overdue, stageBlocked, doneCount } from './domain.js';
import { isoDay, addDays, dayDiff, uah, dateLong, plural, nWord } from '../lib/format.js';

export function enrich(ov) {
  const clients = Object.fromEntries(ov.clients.map((c) => [c.id, c]));
  const members = Object.fromEntries(ov.members.map((m) => [m.id, m]));
  return ov.objects.map((o) => {
    const stages = ov.stages.filter((s) => s.object_id === o.id).sort((a, b) => a.position - b.position);
    const changes = ov.changes.filter((c) => c.object_id === o.id);
    const payments = ov.payments.filter((p) => p.object_id === o.id);
    const b = budget(o, changes);
    const paid = paidSum(payments);
    const cur = currentStage(stages);
    return {
      ...o, client: clients[o.client_id] || null, foreman: members[o.foreman_id] || null,
      workers: (o.worker_ids || []).map((id) => members[id]).filter(Boolean),
      stages, changes, payments, progress: objectProgress(stages), stage: cur,
      stageLabel: cur ? `${cur.name}${cur.status === 'doing' && cur.progress ? ` · ${cur.progress}%` : ''}` : (stages.length ? 'усі етапи закрито' : ''),
      doneStages: doneCount(stages), total: b.total, paid, next: nextPayment(payments),
      warranty: ov.warranty.filter((w) => w.object_id === o.id),
      todayEntries: ov.entriesToday.filter((e) => e.object_id === o.id),
      reportToday: ov.reportsToday.find((r) => r.object_id === o.id) || null,
    };
  });
}

export const addr = (o) => [o.title, o.apartment].filter(Boolean).join(', ');

// Список «Потребує рішення» на головній
export function decisions(ov, objs) {
  const today = isoDay();
  const out = [];
  for (const w of ov.warranty.filter((x) => x.status === 'new')) {
    const o = objs.find((x) => x.id === w.object_id);
    if (o) out.push({ id: 'w' + w.id, kind: 'warranty', dot: '#FF7A59', place: addr(o), what: `Гарантійна заявка №${w.number}: ${w.description || 'клієнт просить майстра'}`, btn: 'Призначити', object: o, ref: w });
  }
  for (const o of objs) {
    for (const p of o.payments.filter((x) => overdue(x, today))) {
      out.push({ id: 'p' + p.id, kind: 'payment', dot: '#FF7A59', place: addr(o), what: `${p.title}: ${uah(p.amount)}, строк був ${dateLong(p.due_on)}`, btn: 'Нагадати', object: o, ref: p });
    }
    for (const c of o.changes.filter((x) => x.status === 'pending')) {
      const days = dayDiff(new Date(), c.created_at);
      out.push({ id: 'c' + c.id, kind: 'change', dot: '#FFC83D', place: addr(o), what: `${c.title}: +${uah(c.amount)} — клієнт ще не погодив${days > 0 ? ` (${nWord(days, ['день', 'дні', 'днів'])})` : ''}`, btn: 'Нагадати', object: o, ref: c });
    }
    const st = o.stages.find((s) => s.status === 'doing' && s.hidden_work);
    if (st) {
      const bl = stageBlocked(st, ov.hiddenEntries.filter((e) => e.object_id === o.id));
      if (bl && (st.progress || 0) >= 70) out.push({ id: 's' + st.id, kind: 'stage', dot: '#9A9A9A', place: addr(o), what: `«${st.name}» не закрити: є ${bl.have} з ${bl.need} фото прихованих робіт`, btn: 'Відкрити', object: o, ref: st });
    }
  }
  const order = { warranty: 0, payment: 1, change: 2, stage: 3, report: 4 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

export function monthSummary(objs) {
  const inWork = objs.filter((o) => o.status === 'in_progress');
  const now = new Date();
  const soon = inWork.filter((o) => o.due_date && dayDiff(o.due_date, now) <= 31 && dayDiff(o.due_date, now) >= 0);
  const waiting = objs.filter((o) => o.status === 'estimate' && o.start_date >= isoDay()).sort((a, b) => a.start_date.localeCompare(b.start_date));
  return { inWork, soon, waiting };
}

export function expected(objs, days = 13) {
  const until = isoDay(addDays(new Date(), days));
  const list = objs.flatMap((o) => o.payments.filter((p) => p.status !== 'paid' && p.due_on && p.due_on <= until));
  return { sum: list.reduce((a, p) => a + Number(p.amount), 0), count: list.length, until };
}

export const photosWord = (n) => `${n} ${plural(n, ['фото', 'фото', 'фото'])}`;
