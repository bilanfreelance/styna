// Звіт дня для клієнта (макет 5): з фото й записів за день
import { html, useState, useEffect } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { addr } from '../data/derive.js';
import { Top, Media, Voice, Loading, ErrorBox, Empty } from '../ui/kit.js';
import { isoDay, dateLong, addDays, time, dative, firstName, nWord, uah } from '../lib/format.js';
import { telegramShare, appUrl } from '../lib/share.js';

// Чернетка без AI: речення з «Завтра…» йдуть у план, решта — у зроблене
export function draftFromEntries(entries) {
  const done = [], next = [];
  for (const e of entries) {
    const t = (e.text || e.transcript || '').trim();
    if (!t) continue;
    const parts = t.split(/(?<=[.!?])\s+/);
    const head = t.includes(':') ? t.split(':')[0] + ': ' : '';
    const d = parts.filter((p) => !/^завтра/i.test(p)).join(' ').trim();
    const n = parts.filter((p) => /^завтра/i.test(p)).map((p) => p.replace(/^завтра[,:]?\s*/i, ''));
    if (d) done.push(d);
    n.forEach((x) => next.push((head && !x.includes(':') ? head : '') + x.charAt(0).toUpperCase() + x.slice(1)));
  }
  return { done: [...new Set(done)], next: [...new Set(next)] };
}

