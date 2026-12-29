// Екран входу (макет 1)
import { html, useState, useEffect } from '../lib/html.js';
import { Icon, GoogleMark, Logo } from '../lib/icons.js';
import { api, toast } from '../data/api.js';
import { setSession } from '../data/session.js';
import { IS_DEMO, HAS_BACKEND, setDemoMode } from '../config.js';
import { Lines } from '../ui/kit.js';

export function Login() {
  const [busy, setBusy] = useState(false);
  const google = async () => {
    setBusy(true);
    try { await api.signInGoogle(); } catch (e) { toast(e.message); setBusy(false); }
  };
  const demo = async (role) => { setBusy(true); sessionStorage.removeItem('styna:signed-out'); setSession(await api.signInDemo(role)); };
  // Після «Переглянути демо» одразу відкриваємо демо як власник, без другого натискання
  useEffect(() => {
    const auto = sessionStorage.getItem('styna:demo:auto');
    if (IS_DEMO && (auto || (!HAS_BACKEND && !sessionStorage.getItem('styna:signed-out')))) { sessionStorage.removeItem('styna:demo:auto'); demo('owner'); }
  }, []);
  return html`<div class="screen no-nav">
    <div class="center-row" style="min-height:48px">
      <${Logo} />
      <div class="stack g4" style="gap:2px">
        <span style="font-size:17px;font-weight:700;letter-spacing:-.02em">Styna</span>
        <span class="meta">ремонти квартир і будинків онлайн</span>
      </div>
    </div>

    <div class="hero mt16" style="height:452px">
      <${Lines} w=${350} h=${452} />
      <div class="hero-in" style="padding:24px">
        <span class="hero-chip" style="align-self:flex-start;font-weight:600;padding:8px 12px;background:rgba(0,0,0,.32)">Для ремонтних бригад на 2–15 людей</span>
        <h1 style="margin-top:20px;font-size:64px;font-weight:800;letter-spacing:-.06em;line-height:.95">Ремонт<br /><span style="color:var(--yellow)">онлайн</span></h1>
      </div>
      <div class="glass" style="position:absolute;left:12px;right:12px;bottom:12px;padding:4px 16px">
        ${['Бригада додає фото з обʼєкта, клієнт бачить хід робіт онлайн', 'Помічник підказує, де горять строки, оплати й дефекти', 'Після здачі паспорт ремонту з гарантією'].map((t, i) => html`
          <div class="center-row" style=${`height:48px;${i < 2 ? 'border-bottom:1px solid rgba(255,255,255,.12)' : ''}`}><span style="font-size:13px;font-weight:700;color:var(--yellow);width:20px">0${i + 1}</span><span class="txt">${t}</span></div>`)}
      </div>
    </div>

    ${IS_DEMO ? html`
      <button class="btn btn-white block lg mt24" onClick=${() => demo('owner')} disabled=${busy}>Увійти в кабінет власника</button>
      <div class="row-btns mt8"><button class="btn btn-ghost md grow" onClick=${() => demo('foreman')} disabled=${busy}>Як прораб</button><button class="btn btn-ghost md grow" onClick=${() => demo('worker')} disabled=${busy}>Як майстер</button></div>
      <p class="meta mt12" style="text-align:center;font-size:13px;line-height:1.4">Дані в демо вигадані й зберігаються лише в цьому браузері.</p>`
    : html`
      <button class="btn btn-white block lg mt24" onClick=${google} disabled=${busy}><${GoogleMark} /> ${busy ? 'Відкриваю Google…' : 'Увійти через Google'}</button>
      <p class="meta mt12" style="text-align:center;font-size:13px;line-height:1.4">Працівники входять так само: власник додає<br />їхню Google-пошту в розділі «Команда».</p>`}

    <div class="card mt16 center-row" style="padding:14px 16px">
      <div class="grow stack g4"><span class="strong" style="font-size:14px">Ви клієнт?</span><span class="meta" style="line-height:1.4">Вхід не потрібен: прораб надсилає посилання на ваш ремонт у Telegram.</span></div>
      <a class="icon-btn yellow" href="#/c/demo-kravchuka" aria-label="Відкрити приклад сторінки клієнта"><${Icon} name="arrow" size=${16} stroke=${2.2} /></a>
    </div>

    ${HAS_BACKEND && !IS_DEMO && html`<button class="btn btn-ghost block mt12" onClick=${() => { sessionStorage.setItem('styna:demo:auto', '1'); setDemoMode(true); }}><${Icon} name="eye" size=${16} /> Переглянути демо без входу</button>`}
    ${IS_DEMO && HAS_BACKEND && html`<button class="btn btn-ghost block mt12" onClick=${() => setDemoMode(false)}>Вийти з демо до справжнього входу</button>`}
  </div>`;
}
