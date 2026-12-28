// Перший вхід: створити компанію або чекати запрошення
import { html, useState } from '../lib/html.js';
import { api, toast } from '../data/api.js';
import { setSession, useSession } from '../data/session.js';
import { Field } from '../ui/kit.js';
import { Logo } from '../lib/icons.js';

export function Onboarding() {
  const s = useSession();
  const [f, setF] = useState({ name: '', city: '', full_name: s?.user?.name || '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.full_name.trim()) { toast('Вкажіть назву компанії і своє імʼя'); return; }
    setBusy(true);
    try { setSession(await api.createCompany(f)); } catch (err) { toast(err.message); setBusy(false); }
  };
  return html`<div class="screen no-nav">
    <div class="center-row" style="min-height:48px"><${Logo} /><span style="font-size:17px;font-weight:700">Styna</span></div>
    <h1 class="mt24" style="font-size:32px;font-weight:800;letter-spacing:-.04em;line-height:1.05">Ви увійшли як <span style="color:var(--yellow)">${s?.user?.email}</span></h1>
    <p class="txt txt2 mt12">Ця пошта ще не додана в жодну бригаду. Якщо вас запросив власник компанії, попросіть його додати саме цю Google-пошту в «Команда» і увійдіть знову.</p>
    <form class="card mt24 stack g16" onSubmit=${submit}>
      <h2 class="h-card">Або створіть свою компанію</h2>
      <${Field} label="Назва компанії"><input class="input" value=${f.name} onInput=${(e) => setF({ ...f, name: e.target.value })} placeholder="Наприклад, Рівень" /><//>
      <${Field} label="Місто"><input class="input" value=${f.city} onInput=${(e) => setF({ ...f, city: e.target.value })} placeholder="Луцьк" /><//>
      <${Field} label="Ваше імʼя й прізвище"><input class="input" value=${f.full_name} onInput=${(e) => setF({ ...f, full_name: e.target.value })} /><//>
      <button class="btn btn-yellow block" disabled=${busy}>${busy ? 'Створюю…' : 'Створити компанію'}</button>
    </form>
    <button class="btn btn-ghost block mt12" onClick=${async () => { await api.signOut(); setSession(null); }}>Увійти з іншою поштою</button>
  </div>`;
}
