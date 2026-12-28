// Зміни: додаткові роботи з ціною, які клієнт погоджує одним натиском
import { html } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate } from '../../data/api.js';
import { budget, CHANGE_STATUS } from '../../data/domain.js';
import { addr } from '../../data/derive.js';
import { Empty } from '../../ui/kit.js';
import { uah, when, firstName, nWord } from '../../lib/format.js';
import { telegramShare, appUrl } from '../../lib/share.js';

export function ChangesTab({ b }) {
  const o = b.object;
  const bud = budget(o, b.changes);
  const ask = (c) => telegramShare(`${b.client ? firstName(b.client.full_name) + ', добрий день' : 'Добрий день'}! Потрібне ваше рішення: «${c.title}», +${uah(c.amount)}${c.extra_days ? `, плюс ${nWord(c.extra_days, ['день', 'дні', 'днів'])}` : ''}. Погодити можна одним натиском:`, appUrl(`/c/${o.client_token}`));
  return html`
    <div class="card">
      <div class="between"><span class="meta">Кошторис</span><span class="strong">${uah(bud.base)}</span></div>
      <div class="between mt8"><span class="meta">Погоджені зміни</span><span class="strong">+${uah(bud.approved)}</span></div>
      <div class="between mt8" style="border-top:1px solid var(--line);padding-top:8px"><span class="strong">Разом для клієнта</span><span class="num" style="font-size:20px">${uah(bud.total)}</span></div>
    </div>
    <a class="btn btn-yellow block mt12" href=${`#/o/${o.id}/change`}><${Icon} name="plus" size=${16} stroke=${2.2} /> Нова зміна для погодження</a>
    <div class="stack mt12">
      ${b.changes.length === 0 && html`<${Empty}>Змін ще не було. Коли зʼявиться додаткова робота, створіть зміну: клієнт погодить її до початку робіт.<//>`}
      ${b.changes.map((c) => { const st = CHANGE_STATUS[c.status]; return html`<div class="card" key=${c.id}>
        <div class="between" style="align-items:center"><span class="meta">Зміна №${c.number} · ${when(c.created_at)}</span><span class=${`tag ${st.tone}`}>${st.label}</span></div>
        <div class="between mt8"><span class="row-title">${c.title}</span><span class="row-title" style="white-space:nowrap">+${uah(c.amount)}</span></div>
        ${c.description && html`<p class="txt txt2 mt4">${c.description}</p>`}
        ${c.extra_days > 0 && html`<p class="meta mt4">Строк: плюс ${nWord(c.extra_days, ['день', 'дні', 'днів'])}</p>`}
        ${c.decided_at && html`<p class="meta mt8">${c.status === 'approved' ? 'Погодив' : 'Відхилив'}: ${c.decided_by} · ${when(c.decided_at)}${c.client_comment ? ` · «${c.client_comment}»` : ''}</p>`}
        ${c.status === 'pending' && html`<div class="row-btns mt12"><button class="btn btn-white sm grow" onClick=${() => ask(c)}><${Icon} name="send" size=${14} /> Надіслати клієнту</button><button class="btn btn-ghost sm" onClick=${() => confirm('Скасувати цю зміну?') && mutate(() => api.updateChange(c.id, { status: 'cancelled' }), 'Зміну скасовано')}>Скасувати</button></div>`}
      </div>`; })}
    </div>`;
}
