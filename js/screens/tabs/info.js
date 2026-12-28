// Інфо: адреса, клієнт, команда, посилання для клієнта, Telegram-чат, здача й паспорт
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate, toast } from '../../data/api.js';
import { CONFIG } from '../../config.js';
import { addr } from '../../data/derive.js';
import { Field, Sheet, Avatar } from '../../ui/kit.js';
import { telegramShare, appUrl, copy, mapsLink, telegramChat } from '../../lib/share.js';
import { dateLong, dateNum, isoDay, firstName, nWord, uah } from '../../lib/format.js';
import { warrantyLeft, stageBlocked } from '../../data/domain.js';

export function InfoTab({ b, manager }) {
  const o = b.object;
  const [handover, setHandover] = useState(false);
  const clientLink = appUrl(`/c/${o.client_token}`);
  const passLink = appUrl(`/p/${o.client_token}`);
  const done = ['handed_over', 'warranty'].includes(o.status);
  const wl = warrantyLeft(o);

  return html`
    <div class="card">
      <div class="between"><span class="h-sub">${addr(o)}, ${o.city}</span>${manager && html`<a class="btn btn-ghost xs" href=${`#/o/${o.id}/edit`}><${Icon} name="edit" size=${14} /> Змінити</a>`}</div>
      ${o.entrance && html`<p class="txt txt2 mt8">${o.entrance}</p>`}
      ${o.door_code && html`<p class="txt mt4">Код домофону: <b>${o.door_code}</b></p>`}
      ${o.notes && html`<p class="txt txt2 mt8">${o.notes}</p>`}
      <a class="btn btn-dark sm mt12" href=${mapsLink(o.lat, o.lng, addr(o) + ', ' + o.city)} target="_blank" rel="noopener"><${Icon} name="nav" size=${14} /> Маршрут у Google Maps</a>
    </div>

    ${b.client && html`<div class="card mt8">
      <span class="meta">Клієнт</span>
      <div class="row-title mt4">${b.client.full_name}</div>
      <div class="row-btns mt12" style="flex-wrap:wrap">
        ${b.client.phone && html`<a class="btn btn-dark sm" href=${`tel:${b.client.phone.replace(/\s/g, '')}`}><${Icon} name="phone" size=${14} /> ${b.client.phone}</a>`}
        ${b.client.telegram_username && html`<a class="btn btn-dark sm" href=${telegramChat(b.client.telegram_username)} target="_blank" rel="noopener"><${Icon} name="telegram" size=${14} /> Telegram</a>`}
      </div>
    </div>`}

    ${manager && html`<div class="card mt8">
      <span class="h-sub">${done ? 'Паспорт ремонту для клієнта' : 'Сторінка ремонту для клієнта'}</span>
      <p class="help mt4">${done ? 'Фото прихованих робіт, план з мітками, матеріали, гарантія і кнопка «Викликати майстра». Без входу й пароля.' : 'Клієнт бачить хід робіт, звіти, оплати і погоджує зміни. Без входу й пароля: посилання секретне, не публікуйте його.'}</p>
      <div class="row-btns mt12" style="flex-wrap:wrap">
        <button class="btn btn-yellow sm" onClick=${() => telegramShare(done ? `${b.client ? firstName(b.client.full_name) + ', ' : ''}паспорт вашого ремонту: схеми прихованих робіт, матеріали й гарантія. Збережіть посилання:` : `${b.client ? firstName(b.client.full_name) + ', ' : ''}тут видно хід вашого ремонту, звіти й оплати:`, done ? passLink : clientLink)}><${Icon} name="send" size=${14} /> Надіслати в Telegram</button>
        <button class="btn btn-dark sm" onClick=${async () => { await copy(done ? passLink : clientLink); toast('Посилання скопійовано'); }}><${Icon} name="copy" size=${14} /> Копіювати</button>
        <a class="btn btn-ghost sm" href=${done ? `#/p/${o.client_token}` : `#/c/${o.client_token}`}><${Icon} name="eye" size=${14} /> Як бачить клієнт</a>
      </div>
    </div>`}

    <div class="card mt8">
      <span class="h-sub">Telegram-чат обʼєкта</span>
      ${o.telegram_chat_title || o.telegram_chat_id
        ? html`<p class="txt mt8">Підключено: «${o.telegram_chat_title || 'чат бригади'}». Фото, відео й голосові з чату потрапляють у стрічку.</p>`
        : CONFIG.TELEGRAM_BOT
          ? html`<p class="txt txt2 mt8">1. Додайте <b>@${CONFIG.TELEGRAM_BOT}</b> у чат бригади цього обʼєкта.<br />2. Напишіть у чат: <b>/bind ${o.tg_bind_code || '······'}</b></p>`
          : html`<p class="txt txt2 mt8">Бот ще не підключено. Коли буде токен бота, бригада скидатиме фото й голосові в звичайний Telegram-чат, а вони самі розкладатимуться в стрічку цього обʼєкта.</p><p class="help mt8">Поки фото можна додавати через кнопку «Додати фото чи голосове».</p>`}
    </div>

    <div class="card mt8">
      <span class="h-sub">Команда</span>
      <div class="stack mt12">
        ${b.foreman && html`<div class="center-row"><${Avatar} name=${b.foreman.full_name} sm /><span class="grow txt">${b.foreman.full_name}</span><span class="meta">прораб</span></div>`}
        ${b.workers.map((w) => html`<div class="center-row"><${Avatar} name=${w.full_name} sm grey /><span class="grow txt">${w.full_name}</span><span class="meta">${w.trade}</span></div>`)}
        ${b.workers.length === 0 && html`<span class="help">Майстрів не призначено.</span>`}
      </div>
    </div>

    ${manager && html`<${PassportData} b=${b} />`}

    ${manager && html`<div class="card mt8">
      <span class="h-sub">Стан обʼєкта</span>
      ${o.status === 'lead' && html`<button class="btn btn-white block mt12" onClick=${() => mutate(() => api.saveObject({ id: o.id, status: 'estimate' }), 'Переведено в «Кошторис»')}>Замір зроблено → кошторис</button>`}
      ${(o.status === 'lead' || o.status === 'estimate') && html`<button class="btn btn-yellow block mt12" onClick=${() => mutate(() => api.saveObject({ id: o.id, status: 'in_progress', start_date: o.start_date || isoDay() }), 'Роботи почато')}>Почати роботи</button>`}
      ${o.status === 'in_progress' && html`<button class="btn btn-yellow block mt12" onClick=${() => setHandover(true)}><${Icon} name="shield" size=${16} /> Здати обʼєкт і відкрити паспорт</button>`}
      ${done && html`<p class="txt txt2 mt8">Здано ${dateLong(o.handed_over_at)}. Гарантія до ${dateNum(wl.end)} (${o.warranty_months} міс.): ${o.warranty_scope}.</p>`}
    </div>`}

    <${HandoverSheet} open=${handover} b=${b} onClose=${() => setHandover(false)} />`;
}

