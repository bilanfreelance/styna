// Помічник: аналіз даних застосунку без AI. Ризики, гроші, бригада, звіти, сервіс.
import { html, useState, useMemo, useEffect } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, toast } from '../data/api.js';
import { enrich, addr } from '../data/derive.js';
import { analyze, weeklyDigest, dailyDigest, clientWeekly, weatherWarnings, LEVEL } from '../data/insights.js';
import { uah, money, dateLong, dateShort, nWord, isoDay, addDays, dayDiff, firstName } from '../lib/format.js';
import { Top, Chips, Bar, Loading, ErrorBox, Avatar } from '../ui/kit.js';
import { navigate } from '../lib/router.js';
import { telegramShare, appUrl, copy } from '../lib/share.js';
import { ROLES } from '../data/domain.js';

const TABS = [
  { id: 'main', label: 'Головне' }, { id: 'money', label: 'Гроші' }, { id: 'crew', label: 'Бригада' },
  { id: 'reports', label: 'Звіти' }, { id: 'service', label: 'Після здачі' },
];

export function Assistant({ query = {} }) {
  const { data: ov, error } = useData(() => api.overview(), []);
  const [tab, setTab] = useState(query.t || 'main');
  const [weather, setWeather] = useState([]);
  const objs = useMemo(() => (ov ? enrich(ov) : []), [ov]);
  const money_ = !!ov && ov.me.role !== 'worker' && ROLES[ov.me.role]?.money !== false;
  const a = useMemo(() => (ov ? analyze(ov, objs, { money: money_ }) : null), [ov, objs]);
  useEffect(() => { if (objs.length) weatherWarnings(objs).then(setWeather).catch(() => {}); }, [objs]);
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov || !a) return html`<${Loading} />`;

  const tabs = TABS.filter((t) => money_ || t.id !== 'money');
  return html`<div class="screen">
    <${Top} title="Помічник" sub="Аналіз ваших обʼєктів, оплат і бригади" backTo="/" />
    <div class="mt12"><${Chips} items=${tabs} value=${tab} onChange=${setTab} /></div>
    <div class="mt16">
      ${tab === 'main' && html`<${MainTab} ov=${ov} objs=${objs} a=${a} weather=${weather} money=${money_} />`}
      ${tab === 'money' && money_ && html`<${MoneyTab} objs=${objs} a=${a} />`}
      ${tab === 'crew' && html`<${CrewTab} a=${a} />`}
      ${tab === 'reports' && html`<${ReportsTab} ov=${ov} objs=${objs} a=${a} money=${money_} />`}
      ${tab === 'service' && html`<${ServiceTab} a=${a} />`}
    </div>
  </div>`;
}

const sevColor = (s) => (s === 'high' ? '#FF7A59' : s === 'mid' ? '#FFC83D' : '#8E9196');

function runAction(r) {
  const o = r.object, act = r.action || {};
  if (act.to) return navigate(act.to);
  const link = appUrl(`/c/${o.client_token}`);
  const hi = o.client?.full_name ? `${firstName(o.client.full_name)}, добрий день` : 'Добрий день';
  if (act.kind === 'remind-pay') telegramShare(`${hi}! Нагадую про оплату за ремонт ${addr(o)}: «${act.ref.title}», ${uah(act.ref.amount)}. Деталі й хід робіт:`, link);
  if (act.kind === 'remind-accept') telegramShare(act.count > 1 ? `${hi}! На ремонті ${addr(o)} завершено ${nWord(act.count, ['етап', 'етапи', 'етапів'])}. Подивіться фото й підтвердьте прийом одним натиском, або напишіть зауваження:` : `${hi}! Етап «${act.ref.name}» на ремонті ${addr(o)} завершено. Подивіться фото й підтвердьте прийом одним натиском, або напишіть зауваження:`, link);
  if (act.kind === 'remind-change') telegramShare(`${hi}! Чекаємо вашого рішення щодо зміни «${act.ref.title}», +${uah(act.ref.amount)}. Погодити чи відхилити можна одним натиском:`, link);
}

