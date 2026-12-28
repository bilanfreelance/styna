// Нижнє меню (на компʼютері — ліва колонка)
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { navigate } from '../lib/router.js';
import { Sheet } from './kit.js';
import { Logo } from '../lib/icons.js';

export function Nav({ path, role }) {
  const [plus, setPlus] = useState(false);
  const worker = role === 'worker';
  const items = worker
    ? [{ to: '/', icon: 'home', label: 'Сьогодні' }, { to: '/map', icon: 'map', label: 'Мапа' }, { plus: true }, { to: '/objects', icon: 'building', label: 'Обʼєкти' }, { to: '/settings', icon: 'settings', label: 'Профіль' }]
    : [{ to: '/', icon: 'home', label: 'Головна' }, { to: '/map', icon: 'map', label: 'Мапа' }, { plus: true }, { to: '/objects', icon: 'building', label: 'Обʼєкти' }, { to: '/assistant', icon: 'sparkle', label: 'Помічник' }];
  const active = (to) => (to === '/' ? path === '/' : path.startsWith(to) || (to === '/objects' && path.startsWith('/o/')));
  // На компʼютері бічне меню має ще гарантію й профіль
  const extra = worker ? [] : [{ to: '/team', icon: 'team', label: 'Команда' }, { to: '/warranty', icon: 'shield', label: 'Гарантія' }, { to: '/settings', icon: 'settings', label: 'Профіль' }];
  const link = (it, cls = '') => html`<a href=${'#' + it.to} class=${`${active(it.to) ? 'on' : ''} ${cls}`} aria-label=${it.label} aria-current=${active(it.to) ? 'page' : undefined}><${Icon} name=${it.icon} /><span class="lbl">${it.label}</span></a>`;
  return html`
    <nav class="nav" aria-label="Головне меню">
      <a class="nav-brand" href="#/" aria-label="Styna, на головну"><${Logo} size=${36} /><span class="lbl">Styna</span></a>
      ${items.map((it) => it.plus
        ? html`<button class="plus" aria-label="Додати" onClick=${() => setPlus(true)}><${Icon} name="plus" stroke=${2.2} /><span class="lbl">Додати</span></button>`
        : link(it))}
      ${extra.map((it) => link(it, 'desk-only'))}
    </nav>
    <${Sheet} open=${plus} onClose=${() => setPlus(false)} title="Що додати?">
      <div class="stack">
        ${!worker && html`<button class="list-row" onClick=${() => { setPlus(false); navigate('/objects/new'); }}><span class="icon-btn yellow"><${Icon} name="building" /></span><span class="grow"><span class="row-title">Новий обʼєкт</span><br /><span class="meta">Адреса, клієнт, мітка на мапі, етапи за шаблоном</span></span></button>`}
        <button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=entry'); }}><span class="icon-btn"><${Icon} name="camera" /></span><span class="grow"><span class="row-title">Фото чи голосове в стрічку</span><br /><span class="meta">Виберіть обʼєкт, далі кімнату й етап</span></span></button>
        ${!worker && html`<button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=estimate'); }}><span class="icon-btn"><${Icon} name="doc" /></span><span class="grow"><span class="row-title">Кошторис</span><br /><span class="meta">Роботи й матеріали рядками, PDF для клієнта</span></span></button>`}
        <button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=defect'); }}><span class="icon-btn"><${Icon} name="flag" /></span><span class="grow"><span class="row-title">Дефект чи доробка</span><br /><span class="meta">Фото проблеми, хто виправляє і до коли</span></span></button>
        <button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=materials'); }}><span class="icon-btn"><${Icon} name="list" /></span><span class="grow"><span class="row-title">Заявка на матеріали</span><br /><span class="meta">Що купити й до коли, прораб погоджує</span></span></button>
        ${!worker && html`<button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=change'); }}><span class="icon-btn"><${Icon} name="money" /></span><span class="grow"><span class="row-title">Зміна для погодження</span><br /><span class="meta">Додаткова робота з ціною: клієнт погоджує одним натиском</span></span></button>`}
      </div>
    <//>`;
}
