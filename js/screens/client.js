// Сторінка клієнта (макет 6): хід ремонту, звіт дня, погодження змін, оплати. Без входу, за посиланням.
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { objectProgress, currentStage, budget, paidSum, nextPayment, doneCount, estimateTotal } from '../data/domain.js';
import { Lines, Ring, Media, Viewer, Bar, Loading, Sheet, Field } from '../ui/kit.js';
import { dateLong, uah, money, time, nWord, vocative, firstName, dative, range, when, isoDay } from '../lib/format.js';
import { telegramChat } from '../lib/share.js';

export function ClientPage({ token }) {
  const { data: b, error, loading } = useData(() => api.clientBundle(token), [token]);
  const [view, setView] = useState(null);
  const [ask, setAsk] = useState(null);
  const [allStages, setAllStages] = useState(false);
  const [accept, setAccept] = useState(null);
  const [defect, setDefect] = useState(null);
  if (loading && !b) return html`<${Loading} />`;
  if (!b) return html`<div class="screen no-nav"><div class="empty mt32">${error?.message || 'Посилання недійсне або ремонт видалено. Попросіть у прораба нове посилання.'}</div></div>`;

  const o = b.object;
  const pct = objectProgress(b.stages);
  const cur = currentStage(b.stages);
  const bud = budget(o, b.changes);
  const paid = paidSum(b.payments);
  const nextP = nextPayment(b.payments);
  const report = b.reports[0];
  const pending = b.changes.filter((c) => c.status === 'pending');
  const recent = b.changes.filter((c) => c.decided_at && Date.now() - new Date(c.decided_at) < 15 * 60000);
  const foreman = b.foreman;
  const fLink = foreman?.telegram_username ? telegramChat(foreman.telegram_username) : foreman?.phone ? `tel:${foreman.phone.replace(/\s/g, '')}` : null;
  const crew = (foreman ? 1 : 0) + (b.workers?.length || 0);
  const done = ['handed_over', 'warranty'].includes(o.status);
  const photosOf = (r) => (r?.media_ids || []).map((id) => b.media[id]).filter(Boolean);
  const stagePhotos = (s) => b.entries.filter((e) => e.stage_id === s.id).flatMap((e) => e.media_ids).map((id) => b.media[id]).filter((m) => m && !(m.mime || '').startsWith('audio'));
  const openDefects = (b.defects || []).filter((d) => d.status === 'open');
  const remarkOn = (s) => openDefects.some((d) => d.stage_id === s.id);
  const toAccept = b.stages.filter((s) => s.status === 'done' && !s.accepted_at);
  const est = b.estimate || [];

  const decide = async (c, d, comment = '') => {
    await mutate(() => api.clientDecide(token, c.id, d, comment), d === 'approve' ? `Погоджено: ${c.title}` : 'Відповідь надіслано');
    if (d === 'approve' && foreman) toast(`${firstName(foreman.full_name)} бачить ваше рішення в застосунку`);
  };

  return html`<div class="screen no-nav client-page">
    <div class="top">
      <div class="stack" style="gap:2px;min-width:0"><span class="meta">Ремонт від «${b.company.name}»</span><h1 class="ellipsis" style="font-size:20px;font-weight:800;letter-spacing:-.04em">${o.title}${o.apartment && html`, <span style="color:#6B6B6B">${o.apartment}</span>`}</h1></div>
      ${fLink && html`<a class="btn btn-white sm" style="height:44px" href=${fLink} target="_blank" rel="noopener" aria-label=${`Написати прорабу ${foreman.full_name}`}><${Icon} name=${foreman.telegram_username ? 'telegram' : 'phone'} size=${16} /> ${firstName(foreman.full_name)}</a>`}
    </div>

    ${done && html`<a class="card mt12 center-row" style="text-decoration:none;color:inherit;background:var(--black);color:#fff" href=${`#/p/${token}`}><span class="icon-btn yellow"><${Icon} name="shield" /></span><span class="grow stack" style="gap:2px"><span class="row-title">Паспорт ремонту</span><span class="meta" style="color:#C4C7CC">Що в стінах, матеріали, гарантія і виклик майстра</span></span><${Icon} name="next" /></a>`}

    <div class="client-cols"><div class="client-col">
    <div class="hero mt12" style="height:184px">
      <${Lines} w=${350} h=${184} variant="wave" opacity=${0.18} />
      <div style="position:absolute;left:20px;top:20px"><${Ring} pct=${pct} size=${112} label=${`Готово ${pct} відсотків`}><span style="font-size:30px;font-weight:800;letter-spacing:-.05em;line-height:1">${pct}%</span><span style="font-size:11px;color:var(--text2)">готово</span><//></div>
      <div style="position:absolute;left:148px;right:20px;top:28px" class="stack g4">
        <span class="meta" style="color:var(--text2)">${done ? 'Здано' : `Здача ${o.kind === 'Квартира' ? 'квартири' : o.kind === 'Будинок' ? 'будинку' : 'робіт'}`}</span>
        <span style="font-size:22px;font-weight:800;letter-spacing:-.03em">${o.handed_over_at ? dateLong(o.handed_over_at) : o.due_date ? dateLong(o.due_date) : 'дату уточнюємо'}</span>
        <span class="meta" style="color:var(--text3);line-height:1.4">${done ? 'усі етапи завершено' : cur ? html`Зараз: ${cur.name.toLowerCase()},<br />етап ${cur.position} з ${b.stages.length}` : ''}</span>
      </div>
      <div class="glass-pill center-row" style="position:absolute;left:10px;right:10px;bottom:10px;height:36px;padding:0 14px;font-size:12px;color:var(--text3)">${foreman ? `Прораб ${foreman.full_name}${crew > 1 ? ` · бригада з ${nWord(crew, ['людини', 'людей', 'людей'])}` : ''}` : crew ? `Бригада з ${nWord(crew, ['людини', 'людей', 'людей'])}` : 'Бригаду призначаємо'}</div>
    </div>

    ${report && html`<div class="card mt8">
      <div class="between"><h2 class="h-card">Звіт за ${dateLong(report.date)}</h2><span class="meta">${firstName(report.author_name)}${report.sent_at ? ` · ${time(report.sent_at)}` : ''}</span></div>
      ${photosOf(report).length > 0 && html`<div class="grid4 mt12" style="gap:6px">${photosOf(report).slice(0, 4).map((m, i) => html`<${Media} m=${m} alt=${`Фото зі звіту ${i + 1}`} style="height:72px;border-radius:12px" onClick=${() => setView({ items: photosOf(report), i })} />`)}</div>`}
      <div class="stack mt12" style="gap:6px">${report.done.map((s) => html`<p class="txt" style="color:#1E1E1E">✓ ${s}</p>`)}</div>
      ${report.next?.length > 0 && html`<p class="txt mt8" style="color:#3A3A3A">Далі: ${report.next.join('; ')}</p>`}
    </div>`}

    ${toAccept.length > 0 && html`<div class="card mt8 stack g12">
      <span class="strong" style="font-size:12px;color:var(--l-alert)">${toAccept.every(remarkOn) ? 'Виправляємо зауваження' : `Прийміть ${toAccept.filter((x) => !remarkOn(x)).length > 1 ? 'етапи' : 'етап'}`}</span>
      ${toAccept.map((s, i) => html`<div key=${s.id} style=${i ? 'padding-top:12px;border-top:1px solid #ECEBE7' : ''}>
        <p class="row-title">${s.name}</p>
        <p class="meta mt4">${s.ends_on && s.ends_on > isoDay() ? 'Завершено раніше плану' : `Завершено ${dateLong(s.ends_on)}`}${(s.checklist || []).length ? ` · перевірено ${s.checklist.filter((c) => c.done).length} з ${s.checklist.length} пунктів` : ''}${stagePhotos(s).length ? ` · ${nWord(stagePhotos(s).length, ['фото', 'фото', 'фото'])}` : ''}</p>
        ${stagePhotos(s).length > 0 && html`<div class="grid4 mt8" style="gap:6px">${stagePhotos(s).slice(0, 4).map((m, i) => html`<${Media} m=${m} alt=${`Фото етапу ${i + 1}`} style="height:64px;border-radius:12px" onClick=${() => setView({ items: stagePhotos(s), i })} />`)}</div>`}
        ${remarkOn(s) ? html`<p class="meta mt8" style="color:#3A3A3A">${openDefects.some((d) => d.stage_id === s.id && d.source === 'client') ? 'Ваше зауваження передано бригаді.' : 'Бригада ще виправляє недолік на цьому етапі.'} Етап можна буде прийняти після виправлення.</p>` : html`<div class="row-btns mt12"><button class="btn btn-black sm grow" style="height:44px;font-size:13px" onClick=${() => setAccept(s)}>Приймаю етап</button><button class="btn btn-ghost sm" style="height:44px;font-size:13px" onClick=${() => setDefect(s)}>Є зауваження</button></div>`}
      </div>`)}
    </div>`}

    ${(pending.length > 0 || recent.length > 0) && html`<div class="card mt8 stack g16">
      ${pending.map((c) => html`<div key=${c.id}>
        <span class="strong" style="font-size:12px;color:var(--l-alert)">Потрібне ваше рішення</span>
        <p class="row-title mt4">${c.title}</p>
        ${c.description && html`<p class="txt mt4" style="color:#3A3A3A">${c.description}</p>`}
        <p class="meta mt8">${`+${uah(c.amount)}`}${c.extra_days ? ` · плюс ${nWord(c.extra_days, ['день', 'дні', 'днів'])} до строку` : ' · строк не змінюється'}</p>
        <div class="row-btns mt12"><button class="btn btn-black sm grow" style="height:44px;font-size:13px" onClick=${() => decide(c, 'approve')}>Погоджую +${uah(c.amount)}</button><button class="btn btn-ghost sm" style="height:44px;font-size:13px" onClick=${() => setAsk(c)}>Запитати</button></div>
      </div>`)}
      ${recent.filter((c) => !pending.includes(c)).map((c) => html`<div class="center-row" key=${c.id}>
        <span class="icon-btn yellow" style="width:36px;height:36px;font-weight:800">${c.status === 'approved' ? '✓' : '✕'}</span>
        <div class="grow stack" style="gap:2px"><span class="strong" style="font-size:14px">${c.status === 'approved' ? 'Погоджено' : 'Не погоджено'}: ${c.title.toLowerCase()}</span><span class="meta">${foreman ? `${firstName(foreman.full_name)} бачить рішення` : 'Бригада бачить рішення'}${c.status === 'approved' ? `, кошторис +${uah(c.amount)}` : ''}</span></div>
        <button class="btn btn-ghost xs" onClick=${() => mutate(() => api.clientUndo(token, c.id), 'Рішення скасовано')}>Скасувати</button>
      </div>`)}
    </div>`}

    </div><div class="client-col">
    ${bud.total > 0 && html`<div class="card mt8">
      <div class="between" style="align-items:flex-end"><div class="stack" style="gap:2px"><span class="meta">Оплачено</span><span class="num">${money(paid)} <small>з ${money(bud.total)} грн</small></span></div><span class="tag yellow">${bud.total ? Math.round((paid / bud.total) * 100) : 0}%</span></div>
      <div class="mt12"><${Bar} pct=${bud.total ? (paid / bud.total) * 100 : 0} /></div>
      ${nextP && html`<p class="meta mt12" style="color:#3A3A3A;line-height:1.45">Наступний платіж ${uah(nextP.amount)}: ${nextP.title.toLowerCase()}${nextP.due_on ? `, орієнтовно ${dateLong(nextP.due_on)}` : ''}.</p>`}
      ${bud.approved > 0 && html`<p class="meta mt4">У суму входять погоджені зміни: +${uah(bud.approved)}.</p>`}
    </div>`}

    ${(est.length > 0 || b.stages.some((s) => s.accepted_at)) && html`<div class="card mt8">
      <h2 class="h-card">Документи</h2>
      <div class="divider-list mt8">
        ${est.length > 0 && html`<a class="between" style="padding:10px 0;text-decoration:none;color:inherit" href=${`#/c/${token}/estimate`}><span class="txt grow">Кошторис<br /><span class="meta">${uah(estimateTotal(est))} · можна зберегти в PDF</span></span><${Icon} name="next" size=${16} /></a>`}
        ${b.stages.filter((s) => s.accepted_at).map((s) => html`<a class="between" style="padding:10px 0;text-decoration:none;color:inherit" href=${`#/c/${token}/act/${s.id}`}><span class="txt grow">Акт: ${s.name.toLowerCase()}<br /><span class="meta">прийнято ${dateLong(s.accepted_at)}</span></span><${Icon} name="next" size=${16} /></a>`)}
      </div>
    </div>`}

    ${openDefects.length > 0 && html`<div class="card mt8"><h2 class="h-card">Доробки</h2><div class="divider-list mt8">${openDefects.map((d) => html`<div style="padding:10px 0"><span class="txt">${d.title}</span><br /><span class="meta">${d.due_on ? (d.due_on < isoDay() ? `строк був ${dateLong(d.due_on)}, ще в роботі` : `виправимо до ${dateLong(d.due_on)}`) : 'у роботі'}${d.source === 'client' ? ' · ваше зауваження' : ''}</span></div>`)}</div></div>`}

    ${done && html`<${ReviewCard} b=${b} token=${token} />`}

    <div class="card mt8">
      <div class="between"><h2 class="h-card">Етапи</h2><span class="meta">${doneCount(b.stages)} з ${b.stages.length} готово</span></div>
      <div class="stack mt12" style="gap:2px">${(allStages ? b.stages : b.stages.filter((s) => s.status !== 'done').slice(0, 3)).map((s) => html`<div class="center-row" style="min-height:36px">
        <span class="stage-mark" style=${`width:20px;height:20px;font-size:11px;background:${s.status === 'done' ? '#2F3237' : s.status === 'doing' ? 'var(--yellow)' : 'transparent'};color:${s.status === 'done' ? '#fff' : '#000'};border:${s.status === 'todo' ? '2px solid #C9C8C3' : 0}`}>${s.status === 'done' ? '✓' : ''}</span>
        <span class="grow txt" style=${s.status === 'todo' ? 'color:#6B6B6B' : 'font-weight:600'}>${s.name}${s.accepted_at ? html` <span class="meta">· прийнято</span>` : ''}</span><span class="meta">${range(s.starts_on, s.ends_on)}</span></div>`)}</div>
      <button class="meta mt8" style="font-weight:600;color:#2F3237" onClick=${() => setAllStages(!allStages)}>${allStages ? 'Згорнути' : 'Показати всі етапи'}</button>
    </div>

    ${b.reports.length > 1 && html`<div class="card mt8"><h2 class="h-card">Попередні звіти</h2><div class="divider-list mt8">${b.reports.slice(1, 8).map((r) => html`<div style="padding:10px 0"><span class="strong" style="font-size:13px">${dateLong(r.date)}</span><p class="meta mt4" style="color:#3A3A3A">${r.done.join(' ')}</p></div>`)}</div></div>`}

    ${b.changes.filter((c) => c.status !== 'pending').length > 0 && html`<div class="card mt8"><h2 class="h-card">Журнал змін</h2><div class="divider-list mt8">${b.changes.filter((c) => c.status !== 'pending').map((c) => html`<div class="between" style="padding:10px 0"><span class="txt grow">№${c.number} ${c.title}<br /><span class="meta">${c.status === 'approved' ? 'погоджено' : 'відхилено'} ${c.decided_at ? when(c.decided_at) : ''}</span></span><span class="strong">${c.status === 'approved' ? '+' : ''}${uah(c.amount)}</span></div>`)}</div></div>`}

    </div></div>
    <p class="meta mt24" style="text-align:center">«${b.company.name}»${b.company.phone ? ` · ${b.company.phone}` : ''}<br />Сторінку створено в Styna</p>

    ${view && html`<${Viewer} items=${view.items} index=${view.i} onClose=${() => setView(null)} />`}
    <${AskSheet} c=${ask} foreman=${foreman} onClose=${() => setAsk(null)} onReject=${(c, t) => decide(c, 'reject', t)} />
    ${accept && html`<${AcceptSheet} s=${accept} token=${token} onClose=${() => setAccept(null)} />`}
    ${defect && html`<${DefectSheet} s=${defect} token=${token} onClose=${() => setDefect(null)} />`}
  </div>`;
}

function AcceptSheet({ s, token, onClose }) {
  const [note, setNote] = useState('');
  const go = async () => { await mutate(() => api.clientAcceptStage(token, s.id, note.trim()), `Етап «${s.name}» прийнято`); onClose(); };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${`Прийняти «${s.name}»`} light=${true}>
    <div class="stack g12">
      <p class="txt">Підтверджуєте, що етап виконано і зауважень немає. Бригада отримає підтвердження, а у вас зʼявиться акт прийому.</p>
      ${(s.checklist || []).length > 0 && html`<div class="card" style="background:var(--concrete)"><span class="strong">Бригада перевірила</span>${s.checklist.map((c) => html`<p class="txt mt4">${c.done ? '✓' : '○'} ${c.text}</p>`)}</div>`}
      <${Field} label="Коментар, якщо хочете"><input class="input" value=${note} onInput=${(e) => setNote(e.target.value)} placeholder="Дякую, усе чисто" /><//>
      <button class="btn btn-black block" onClick=${go}>Приймаю етап</button>
    </div>
  <//>`;
}

function DefectSheet({ s, token, onClose }) {
  const [t, setT] = useState('');
  const go = async () => { if (!t.trim()) return; await mutate(() => api.clientReportDefect(token, t.trim(), s?.id || null), 'Зауваження передано прорабу'); onClose(); };
  return html`<${Sheet} open=${true} onClose=${onClose} title="Що потрібно виправити?" light=${true}>
    <div class="stack g12">
      <${Field} label=${s ? `Етап «${s.name}»` : 'Опис'}><textarea class="textarea" value=${t} onInput=${(e) => setT(e.target.value)} placeholder="Наприклад: біля вікна на стіні видно нерівність"></textarea><//>
      <p class="help">Прораб побачить зауваження, призначить майстра й строк. Етап можна буде прийняти після виправлення.</p>
      <button class="btn btn-black block" onClick=${go} disabled=${!t.trim()}>Надіслати зауваження</button>
    </div>
  <//>`;
}

function ReviewCard({ b, token }) {
  const r = b.object.review;
  const [rating, setRating] = useState(r?.rating || 0);
  const [text, setText] = useState(r?.text || '');
  const [pub, setPub] = useState(r ? !!r.public_ok : true);
  const [edit, setEdit] = useState(!r);
  const send = async () => { if (!rating) return; await mutate(() => api.clientReview(token, rating, text.trim(), pub), 'Дякуємо за відгук!'); setEdit(false); };
  if (!edit) return html`<div class="card mt8"><div class="between"><h2 class="h-card">Ваш відгук</h2><button class="meta" style="color:#2F3237;font-weight:600" onClick=${() => setEdit(true)}>Змінити</button></div><p class="mt8" style="font-size:20px;color:#E0A400">${'★'.repeat(r.rating)}<span style="color:#C9C8C3">${'★'.repeat(5 - r.rating)}</span></p>${r.text && html`<p class="txt mt4">${r.text}</p>`}<p class="meta mt4">${r.public_ok ? 'Можна показати в портфоліо бригади' : 'Лише для бригади'}</p></div>`;
  return html`<div class="card mt8">
    <h2 class="h-card">Як вам ремонт?</h2>
    <p class="meta mt4">Оцінка допоможе «${b.company.name}» стати кращими, а іншим людям вибрати бригаду.</p>
    <div class="stars mt12" role="radiogroup" aria-label="Оцінка">${[1, 2, 3, 4, 5].map((n) => html`<button role="radio" aria-checked=${rating === n} aria-label=${`${n} з 5`} class=${n <= rating ? 'on' : ''} onClick=${() => setRating(n)}>★</button>`)}</div>
    <textarea class="textarea mt12" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="Що сподобалось, що можна покращити"></textarea>
    <label class="center-row mt12" style="gap:10px;font-size:13px"><input type="checkbox" checked=${pub} onChange=${(e) => setPub(e.target.checked)} /> Можна показати мій ремонт і відгук у портфоліо бригади (без адреси й прізвища)</label>
    <button class="btn btn-black block mt12" onClick=${send} disabled=${!rating}>Надіслати відгук</button>
  </div>`;
}

function AskSheet({ c, foreman, onClose, onReject }) {
  const [t, setT] = useState('');
  if (!c) return null;
  const link = foreman?.telegram_username ? telegramChat(foreman.telegram_username) : foreman?.phone ? `tel:${foreman.phone.replace(/\s/g, '')}` : null;
  return html`<${Sheet} open=${!!c} onClose=${onClose} title=${c.title} light=${true}>
    <div class="stack g12">
      <p class="txt">${c.description} Ціна: +${uah(c.amount)}.</p>
      ${link && html`<a class="btn btn-black block" href=${link} target="_blank" rel="noopener"><${Icon} name=${foreman.telegram_username ? 'telegram' : 'phone'} size=${16} /> ${foreman.telegram_username ? `Написати ${dative(foreman.full_name)} в Telegram` : `Подзвонити ${dative(foreman.full_name)}`}</a>`}
      <${Field} label="Або відмовитись від зміни з коментарем"><textarea class="textarea" value=${t} onInput=${(e) => setT(e.target.value)} placeholder="Наприклад: давайте без сітки, просто зашпаклюйте"></textarea><//>
      <button class="btn btn-ghost block" onClick=${() => { onReject(c, t); onClose(); }}>Не погоджую</button>
    </div>
  <//>`;
}
