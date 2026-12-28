// Головна власника й прораба (макет 2)
import { html, useState, useMemo } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate } from '../data/api.js';
import { enrich, decisions, monthSummary, expected, addr } from '../data/derive.js';
import { analyze } from '../data/insights.js';
import { weekdayLong, uah, money, dateLong, inMonth, nWord, plural, isoDay, addDays, when, dative, firstName } from '../lib/format.js';
import { Lines, Avatar, Sheet, Loading, ErrorBox, Field, Bar } from '../ui/kit.js';
import { navigate } from '../lib/router.js';
import { telegramShare, appUrl } from '../lib/share.js';

export function Home() {
  const { data: ov, error } = useData(() => api.overview(), []);
  const [assign, setAssign] = useState(null);
  const [bell, setBell] = useState(false);
  const objs = useMemo(() => (ov ? enrich(ov) : []), [ov]);
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;

  const me = ov.me;
  const { inWork, soon, waiting } = monthSummary(objs);
  const exp = expected(objs);
  const newW = ov.warranty.filter((w) => w.status === 'new');
  const firstW = newW[0] && objs.find((o) => o.id === newW[0].object_id);
  const list = decisions(ov, objs);
  const photos = ov.entriesToday.reduce((a, e) => a + e.photos, 0);
  const voices = ov.entriesToday.filter((e) => e.kind === 'voice').length;
  const withEntries = objs.filter((o) => o.todayEntries.length);
  const notes = notifications(ov, objs);
  const ai = analyze(ov, objs);
  const hot = ai.items.filter((r) => r.sev === 'high');
  const todayPlan = ai.plan.filter((p) => p.day === isoDay());
  const seen = localStorage.getItem('styna:bell') || '';
  const unseen = notes.some((n) => n.at > seen);

  const act = (it) => {
    const o = it.object;
    if (it.kind === 'warranty') return setAssign(it);
    if (it.kind === 'stage') return navigate(`/o/${o.id}?t=stages`);
    if (it.kind === 'report') return navigate(`/o/${o.id}/report`);
    const link = appUrl(`/c/${o.client_token}`);
    const name = o.client?.full_name || '';
    if (it.kind === 'payment') telegramShare(`${name ? firstName(name) + ', добрий день' : 'Добрий день'}! Нагадую про оплату за ремонт ${addr(o)}: «${it.ref.title}», ${uah(it.ref.amount)}. Деталі й хід робіт:`, link);
    if (it.kind === 'change') telegramShare(`${name ? firstName(name) + ', добрий день' : 'Добрий день'}! Потрібне ваше рішення щодо зміни: «${it.ref.title}», +${uah(it.ref.amount)}. Погодити можна одним натиском:`, link);
  };

  return html`<div class="screen">
    <div class="top">
      <div class="stack g4" style="gap:2px;min-width:0"><span class="meta">${weekdayLong()}</span><span class="ellipsis" style="font-size:15px;font-weight:600">${ov.company.name} · ${me.full_name}</span></div>
      <div class="center-row" style="gap:8px">
        <button class="icon-btn" aria-label="Сповіщення" onClick=${() => { setBell(true); localStorage.setItem('styna:bell', new Date().toISOString()); }}><${Icon} name="bell" />${unseen && html`<span class="dot"></span>`}</button>
        <${Avatar} name=${me.full_name} href="#/settings" />
      </div>
    </div>

    <div class="dash mt16"><div class="dash-main">
    <div class="hero" style="height:228px">
      <${Lines} w=${350} h=${228} />
      <div class="hero-in" style="justify-content:space-between">
        <span style="font-size:13px;color:var(--text2)">Обʼєкти зараз</span>
        <div style="display:flex;align-items:flex-end;gap:12px">
          <span class="big-num">${inWork.length}</span>
          <span style="font-size:13px;line-height:1.35;color:var(--text3);padding-bottom:6px">у роботі${soon.length ? ` · ${soon.length} ${plural(soon.length, ['здаємо', 'здаємо', 'здаємо'])} ${inMonth(soon[0].due_date)}` : ''}<br />${waiting.length ? `${waiting.length} ${plural(waiting.length, ['чекає', 'чекають', 'чекають'])} старту ${dateLong(waiting[0].start_date)}` : 'нових стартів не заплановано'}</span>
        </div>
        <a class="glass-pill center-row" style="padding:8px 8px 8px 16px" href=${withEntries.length === 1 ? `#/o/${withEntries[0].id}/report` : '#/objects?today=1'}>
          <span class="grow" style="font-size:13px">${photos || voices ? html`Сьогодні ${nWord(photos, ['фото', 'фото', 'фото'])}${voices ? ` і ${nWord(voices, ['голосове', 'голосові', 'голосових'])}` : ''} з ${nWord(withEntries.length, ['обʼєкта', 'обʼєктів', 'обʼєктів'])}. <b style="color:var(--yellow);font-weight:600">Скласти ${withEntries.length === 1 ? 'звіт' : 'звіти'}</b>` : 'Сьогодні з обʼєктів ще нічого не надходило'}</span>
          <span class="icon-btn yellow" style="width:32px;height:32px"><${Icon} name="arrow" size=${16} stroke=${2.2} /></span>
        </a>
      </div>
    </div>

    <div class="grid2 mt8">
      <a class="card stack" style="gap:6px;height:112px;text-decoration:none;color:inherit" href="#/objects?pay=1">
        <span class="meta">Очікуємо оплат до ${dateLong(exp.until)}</span>
        <span class="num">${money(exp.sum)} <small>грн</small></span>
        <span class="meta" style="color:var(--text2)">${exp.count ? nWord(exp.count, ['платіж', 'платежі', 'платежів']) + ' за етапи' : 'немає запланованих'}</span>
      </a>
      <a class="card stack" style="gap:6px;height:112px;text-decoration:none;color:inherit" href="#/warranty">
        <span class="meta">Гарантійні виклики</span>
        <span class="num">${newW.length} <small>${plural(newW.length, ['новий', 'нові', 'нових'])}</small></span>
        <span class="meta ellipsis" style="color:var(--text2)">${firstW ? `${firstW.title} · ${(newW[0].description || '').toLowerCase().slice(0, 40)}` : 'усі заявки закрито'}</span>
      </a>
    </div>

    <a class="card mt8" href="#/assistant" style="display:block;text-decoration:none;color:inherit">
      <div class="between"><span class="center-row" style="gap:8px"><${Icon} name="sparkle" size=${18} /><span class="row-title">Помічник</span></span><span class="meta" style="color:var(--yellow)">аналіз і звіти</span></div>
      <p class="txt mt8" style="line-height:1.45">${hot.length ? html`<b style="color:#FF9C82">${nWord(hot.length, ['обʼєкт', 'обʼєкти', 'обʼєктів'])} з високим ризиком.</b> ${hot[0].object.title}: ${hot[0].text}.` : 'Високих ризиків немає.'}${todayPlan.length ? ` Сьогодні: ${todayPlan.slice(0, 2).map((p) => `${p.o.title}, ${p.text.charAt(0).toLowerCase() + p.text.slice(1)}`).join('; ')}${todayPlan.length > 2 ? ` і ще ${todayPlan.length - 2}` : ''}.` : ''}</p>
    </a>

    <div class="desk-only mt24">
      <div class="between"><h2 class="h-sub">Обʼєкти в роботі</h2><a class="meta" href="#/objects" style="color:var(--yellow)">усі обʼєкти</a></div>
      <div class="desk-grid mt12">${inWork.map((o) => html`<a class="card" key=${o.id} href=${`#/o/${o.id}`} style="text-decoration:none;color:inherit">
        <div class="between"><span class="row-title ellipsis">${addr(o)}</span><span class="strong" style="font-size:13px">${o.progress}%</span></div>
        <div class="mt8"><${Bar} pct=${o.progress} /></div>
        <div class="between mt8"><span class="meta" style="color:var(--text2)">${o.stageLabel}</span><span class="meta">здача ${o.due_date ? dateLong(o.due_date) : '—'}</span></div>
      </a>`)}</div>
    </div>
    </div><div class="dash-side">
    <div class="between dash-side-head"><h1 class="h-section">Потребує <span>рішення</span></h1><span class="meta">${list.length ? nWord(list.length, ['пункт', 'пункти', 'пунктів']) : ''}</span></div>
    <div class="stack mt12">
      ${list.length === 0 && html`<div class="empty">Нічого не чекає на вас. Нові зміни, оплати й заявки зʼявляться тут.</div>`}
      ${list.slice(0, 8).map((it) => html`<div class="list-row" key=${it.id}>
        <span class="dot" style=${`background:${it.dot}`}></span>
        <a class="grow stack" style="gap:3px;text-decoration:none;color:inherit" href=${`#/o/${it.object.id}`}><span class="row-title">${it.place}</span><span class="meta" style="line-height:1.35">${it.what}</span></a>
        <button class=${`btn sm ${it.kind === 'warranty' || it.kind === 'report' ? 'btn-yellow' : 'btn-ghost'}`} onClick=${() => act(it)}>${it.btn}</button>
      </div>`)}
    </div>
    </div></div>

    <${AssignSheet} item=${assign} onClose=${() => setAssign(null)} />
    <${Sheet} open=${bell} onClose=${() => setBell(false)} title="Сповіщення">
      <div class="stack">
        ${notes.length === 0 && html`<div class="empty">Поки нічого нового</div>`}
        ${notes.map((n) => html`<a class="list-row" href=${n.href} onClick=${() => setBell(false)}><span class="dot" style=${`background:${n.dot}`}></span><span class="grow stack" style="gap:3px"><span class="strong" style="font-size:14px">${n.title}</span><span class="meta">${n.sub}</span></span></a>`)}
      </div>
    <//>
  </div>`;
}

function notifications(ov, objs) {
  const since = addDays(new Date(), -3).toISOString();
  const out = [];
  for (const c of ov.changes.filter((x) => x.decided_at && x.decided_at > since)) {
    const o = objs.find((x) => x.id === c.object_id); if (!o) continue;
    out.push({ at: c.decided_at, dot: c.status === 'approved' ? '#FFC83D' : '#9A9A9A', title: `${c.status === 'approved' ? 'Погоджено' : 'Відхилено'}: ${c.title}`, sub: `${addr(o)} · ${c.decided_by || 'клієнт'} · ${when(c.decided_at)}${c.client_comment ? ` · «${c.client_comment}»` : ''}`, href: `#/o/${o.id}?t=changes` });
  }
  for (const w of ov.warranty.filter((x) => x.created_at > since)) {
    const o = objs.find((x) => x.id === w.object_id); if (!o) continue;
    out.push({ at: w.created_at, dot: '#FF7A59', title: `Гарантійна заявка №${w.number}`, sub: `${addr(o)} · ${when(w.created_at)} · ${w.description}`, href: '#/warranty' });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export function AssignSheet({ item, onClose }) {
  const [day, setDay] = useState(isoDay(addDays(new Date(), 1)));
  if (!item) return null;
  const o = item.object, w = item.ref;
  const save = async () => {
    await mutate(() => api.updateWarranty(w.id, { status: 'scheduled', scheduled_for: day }), 'Заявку призначено');
    const name = o.client?.full_name ? firstName(o.client.full_name) + ', добрий день' : 'Добрий день';
    telegramShare(`${name}! Отримали вашу заявку №${w.number}. Майстер прийде ${dateLong(day)}. Напишіть, будь ласка, зручний час.`);
    onClose();
  };
  return html`<${Sheet} open=${!!item} onClose=${onClose} title=${`Заявка №${w.number}`}>
    <div class="stack g12">
      <div class="card"><div class="row-title">${addr(o)}</div><p class="txt txt2 mt4">${w.description}</p><p class="meta mt8">${o.client?.full_name || ''}${o.client?.phone ? ' · ' + o.client.phone : ''}</p></div>
      <${Field} label="Коли прийде майстер"><input class="input" type="date" value=${day} onInput=${(e) => setDay(e.target.value)} /><//>
      <p class="help">Після збереження відкриється Telegram з готовим повідомленням для ${o.client?.full_name ? dative(o.client.full_name) : 'клієнта'}.</p>
      <button class="btn btn-yellow block" onClick=${save}>Призначити на ${dateLong(day)}</button>
    </div>
  <//>`;
}