function MainTab({ ov, objs, a, weather, money }) {
  const work = objs.filter((o) => ['in_progress', 'estimate', 'lead'].includes(o.status));
  const high = work.filter((o) => a.per.get(o.id).level === 'high');
  const mid = work.filter((o) => a.per.get(o.id).level === 'mid');
  const t = isoDay();
  const today = a.plan.filter((p) => p.day === t), tomorrow = a.plan.filter((p) => p.day !== t);
  return html`<div class="dash"><div class="dash-main">
    <div class="hero" style="height:auto;min-height:168px">
      <div class="hero-in" style="gap:12px">
        <span class="meta" style="color:var(--text2)">Стан обʼєктів у роботі</span>
        <div class="grid3">
          <div><span class="big-num" style="font-size:44px;color:#FF7A59">${high.length}</span><div class="meta">високий ризик</div></div>
          <div><span class="big-num" style="font-size:44px;color:#FFC83D">${mid.length}</span><div class="meta">є питання</div></div>
          <div><span class="big-num" style="font-size:44px">${work.length - high.length - mid.length}</span><div class="meta">за планом</div></div>
        </div>
        ${money && a.cash && html`<span class="meta" style="color:var(--text2)">За 7 днів очікуємо ${uah(a.cash.weeks[0].sum)}${a.cash.late.sum ? `, прострочено ${uah(a.cash.late.sum)}` : ''}</span>`}
      </div>
    </div>

    ${weather.length > 0 && html`<div class="note-alert mt8"><b>Погода і розчини</b>${weather.map((w) => html`<p class="txt mt4"><a href=${`#/o/${w.o.id}`} style="color:inherit">${addr(w.o)}</a>: ${w.text}</p>`)}</div>`}

    ${a.plan.length > 0 && html`<div class="mob-only mt24"><h2 class="h-sub">Сьогодні й завтра</h2><div class="stack mt12">${a.plan.map((p) => html`<a class="list-row" href=${`#/o/${p.o.id}`}><span class="dot" style="background:#FFC83D"></span><span class="grow stack" style="gap:3px"><span class="row-title">${p.text}</span><span class="meta">${p.day === t ? 'сьогодні' : 'завтра'} · ${addr(p.o)}</span></span></a>`)}</div></div>`}

    <h2 class="h-sub mt24">Що зробити зараз</h2>
    <div class="stack mt12">
      ${a.items.length === 0 && html`<div class="empty">Ризиків не знайдено: дати, оплати й фото в порядку.</div>`}
      ${a.items.slice(0, 14).map((r) => html`<div class="list-row" key=${r.id}>
        <span class="dot" style=${`background:${sevColor(r.sev)}`}></span>
        <a class="grow stack" style="gap:3px;text-decoration:none;color:inherit" href=${`#/o/${r.object.id}`}><span class="row-title">${addr(r.object)}</span><span class="meta" style="line-height:1.35">${r.text}</span></a>
        ${r.action && html`<button class="btn sm btn-ghost" onClick=${() => runAction(r)}>${r.action.label}</button>`}
      </div>`)}
      ${a.items.length > 14 && html`<p class="meta">Ще ${nWord(a.items.length - 14, ['пункт', 'пункти', 'пунктів'])} нижчого рівня видно на сторінках обʼєктів.</p>`}
    </div>

    <h2 class="h-sub mt24">Прогноз здачі за темпом</h2>
    <div class="desk-grid mt12">
      ${objs.filter((o) => o.status === 'in_progress').map((o) => { const f = a.per.get(o.id).forecast; const lvl = LEVEL[a.per.get(o.id).level];
        return html`<a class="card" key=${o.id} href=${`#/o/${o.id}`} style="text-decoration:none;color:inherit">
          <div class="between"><span class="row-title ellipsis">${addr(o)}</span><span class="meta" style=${`color:${lvl.color}`}>${lvl.label}</span></div>
          <div class="mt8"><${Bar} pct=${o.progress} /></div>
          <p class="meta mt8" style="line-height:1.4">${!f ? 'Немає дат старту чи здачі' : !f.enough ? 'Замало даних для прогнозу: потрібен тиждень роботи' : html`Готово ${f.pct}%, за графіком мало б бути ${f.expectedPct}%.<br />${f.delay > 0 ? html`Здача орієнтовно <b>${dateLong(f.finish)}</b>, на ${nWord(f.delay, ['день', 'дні', 'днів'])} пізніше.` : html`Встигаєте до ${dateLong(o.due_date)}${f.delay < -2 ? `, запас ${nWord(-f.delay, ['день', 'дні', 'днів'])}` : ''}.`}`}</p>
        </a>`; })}
    </div>
  </div><div class="dash-side">
    <div class="dash-side-head desk-only"><h1 class="h-section">Сьогодні <span>і завтра</span></h1></div>
    <div class="stack mt12 desk-only">
      ${a.plan.length === 0 && html`<div class="empty">Немає стартів етапів, оплат, замірів чи візитів на ці два дні.</div>`}
      ${[['Сьогодні', today], ['Завтра', tomorrow]].map(([h, rows]) => rows.length > 0 && html`<p class="meta mt8">${h}</p>${rows.map((p) => html`<a class="list-row" href=${`#/o/${p.o.id}`}><span class="dot" style="background:#FFC83D"></span><span class="grow stack" style="gap:3px"><span class="row-title">${p.text}</span><span class="meta">${addr(p.o)}</span></span></a>`)}`)}
    </div>
    <div class="dash-side-head mt24"><h1 class="h-section">Повнота <span>даних</span></h1></div>
    <div class="stack mt12">
      ${work.map((o) => { const c = a.per.get(o.id).completeness; return c.missing.length > 0 && html`<a class="list-row" href=${`#/o/${o.id}/edit`} key=${o.id}><span class="grow stack" style="gap:4px"><span class="between"><span class="row-title ellipsis">${addr(o)}</span><span class="meta">${c.pct}%</span></span><${Bar} pct=${c.pct} color=${c.pct < 60 ? '#FF7A59' : undefined} /><span class="meta">Бракує: ${c.missing.join(', ')}</span></span></a>`; })}
      ${work.every((o) => !a.per.get(o.id).completeness.missing.length) && html`<div class="empty">Усі обʼєкти заповнені повністю.</div>`}
    </div>
  </div></div>`;
}

function MoneyTab({ objs, a }) {
  const c = a.cash;
  const max = Math.max(1, ...c.weeks.map((w) => w.sum));
  const rows = objs.filter((o) => o.total > 0).map((o) => {
    const p = a.per.get(o.id);
    return { o, spent: p.spent, labour: p.labour, labourDue: p.labourDue, left: o.total - o.paid, margin: o.total - p.spent - p.labour };
  });
  return html`<div class="stack g24">
    <div class="grid2">
      <div class="card"><span class="meta">Надійде за 4 тижні</span><div class="num mt4">${money(c.month)} <small>грн</small></div></div>
      <div class="card"><span class="meta">Прострочено</span><div class="num mt4" style=${c.late.sum ? 'color:#FF7A59' : ''}>${money(c.late.sum)} <small>грн</small></div></div>
    </div>
    <div>
      <h2 class="h-sub">Надходження по тижнях</h2>
      <div class="cash-bars mt12">${c.weeks.map((w, i) => html`<div class="cash-col" key=${i}>
        <span class="meta">${w.sum ? money(w.sum) : '0'}</span>
        <div class="cash-bar"><i style=${`height:${Math.round((w.sum / max) * 100)}%`}></i></div>
        <span class="meta">${dateShort(w.from)}</span>
      </div>`)}</div>
      ${c.weeks.some((w) => w.items.length) && html`<div class="stack mt12">${c.weeks.flatMap((w) => w.items).map(({ o, p }) => html`<a class="list-row" href=${`#/o/${o.id}?t=money`}><span class="grow stack" style="gap:3px"><span class="row-title">${uah(p.amount)} · ${p.title}</span><span class="meta">${addr(o)} · до ${dateLong(p.due_on)}</span></span></a>`)}</div>`}
    </div>
    ${c.late.items.length > 0 && html`<div>
      <div class="between"><h2 class="h-sub">Прострочені оплати</h2><button class="btn sm btn-yellow" onClick=${() => remindAll(c.late.items)}>Нагадати всім</button></div>
      <div class="stack mt12">${c.late.items.map(({ o, p }) => html`<div class="list-row"><span class="dot" style="background:#FF7A59"></span><a class="grow stack" style="gap:3px;text-decoration:none;color:inherit" href=${`#/o/${o.id}?t=money`}><span class="row-title">${uah(p.amount)} · ${p.title}</span><span class="meta">${addr(o)} · строк був ${dateLong(p.due_on)}, ${nWord(dayDiff(new Date(), p.due_on), ['день', 'дні', 'днів'])} тому</span></a><button class="btn sm btn-ghost" onClick=${() => runAction({ object: o, action: { kind: 'remind-pay', ref: p } })}>Нагадати</button></div>`)}</div>
    </div>`}
    ${c.nodate.items.length > 0 && html`<p class="meta">Без дати: ${c.nodate.items.length} платежі на ${uah(c.nodate.sum)}. Додайте дати, щоб вони потрапили в прогноз.</p>`}
    <div>
      <h2 class="h-sub">Прибутковість обʼєктів</h2>
      <p class="meta mt4">Матеріали — чеки, оплачені бригадою. Роботи — виплати майстрам за етапи. Маржа — кошторис зі змінами мінус обидва.</p>
      <div class="stack mt12">${rows.map((r) => html`<a class="card" href=${`#/o/${r.o.id}?t=money`} style="text-decoration:none;color:inherit" key=${r.o.id}>
        <div class="between"><span class="row-title ellipsis">${addr(r.o)}</span><span class="meta">${r.o.progress}% робіт</span></div>
        <div class="money-grid mt8">
          <div><span class="meta">Кошторис</span><b>${money(r.o.total)}</b></div>
          <div><span class="meta">Оплачено</span><b>${money(r.o.paid)}</b></div>
          <div><span class="meta">Матеріали</span><b>${money(r.spent)}</b></div>
          <div><span class="meta">Роботи</span><b>${money(r.labour)}</b></div>
          <div><span class="meta">Маржа</span><b style=${r.margin < r.o.total * 0.15 ? 'color:#FF7A59' : ''}>${money(r.margin)} · ${Math.round((r.margin / r.o.total) * 100)}%</b></div>
        </div>
        <div class="mt8"><${Bar} pct=${(r.o.paid / r.o.total) * 100} /></div>
        <p class="meta mt4">Клієнт ще має сплатити ${uah(Math.max(0, r.left))}${r.labourDue ? ` · майстрам до виплати ${uah(r.labourDue)}` : ''}</p>
      </a>`)}</div>
    </div>
  </div>`;
}

// Нагадування кільком клієнтам: кожному свій текст, по черзі
function remindAll(items) {
  const byObj = new Map();
  items.forEach(({ o, p }) => { const x = byObj.get(o.id) || { o, ps: [] }; x.ps.push(p); byObj.set(o.id, x); });
  const list = [...byObj.values()];
  const text = list.map(({ o, ps }) => {
    const hi = o.client?.full_name ? `${firstName(o.client.full_name)}, добрий день` : 'Добрий день';
    return `${o.client?.full_name || addr(o)}${o.client?.phone ? `, ${o.client.phone}` : ''}\n${hi}! Нагадую про оплату за ремонт ${addr(o)}: ${ps.map((p) => `«${p.title}», ${uah(p.amount)}`).join('; ')}. Деталі: ${appUrl(`/c/${o.client_token}`)}`;
  }).join('\n\n');
  copy(text).then(() => toast(`Скопійовано ${nWord(list.length, ['нагадування', 'нагадування', 'нагадувань'])}: вставте кожне в чат з клієнтом`));
}

function CrewTab({ a }) {
  const from = addDays(new Date(), -7), days = 42;
  const pos = (d) => Math.max(0, Math.min(100, (dayDiff(d, from) / days) * 100));
  const todayPos = pos(new Date());
  return html`<div class="stack g24">
    <div>
      <h2 class="h-sub">Завантаження на 2 тижні</h2>
      <div class="desk-grid mt12">
        ${a.crew.length === 0 && html`<div class="empty">Додайте майстрів у розділі «Команда».</div>`}
        ${a.crew.map((c) => html`<div class="card" key=${c.m.id}>
          <div class="center-row" style="gap:12px"><${Avatar} name=${c.m.full_name} sm /><span class="grow stack" style="gap:2px"><span class="row-title">${c.m.full_name}</span><span class="meta">${c.m.trade || 'майстер'}</span></span>
            <span class="meta" style=${`color:${c.level === 'high' ? '#FF7A59' : c.level === 'free' ? '#9A9A9A' : '#FFC83D'}`}>${c.level === 'high' ? `${c.busyNow} обʼєкти одночасно` : c.level === 'free' ? 'вільний' : c.freeFrom ? `вільний з ${dateShort(addDays(c.freeFrom, 1))}` : 'зайнятий'}</span></div>
          ${c.upcoming.length > 0 ? html`<div class="stack mt12" style="gap:6px">${c.upcoming.slice(0, 4).map(({ o, s }) => html`<p class="meta"><b style="color:var(--text)">${s.name}</b> · ${o.title} · ${dateShort(s.starts_on)}–${dateShort(s.ends_on)}</p>`)}</div>` : html`<p class="meta mt12">На два тижні етапів немає. Можна поставити на новий обʼєкт.</p>`}
        </div>`)}
      </div>
    </div>
    <div>
      <h2 class="h-sub">Календар етапів на 6 тижнів</h2>
      <p class="meta mt4">Жовта лінія — сьогодні. Сірим — закриті етапи, червоним — прострочені.</p>
      <div class="gantt mt12">
        ${a.calendar.length === 0 && html`<div class="empty">Немає обʼєктів у роботі з датами етапів.</div>`}
        ${a.calendar.map(({ o, bars }) => html`<a class="gantt-row" href=${`#/o/${o.id}?t=stages`} key=${o.id}>
          <span class="gantt-name ellipsis">${o.title}</span>
          <span class="gantt-track"><i class="gantt-today" style=${`left:${todayPos}%`}></i>
            ${bars.map((s) => { const late = s.status !== 'done' && s.ends_on < isoDay(); const l = pos(s.starts_on), r = pos(addDays(s.ends_on, 1));
              return html`<b class=${`gantt-bar ${s.status}${late ? ' late' : ''}`} style=${`left:${l}%;width:${Math.max(1.5, r - l)}%`} title=${`${s.name}: ${dateShort(s.starts_on)}–${dateShort(s.ends_on)}`}><span>${s.name}</span></b>`; })}
          </span>
        </a>`)}
      </div>
    </div>
  </div>`;
}

function ReportsTab({ ov, objs, a, money }) {
  const [kind, setKind] = useState('day');
  const digest = useMemo(() => (kind === 'day' ? dailyDigest : weeklyDigest)(ov, objs, a, { company: ov.company.name, money }), [ov, objs, a, kind]);
  const work = objs.filter((o) => o.status === 'in_progress');
  const [pick, setPick] = useState(work[0]?.id || '');
  const o = work.find((x) => x.id === pick);
  const letter = o ? clientWeekly(o, ov.entriesRecent || []) : '';
  return html`<div class="dash"><div class="dash-main">
    <h2 class="h-sub">Звіт для вас</h2>
    <div class="mt12"><${Chips} sm items=${[{ id: 'day', label: 'Ранковий' }, { id: 'week', label: 'За тиждень' }]} value=${kind} onChange=${setKind} /></div>
    <p class="meta mt8">${kind === 'day' ? 'Що сьогодні на обʼєктах, хто де, що горить і які гроші чекаємо.' : 'Фото, закриті етапи, оплати й заявки за 7 днів.'} Можна переслати собі чи партнеру.</p>
    <pre class="report-text mt12">${digest}</pre>
    <div class="row mt12" style="gap:8px;flex-wrap:wrap">
      <button class="btn btn-yellow sm" onClick=${() => copy(digest).then(() => toast('Підсумок скопійовано'))}><${Icon} name="copy" size=${16} /> Скопіювати</button>
      <button class="btn btn-dark sm" onClick=${() => telegramShare(digest)}><${Icon} name="telegram" size=${16} /> У Telegram</button>
    </div>
  </div><div class="dash-side">
    <h2 class="h-sub">Лист клієнту за тиждень</h2>
    <p class="meta mt4">Короткий підсумок з посиланням на сторінку ремонту.</p>
    ${work.length === 0 ? html`<div class="empty mt12">Немає обʼєктів у роботі.</div>` : html`
      <select class="input mt12" value=${pick} onChange=${(e) => setPick(e.target.value)}>${work.map((x) => html`<option value=${x.id}>${addr(x)}</option>`)}</select>
      <pre class="report-text mt12">${letter}</pre>
      <div class="row mt12" style="gap:8px;flex-wrap:wrap">
        <button class="btn btn-yellow sm" onClick=${() => telegramShare(letter, appUrl(`/c/${o.client_token}`))}><${Icon} name="telegram" size=${16} /> Надіслати клієнту</button>
        <button class="btn btn-dark sm" onClick=${() => copy(`${letter} ${appUrl(`/c/${o.client_token}`)}`).then(() => toast('Лист скопійовано'))}><${Icon} name="copy" size=${16} /> Скопіювати</button>
      </div>`}
  </div></div>`;
}

function ServiceTab({ a }) {
  return html`<div class="stack g12">
    <p class="meta">Нагадування на 60 днів наперед. Сервісний дзвінок після ремонту — найдешевший спосіб отримати повторне замовлення й рекомендацію.</p>
    ${a.service.length === 0 && html`<div class="empty">Найближчі 60 днів сервісних нагадувань немає.</div>`}
    ${a.service.map((s, i) => {
      const hi = s.o.client?.full_name ? `${firstName(s.o.client.full_name)}, добрий день` : 'Добрий день';
      const text = s.kind === 'warranty-end'
        ? `${hi}! ${dateLong(s.due)} закінчується гарантія на ремонт ${addr(s.o)}. Якщо щось турбує, напишіть, і ми безкоштовно все перевіримо до цієї дати.`
        : `${hi}! Минув час після ремонту ${addr(s.o)}, і варто ${s.text}. Можемо приїхати й зробити це. Коли вам зручно?`;
      return html`<div class="list-row" key=${i}>
        <span class="dot" style=${`background:${s.kind === 'warranty-end' ? '#FF7A59' : '#FFC83D'}`}></span>
        <a class="grow stack" style="gap:3px;text-decoration:none;color:inherit" href=${`#/o/${s.o.id}`}><span class="row-title">${addr(s.o)}</span><span class="meta">${dateLong(s.due)} · ${s.text}${s.o.client ? ` · ${s.o.client.full_name}` : ''}</span></a>
        <button class="btn sm btn-ghost" onClick=${() => telegramShare(text, appUrl(`/p/${s.o.client_token}`))}>Написати</button>
      </div>`;
    })}
  </div>`;
}
