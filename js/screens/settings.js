// Налаштування: профіль, компанія, публічна мапа, Telegram, демо
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { setSession, useSession } from '../data/session.js';
import { IS_DEMO, HAS_BACKEND, setDemoMode, CONFIG } from '../config.js';
import { Top, Field, Toggle, Avatar, Loading } from '../ui/kit.js';
import { copy } from '../lib/share.js';
import { navigate } from '../lib/router.js';
import { ROLES } from '../data/domain.js';

export const APP_VERSION = '2.0.0';

export function Settings() {
  const s = useSession();
  const { data: ov } = useData(() => api.overview(), []);
  const [co, setCo] = useState(null);
  if (!ov) return html`<${Loading} />`;
  const c = co || ov.company;
  const owner = s.member.role === 'owner';
  const base = (location.origin + location.pathname).replace(/index\.html$/, '');
  const leadUrl = ov.company.lead_token ? `${base}#/lead/${ov.company.lead_token}` : '';
  const leadEmbed = leadUrl ? `<iframe src="${leadUrl}" style="width:100%;height:760px;border:0;border-radius:24px" loading="lazy" title="Заявка на замір"></iframe>` : '';
  const embed = `<iframe src="${base}public-map.html?c=${ov.company.id}${ov.company.lead_token ? `&l=${ov.company.lead_token}` : ''}" style="width:100%;height:560px;border:0;border-radius:24px" loading="lazy" title="Наші обʼєкти"></iframe>`;
  const saveCo = () => mutate(() => api.updateCompany({ name: c.name, city: c.city, phone: c.phone, telegram_username: (c.telegram_username || '').replace(/^@/, ''), about: c.about, public_map: c.public_map }), 'Збережено');

  return html`<div class="screen">
    <${Top} title="Налаштування" backTo="/" />
    <div class="card mt16 center-row"><${Avatar} name=${s.member.full_name} /><div class="grow stack" style="gap:2px"><span class="row-title">${s.member.full_name}</span><span class="meta">${ROLES[s.member.role].label} · ${s.member.email || s.user?.email || ''}</span></div></div>

    ${s.member.role !== 'worker' && html`<div class="grid2 mt8 mob-only"><a class="list-row" href="#/team"><span class="row-title grow">Команда</span></a><a class="list-row" href="#/warranty"><span class="row-title grow">Гарантія</span></a></div>`}
    ${IS_DEMO && html`<div class="card mt8">
      <span class="h-sub">Демо: подивитися як</span>
      <p class="help mt4">Дані вигадані й зберігаються лише в цьому браузері.</p>
      <div class="chips wrap mt12">${[['owner', 'Власник'], ['foreman', 'Прораб'], ['worker', 'Майстер']].map(([r, l]) => html`<button class=${`chip sm${s.member.role === r ? ' on' : ''}`} onClick=${async () => { setSession(await api.signInDemo(r)); navigate('/', { replace: true }); }}>${l}</button>`)}
        <a class="chip sm" href="#/c/demo-kravchuka">Клієнт</a><a class="chip sm" href="#/p/demo-hlushets">Паспорт</a></div>
      <button class="btn btn-ghost sm mt12" onClick=${async () => { if (confirm('Скинути демо-дані до початкових?')) { await api.resetDemo(); location.reload(); } }}>Скинути демо-дані</button>
      ${HAS_BACKEND && html`<button class="btn btn-white sm mt12" style="margin-left:8px" onClick=${() => setDemoMode(false)}>Перейти до справжнього входу</button>`}
    </div>`}

    ${owner && html`<div class="card mt8 stack g12">
      <span class="h-sub">Компанія</span>
      <div class="form-grid"><${Field} label="Назва"><input class="input" value=${c.name} onInput=${(e) => setCo({ ...c, name: e.target.value })} /><//><${Field} label="Місто"><input class="input" value=${c.city} onInput=${(e) => setCo({ ...c, city: e.target.value })} /><//></div>
      <div class="form-grid"><${Field} label="Телефон для клієнтів"><input class="input" value=${c.phone} onInput=${(e) => setCo({ ...c, phone: e.target.value })} /><//><${Field} label="Telegram компанії"><input class="input" value=${c.telegram_username} onInput=${(e) => setCo({ ...c, telegram_username: e.target.value })} placeholder="@username" /><//></div>
      <${Field} label="Чим займаєтесь (для сторінки клієнта)"><input class="input" value=${c.about} onInput=${(e) => setCo({ ...c, about: e.target.value })} placeholder="ремонти квартир і будинків" /><//>
      <${Toggle} checked=${c.public_map} onChange=${(v) => setCo({ ...c, public_map: v })} label="Публічна мапа виконаних обʼєктів" help="Для сайту компанії: район, тип, площа й фото до/після. Без адрес і імен." />
      ${c.public_map && html`<div class="field"><span>Код для вставки на сайт</span><div class="code">${embed}</div><div class="row-btns"><button class="btn btn-dark sm" onClick=${async () => { await copy(embed); toast('Код скопійовано'); }}><${Icon} name="copy" size=${14} /> Копіювати код</button><a class="btn btn-ghost sm" href=${`public-map.html?c=${ov.company.id}${IS_DEMO ? '&demo=1' : ''}`} target="_blank" rel="noopener">Подивитися</a></div><span class="help">На мапі зʼявляються здані обʼєкти, де ввімкнено «Показати на мапі виконаних робіт» або клієнт сам дав згоду у відгуку. Відгуки з оцінкою показуються під фото.</span></div>`}
      ${leadUrl && html`<div class="field"><span>Форма заявки на замір</span><p class="help">Поставте посилання на сайт, в Instagram чи Google-картку. Заявка одразу стає обʼєктом зі статусом «Замір» і міткою на мапі.</p><div class="code">${leadUrl}</div><div class="row-btns"><button class="btn btn-dark sm" onClick=${async () => { await copy(leadUrl); toast('Посилання скопійовано'); }}><${Icon} name="copy" size=${14} /> Посилання</button><button class="btn btn-dark sm" onClick=${async () => { await copy(leadEmbed); toast('Код скопійовано'); }}><${Icon} name="copy" size=${14} /> Код для сайту</button><a class="btn btn-ghost sm" href=${`#/lead/${ov.company.lead_token}`}>Подивитися</a></div></div>`}
      <button class="btn btn-yellow block" onClick=${saveCo}>Зберегти</button>
    </div>`}

    <div class="card mt8">
      <span class="h-sub">Telegram-бот</span>
      ${CONFIG.TELEGRAM_BOT
        ? html`<p class="txt txt2 mt8">Бот @${CONFIG.TELEGRAM_BOT} підключено. Додайте його в чат бригади й напишіть код обʼєкта з вкладки «Інфо».</p>`
        : html`<p class="txt txt2 mt8">Ще не підключено. Бот забиратиме фото, відео й голосові з чатів бригад і розкладатиме по обʼєктах. Потрібен токен бота від @BotFather.</p>`}
    </div>

    <button class="btn btn-ghost block mt16" onClick=${async () => { sessionStorage.setItem('styna:signed-out', '1'); await api.signOut(); setSession(null); navigate('/', { replace: true }); }}><${Icon} name="logout" size=${16} /> Вийти</button>
    <p class="meta mt16" style="text-align:center">Styna ${APP_VERSION}${IS_DEMO ? ' · демо-режим' : ''}</p>
  </div>`;
}
