// Нижнє меню (на компʼютері — ліва колонка)
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { navigate } from '../lib/router.js';
import { Sheet } from './kit.js';

export function Nav({ path, role }) {
  const [plus, setPlus] = useState(false);
  const worker = role === 'worker';
  const items = worker
    ? [{ to: '/', icon: 'home', label: 'Сьогодні' }, { to: '/map', icon: 'map', label: 'Мапа' }, { plus: true }, { to: '/objects', icon: 'building', label: 'Об\'єкти' }, { to: '/settings', icon: 'settings', label: 'Профіль' }]
    : [{ to: '/', icon: 'home', label: 'Головна' }, { to: '/map', icon: 'map', label: 'Мапа' }, { plus: true }, { to: '/objects', icon: 'building', label: 'Об\'єкти' }, { to: '/team', icon: 'team', label: 'Команда' }];
  const active = (to) => (to === '/' ? path === '/' : path.startsWith(to) || (to === '/objects' && path.startsWith('/o/')));
  return html`
    <nav class="nav" aria-label="Головне меню">
      ${items.map((it) => it.plus
        ? html`<button class="plus" aria-label="Додати" onClick=${() => setPlus(true)}><${Icon} name="plus" stroke=${2.2} /></button>`
        : html`<a href=${'#' + it.to} class=${active(it.to) ? 'on' : ''} aria-label=${it.label} aria-current=${active(it.to) ? 'page' : undefined}><${Icon} name=${it.icon} />${active(it.to) && html`<span>${it.label}</span>`}</a>`)}
    </nav>
    <${Sheet} open=${plus} onClose=${() => setPlus(false)} title="Що додати?">
      <div class="stack">
        ${!worker && html`<button class="list-row" onClick=${() => { setPlus(false); navigate('/objects/new'); }}><span class="icon-btn yellow"><${Icon} name="building" /></span><span class="grow"><span class="row-title">Новий обʼєкт</span><br /><span class="meta">Адреса, клієнт, мітка на мапі, етапи за шаблоном</span></span></button>`}
        <button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=entry'); }}><span class="icon-btn"><${Icon} name="camera" /></span><span class="grow"><span class="row-title">Фото чи голосове в стрічку</span><br /><span class="meta">Виберіть обʼєкт, далі кімнату й етап</span></span></button>
        ${!worker && html`<button class="list-row" onClick=${() => { setPlus(false); navigate('/objects?pick=change'); }}><span class="icon-btn"><${Icon} name="money" /></span><span class="grow"><span class="row-title">Зміна для погодження</span><br /><span class="meta">Додаткова робота з ціною: клієнт погоджує одним натиском</span></span></button>`}
      </div>
    <//>`;
}