export function Report({ id, query = {} }) {
  const date = query.date || isoDay();
  const { data: b, error } = useData(() => api.objectBundle(id), [id]);
  const [r, setR] = useState(null);
  const [ai, setAi] = useState('');
  useEffect(() => {
    if (!b || r) return;
    const ex = b.reports.find((x) => x.date === date);
    const day = b.entries.filter((e) => isoDay(e.created_at) === date).sort((a, c) => a.created_at.localeCompare(c.created_at));
    const photos = day.flatMap((e) => e.media_ids.filter((m) => !(b.media[m]?.mime || '').startsWith('audio')));
    if (ex) setR({ ...ex });
    else { const d = draftFromEntries(day); setR({ object_id: id, date, done: d.done, next: d.next, media_ids: photos.slice(0, 4), status: 'draft', counts: { photos: photos.length, voices: day.filter((e) => e.kind === 'voice').length, messages: day.length } }); }
  }, [b]);
  if (error && !b) return html`<${ErrorBox} error=${error} />`;
  if (!b || !r) return html`<${Loading} />`;

  const o = b.object;
  const day = b.entries.filter((e) => isoDay(e.created_at) === date);
  const photos = day.flatMap((e) => e.media_ids.filter((m) => !(b.media[m]?.mime || '').startsWith('audio')));
  const voiceE = day.find((e) => e.kind === 'voice');
  const voiceM = voiceE?.media_ids.map((m) => b.media[m]).find((m) => (m?.mime || '').startsWith('audio'));
  const pending = b.changes.filter((c) => c.status === 'pending');
  const clientName = b.client?.full_name || '';
  const sent = r.status === 'sent';

  const toggle = (mid) => setR({ ...r, media_ids: r.media_ids.includes(mid) ? r.media_ids.filter((x) => x !== mid) : [...r.media_ids, mid] });
  const editLine = (k, i, v) => { const a = [...r[k]]; a[i] = v; setR({ ...r, [k]: a }); };
  const delLine = (k, i) => setR({ ...r, [k]: r[k].filter((_, j) => j !== i) });
  const addLine = (k) => setR({ ...r, [k]: [...r[k], ''] });
  const clean = (x) => ({ ...x, done: x.done.map((s) => s.trim()).filter(Boolean), next: x.next.map((s) => s.trim()).filter(Boolean), needs: pending.map((c) => `${c.title}: +${uah(c.amount)}${c.extra_days ? `, плюс ${nWord(c.extra_days, ['день', 'дні', 'днів'])}` : ''}`) });
  const saveDraft = () => mutate(() => api.saveReport(clean(r)), 'Чернетку збережено');
  const send = async () => {
    if (!r.done.filter((s) => s.trim()).length) { toast('Додайте хоча б один пункт у «Зроблено»'); return; }
    const row = { ...clean(r), status: 'sent', sent_at: new Date().toISOString() };
    await mutate(() => api.saveReport(row), `Звіт збережено для ${clientName ? dative(clientName) : 'клієнта'}`);
    setR(row);
    const text = [`${clientName ? firstName(clientName) + ', ' : ''}звіт за ${dateLong(date)}, ${addr(o)}:`, ...row.done.map((s) => `✓ ${s}`), ...(row.next.length ? [`Далі: ${row.next.join('; ')}`] : []), ...(row.needs.length ? [`Потрібне ваше рішення: ${row.needs.join('; ')}`] : []), 'Фото й деталі:'].join('\n');
    telegramShare(text, appUrl(`/c/${o.client_token}`));
  };
  const runAI = async () => {
    setAi('…');
    const res = await api.draftReportAI(id, date);
    if (res.ok) { setR({ ...r, done: res.done || r.done, next: res.next || r.next }); setAi(''); }
    else setAi(res.reason);
  };

  return html`<div class="screen no-nav">
    <${Top} title=${`Звіт дня · ${dateLong(date)}`} sub=${addr(o)} backTo=${`/o/${id}`} />

    <div class="card mt12">
      <div class="center-row">
        <span class="icon-btn yellow"><${Icon} name=${o.telegram_chat_title ? 'telegram' : 'list'} /></span>
        <div class="grow stack" style="gap:3px"><span class="strong" style="font-size:14px">${o.telegram_chat_title ? `Telegram-чат «${o.telegram_chat_title}»` : 'Записи з обʼєкта за день'}</span><span class="meta">${nWord(photos.length, ['фото', 'фото', 'фото'])} · ${nWord(day.filter((e) => e.kind === 'voice').length, ['голосове', 'голосові', 'голосових'])} · ${nWord(day.length, ['запис', 'записи', 'записів'])}</span></div>
      </div>
      ${voiceE && html`<div class="mt12"><${Voice} m=${voiceM} duration=${voiceE.duration} who=${firstName(voiceE.author_name)} /></div>`}
    </div>

    ${day.length === 0 && html`<div class="mt12"><${Empty}>За ${dateLong(date)} записів немає. Звіт можна скласти вручну або вибрати інший день.<div class="row-btns mt12" style="justify-content:center"><a class="btn btn-ghost sm" href=${`#/o/${id}/report?date=${isoDay(addDays(date, -1))}`}>Попередній день</a></div><//></div>`}

    ${photos.length > 0 && html`
      <div class="between mt12"><span class="meta">Фото у звіт: торкніться, щоб прибрати чи додати</span><span class="strong" style="font-size:12px">${r.media_ids.length} з ${photos.length}</span></div>
      <div class="grid4 mt8">${photos.slice(0, 12).map((mid) => { const on = r.media_ids.includes(mid); return html`<${Media} m=${b.media[mid]} alt=${on ? 'Фото у звіті' : 'Фото не у звіті'} style=${`height:80px;box-shadow:${on ? '0 0 0 2px var(--yellow)' : 'none'};opacity:${on ? 1 : 0.45}`} onClick=${() => !sent && toggle(mid)}><span class="check" style=${`background:${on ? 'var(--yellow)' : 'rgba(0,0,0,.5)'}`}>${on ? '✓' : ''}</span><//>`; })}</div>`}

    <div class="card mt12">
      <div class="between" style="align-items:center"><h1 class="h-card">Звіт для клієнта</h1><span class="tag yellow">${sent ? `надіслано ${time(r.sent_at)}` : 'чернетка з записів дня'}</span></div>
      <${Lines} title="Зроблено" k="done" r=${r} sent=${sent} mark="✓" edit=${editLine} del=${delLine} add=${addLine} />
      <${Lines} title=${`Далі, ${dateLong(addDays(date, 1))}`} k="next" r=${r} sent=${sent} mark="→" edit=${editLine} del=${delLine} add=${addLine} />
      ${pending.length > 0 && html`<div class="note-alert mt16"><b>Потрібне погодження клієнта</b>${pending.map((c) => html`<p class="txt mt4">${c.title}: +${uah(c.amount)}${c.extra_days ? `, плюс ${nWord(c.extra_days, ['день', 'дні', 'днів'])}` : ''}.</p>`)}</div>`}
      ${!sent && html`<button class="btn btn-dark sm mt16" onClick=${runAI}><${Icon} name="sparkle" size=${14} /> ${ai === '…' ? 'Складаю…' : 'Скласти з AI'}</button>`}
      ${ai && ai !== '…' && html`<p class="help mt8">${ai}</p>`}
    </div>

    ${sent
      ? html`<a class="btn btn-white block md mt12" href=${`#/c/${o.client_token}`}>Подивитись, як бачить ${clientName ? firstName(clientName) : 'клієнт'}</a>
        <button class="btn btn-ghost block mt8" onClick=${() => setR({ ...r, status: 'draft' })}>Виправити звіт</button>`
      : html`<div class="row-btns mt12"><button class="btn btn-ghost md grow" onClick=${saveDraft}>Зберегти</button><button class="btn btn-yellow md" style="flex:2" onClick=${send}>Надіслати ${clientName ? dative(clientName) : 'клієнту'}</button></div>`}
  </div>`;
}

function Lines({ title, k, r, sent, mark, edit, del, add }) {
  return html`<div class="meta mt16">${title}</div>
    <div class="stack mt8">
      ${r[k].map((s, i) => html`<div class="center-row" style="align-items:flex-start;gap:10px">
        <span style=${`color:${mark === '✓' ? 'var(--yellow)' : 'var(--grey)'};font-size:13px;font-weight:800;width:14px;padding-top:${sent ? 0 : 12}px`}>${mark}</span>
        ${sent ? html`<span class="txt grow">${s}</span>` : html`<textarea class="textarea grow" style="min-height:48px;font-size:13px" value=${s} onInput=${(e) => edit(k, i, e.target.value)} aria-label=${title}></textarea><button class="icon-btn" style="width:36px;height:36px;margin-top:6px" aria-label="Прибрати пункт" onClick=${() => del(k, i)}><${Icon} name="x" size=${14} /></button>`}
      </div>`)}
      ${!sent && html`<button class="meta" style="text-align:left;color:var(--yellow)" onClick=${() => add(k)}>+ додати пункт</button>`}
    </div>`;
}