function PassportData({ b }) {
  const [m, setM] = useState({ name: '', where_used: '', batch: '', spare: '' });
  const [r, setR] = useState({ due_on: '', text: '' });
  const o = b.object;
  return html`<div class="card mt8">
    <span class="h-sub">Дані для паспорта ремонту</span>
    <p class="help mt4">Матеріали з партіями й запасом та сервісні нагадування бачить клієнт після здачі.</p>
    <div class="divider-list mt12">${b.materials.map((x) => html`<div class="center-row" style="padding:10px 0"><div class="grow stack" style="gap:2px"><span class="strong" style="font-size:14px">${x.name}</span><span class="meta">${[x.where_used, x.batch, x.spare].filter(Boolean).join(' · ')}</span></div><button class="icon-btn" style="width:36px;height:36px" aria-label=${`Видалити ${x.name}`} onClick=${() => mutate(() => api.deleteMaterial(x.id))}><${Icon} name="trash" size=${16} /></button></div>`)}</div>
    <div class="stack mt12">
      <input class="input" value=${m.name} onInput=${(e) => setM({ ...m, name: e.target.value })} placeholder="Матеріал: Затирка Ceresit CE 40, колір 07" aria-label="Назва матеріалу" />
      <div class="form-grid"><input class="input" value=${m.where_used} onInput=${(e) => setM({ ...m, where_used: e.target.value })} placeholder="Де: санвузол" aria-label="Де використано" /><input class="input" value=${m.batch} onInput=${(e) => setM({ ...m, batch: e.target.value })} placeholder="Партія" aria-label="Партія" /></div>
      <input class="input" value=${m.spare} onInput=${(e) => setM({ ...m, spare: e.target.value })} placeholder="Запас: 2 уп. на балконі" aria-label="Запас" />
      <button class="btn btn-dark sm" onClick=${async () => { if (!m.name.trim()) return; await mutate(() => api.saveMaterial({ ...m, object_id: o.id }), 'Матеріал додано'); setM({ name: '', where_used: '', batch: '', spare: '' }); }}><${Icon} name="plus" size=${14} /> Додати матеріал</button>
    </div>
    <div class="divider-list mt16">${b.reminders.map((x) => html`<div class="center-row" style="padding:10px 0"><span class="grow txt">${dateLong(x.due_on)} ${new Date(x.due_on).getFullYear()}: ${x.text}</span><button class="icon-btn" style="width:36px;height:36px" aria-label="Видалити нагадування" onClick=${() => mutate(() => api.deleteReminder(x.id))}><${Icon} name="trash" size=${16} /></button></div>`)}</div>
    <div class="form-grid mt12" style="grid-template-columns:150px 1fr"><input class="input" type="date" value=${r.due_on} onInput=${(e) => setR({ ...r, due_on: e.target.value })} aria-label="Дата нагадування" /><input class="input" value=${r.text} onInput=${(e) => setR({ ...r, text: e.target.value })} placeholder="перевірити шви в душовій" aria-label="Текст нагадування" /></div>
    <button class="btn btn-dark sm mt8" onClick=${async () => { if (!r.due_on || !r.text.trim()) return; await mutate(() => api.saveReminder({ ...r, object_id: o.id }), 'Нагадування додано'); setR({ due_on: '', text: '' }); }}><${Icon} name="plus" size=${14} /> Додати сервісне нагадування</button>
  </div>`;
}

