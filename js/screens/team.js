// Команда: власник, прораби, майстри; запрошення за Google-поштою
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { ROLES } from '../data/domain.js';
import { Avatar, Sheet, Field, Loading, ErrorBox } from '../ui/kit.js';
import { telegramShare, appUrl, telegramChat } from '../lib/share.js';
import { useSession } from '../data/session.js';
import { firstName } from '../lib/format.js';

export function Team() {
  const s = useSession();
  const { data: ov, error } = useData(() => api.overview(), []);
  const [open, setOpen] = useState(null);
  const mgr = s.member.role !== 'worker';
  if (error && !ov) return html`<${ErrorBox} error=${error} />`;
  if (!ov) return html`<${Loading} />`;
  const groups = ['owner', 'foreman', 'worker'];
  const canEdit = (m) => s.member.role === 'owner' || (s.member.role === 'foreman' && m.role === 'worker');
  return html`<div class="screen">
    <div class="top"><h1 style="font-size:26px;font-weight:800;letter-spacing:-.04em">Команда <span style="color:var(--muted)">${ov.members.length}</span></h1>
      ${mgr && html`<button class="icon-btn yellow" aria-label="Додати людину" onClick=${() => setOpen({ full_name: '', email: '', role: 'worker', trade: '', telegram_username: '', phone: '' })}><${Icon} name="plus" stroke=${2.2} /></button>`}</div>
    ${mgr && html`<p class="txt txt2 mt8">Людина входить через Google з поштою, яку ви тут вкажете. Майстри бачать лише свої обʼєкти й без грошей.</p>`}
    ${groups.map((g) => { const list = ov.members.filter((m) => m.role === g); if (!list.length) return null; return html`
      <div class="meta mt24">${{ owner: 'Власник', foreman: 'Прораби', worker: 'Майстри' }[g]}</div>
      <div class="stack mt8 desk-grid">${list.map((m) => { const n = ov.objects.filter((o) => o.worker_ids?.includes(m.id) || o.foreman_id === m.id).filter((o) => o.status === 'in_progress').length; return html`
        <button class="list-row" key=${m.id} onClick=${() => canEdit(m) && setOpen(m)}>
          <${Avatar} name=${m.full_name} grey=${g === 'worker'} />
          <span class="grow stack" style="gap:2px"><span class="row-title">${m.full_name}</span><span class="meta">${[m.trade, mgr && n ? `${n} в роботі` : null, mgr && m.user_id === null && m.email && s.member.id !== m.id ? 'чекає першого входу' : null].filter(Boolean).join(' · ')}</span></span>
          ${m.telegram_username && html`<a class="icon-btn" href=${telegramChat(m.telegram_username)} target="_blank" rel="noopener" aria-label=${`Telegram: ${m.full_name}`} onClick=${(e) => e.stopPropagation()}><${Icon} name="telegram" size=${18} /></a>`}
        </button>`; })}</div>`; })}
    <${MemberSheet} m=${open} me=${s.member} onClose=${() => setOpen(null)} key=${open?.id || 'new'} />
  </div>`;
}

function MemberSheet({ m, me, onClose }) {
  const [f, setF] = useState(m ? { ...m } : null);
  if (!m || !f) return null;
  const isNew = !m.id;
  const roles = me.role === 'owner' ? ['foreman', 'worker', 'owner'] : ['worker'];
  const save = async () => {
    if (!f.full_name.trim()) { toast('Вкажіть імʼя'); return; }
    if (isNew && !/^\S+@\S+\.\S+$/.test(f.email.trim())) { toast('Вкажіть Google-пошту людини'); return; }
    const row = { full_name: f.full_name.trim(), email: f.email.trim().toLowerCase(), role: f.role, trade: f.trade.trim() || (f.role === 'foreman' ? 'прораб' : ''), telegram_username: f.telegram_username.replace(/^@/, '').trim(), phone: f.phone.trim() };
    await mutate(() => (isNew ? api.inviteMember(row) : api.updateMember(m.id, row)), isNew ? 'Людину додано' : 'Збережено');
    if (isNew) telegramShare(`${firstName(row.full_name)}, додав тебе в Styna: там адреси обʼєктів, завдання й фото. Увійди через Google з поштою ${row.email}:`, appUrl('/'));
    onClose();
  };
  const del = async () => { if (!confirm(`Прибрати ${m.full_name} з команди? Записи в стрічках залишаться.`)) return; await mutate(() => api.removeMember(m.id), 'Прибрано з команди'); onClose(); };
  return html`<${Sheet} open=${true} onClose=${onClose} title=${isNew ? 'Додати в команду' : m.full_name}>
    <div class="stack g12">
      <${Field} label="Імʼя й прізвище"><input class="input" value=${f.full_name} onInput=${(e) => setF({ ...f, full_name: e.target.value })} /><//>
      <${Field} label="Google-пошта для входу" help=${isNew ? 'Після збереження відкриється Telegram з запрошенням.' : ''}><input class="input" type="email" value=${f.email} onInput=${(e) => setF({ ...f, email: e.target.value })} disabled=${!isNew && m.user_id} placeholder="name@gmail.com" /><//>
      <div class="form-grid">
        <${Field} label="Роль"><select class="select" value=${f.role} onChange=${(e) => setF({ ...f, role: e.target.value })} disabled=${m.id === me.id}>${roles.map((r) => html`<option value=${r}>${ROLES[r].label}</option>`)}</select><//>
        <${Field} label="Спеціальність"><input class="input" value=${f.trade} onInput=${(e) => setF({ ...f, trade: e.target.value })} placeholder="плиточник" /><//>
      </div>
      <div class="form-grid">
        <${Field} label="Telegram"><input class="input" value=${f.telegram_username} onInput=${(e) => setF({ ...f, telegram_username: e.target.value })} placeholder="@username" /><//>
        <${Field} label="Телефон"><input class="input" type="tel" value=${f.phone} onInput=${(e) => setF({ ...f, phone: e.target.value })} /><//>
      </div>
      <p class="help">${f.role === 'worker' ? 'Майстер бачить свої обʼєкти, адресу, код домофону, етапи й план. Не бачить кошторис, оплати, зміни й чеки.' : 'Власник і прораб бачать усе, включно з грошима.'}</p>
      <button class="btn btn-yellow block" onClick=${save}>${isNew ? 'Додати й надіслати запрошення' : 'Зберегти'}</button>
      ${!isNew && m.id !== me.id && html`<button class="btn btn-ghost block" style="color:#FF9C82" onClick=${del}>Прибрати з команди</button>`}
    </div>
  <//>`;
}