function HandoverSheet({ open, b, onClose }) {
  const o = b.object;
  const [f, setF] = useState({ handed_over_at: isoDay(), warranty_months: o.warranty_months || 24, warranty_scope: o.warranty_scope || '' });
  if (!open) return null;
  const notDone = b.stages.filter((s) => s.status !== 'done');
  const missing = b.stages.map((s) => ({ s, bl: stageBlocked(s, b.entries) })).filter((x) => x.bl);
  const unpaid = (b.payments || []).filter((p) => p.status !== 'paid' && !p.retention);
  const unpaidSum = unpaid.reduce((a, p) => a + Number(p.amount || 0), 0);
  const pendingCh = (b.changes || []).filter((c) => c.status === 'pending');
  const openDef = (b.defects || []).filter((d) => d.status === 'open');
  const hiddenCount = b.entries.filter((e) => e.hidden_work).length;
  const go = async () => {
    await mutate(() => api.saveObject({ id: o.id, status: 'warranty', ...f, warranty_months: Number(f.warranty_months) || 24 }), 'Обʼєкт здано, паспорт відкрито');
    for (const s of notDone) await api.saveStage({ ...s, status: 'done', progress: 100 });
    // Сервісний огляд через рік: привід приїхати, перевірити й отримати рекомендацію
    if (!(b.reminders || []).length) {
      const d = new Date(f.handed_over_at || isoDay()); d.setFullYear(d.getFullYear() + 1);
      await api.saveReminder({ object_id: o.id, due_on: isoDay(d), text: 'зробити безкоштовний сервісний огляд: шви, силікон, змішувачі, двері' });
    }
    onClose();
  };
  return html`<${Sheet} open=${open} onClose=${onClose} title="Здати обʼєкт">
    <div class="stack g12">
      ${missing.length > 0 && html`<div class="note-alert"><b>Бракує фото прихованих робіт</b><p class="txt mt4">${missing.map((x) => `${x.s.name}: ${x.bl.have} з ${x.bl.need}`).join('; ')}. Без них паспорт буде неповним, тому здати обʼєкт поки не можна. Якщо фото зроблено поза застосунком, додайте їх у стрічку з позначкою «Приховані роботи» або змініть кількість потрібних фото в етапі.</p></div>`}
      ${unpaid.length > 0 && html`<div class="card"><b>Не сплачено ${uah(unpaidSum)}</b><p class="txt txt2 mt4">${unpaid.map((p) => p.title).join(', ')}. Здати можна, але нагадайте клієнту про оплату.</p></div>`}
      ${pendingCh.length > 0 && html`<div class="card"><b>Клієнт не відповів на ${nWord(pendingCh.length, ['зміну', 'зміни', 'змін'])}</b><p class="txt txt2 mt4">${pendingCh.map((c) => c.title).join(', ')}.</p></div>`}
      ${openDef.length > 0 && html`<div class="card"><b>Відкрито ${nWord(openDef.length, ['дефект', 'дефекти', 'дефектів'])}</b><p class="txt txt2 mt4">${openDef.map((d) => d.title).join(', ')}. Краще виправити до здачі, інакше клієнт побачить їх у доробках.</p></div>`}
      ${notDone.length > 0 && html`<div class="note-alert"><b>Не закрито ${nWord(notDone.length, ['етап', 'етапи', 'етапів'])}</b><p class="txt mt4">${notDone.map((s) => s.name).join(', ')}. Їх буде позначено виконаними.</p></div>`}
      <p class="txt txt2">У паспорт підуть ${nWord(hiddenCount, ['запис', 'записи', 'записів'])} про приховані роботи, план з мітками й ${nWord(b.materials.length, ['матеріал', 'матеріали', 'матеріалів'])}.</p>
      <${Field} label="Дата здачі"><input class="input" type="date" value=${f.handed_over_at} onInput=${(e) => setF({ ...f, handed_over_at: e.target.value })} /><//>
      <div class="form-grid" style="grid-template-columns:120px 1fr">
        <${Field} label="Гарантія, міс."><input class="input" type="number" min="0" value=${f.warranty_months} onInput=${(e) => setF({ ...f, warranty_months: e.target.value })} /><//>
        <${Field} label="Що покриває"><input class="input" value=${f.warranty_scope} onInput=${(e) => setF({ ...f, warranty_scope: e.target.value })} /><//>
      </div>
      <p class="help">Якщо строк гарантії не записано в договорі, за законом він становить 2 роки від приймання робіт.</p>
      <button class="btn btn-yellow block" onClick=${go} disabled=${missing.length > 0}>${missing.length ? 'Спочатку додайте фото прихованих робіт' : 'Здати й відкрити паспорт'}</button>
    </div>
  <//>`;
}
