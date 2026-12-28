// Точка входу Styna
import { html, render, useState, useEffect } from './lib/html.js';
import { useRoute, match, navigate } from './lib/router.js';
import { initBackend, api, bus } from './data/api.js';
import { IS_DEMO, HAS_BACKEND } from './config.js';
import { ToastHost } from './ui/kit.js';
import { Nav } from './ui/nav.js';
import { setSession, useSession } from './data/session.js';

import { Login } from './screens/login.js';
import { Home } from './screens/home.js';
import { WorkerHome } from './screens/worker-home.js';
import { MapScreen } from './screens/map.js';
import { Objects } from './screens/objects.js';
import { ObjectForm } from './screens/object-form.js';
import { ObjectScreen } from './screens/object.js';
import { EntryNew } from './screens/entry-new.js';
import { ChangeNew } from './screens/change-new.js';
import { Report } from './screens/report.js';
import { Team } from './screens/team.js';
import { Settings } from './screens/settings.js';
import { WarrantyList } from './screens/warranty-list.js';
import { Onboarding } from './screens/onboarding.js';
import { ClientPage } from './screens/client.js';
import { Passport } from './screens/passport.js';
import { WarrantyPage } from './screens/warranty.js';
import { Assistant } from './screens/assistant.js';
import { EstimateScreen } from './screens/estimate.js';
import { ClientEstimatePage, ClientActPage, LeadForm } from './screens/public-docs.js';

const PRIVATE = [
  ['/', null], ['/map', MapScreen], ['/objects', Objects], ['/objects/new', ObjectForm],
  ['/o/:id', ObjectScreen], ['/o/:id/edit', ObjectForm], ['/o/:id/entry', EntryNew], ['/o/:id/change', ChangeNew],
  ['/o/:id/report', Report], ['/o/:id/estimate', EstimateScreen], ['/team', Team], ['/settings', Settings], ['/warranty', WarrantyList], ['/assistant', Assistant],
];
const MANAGER_ONLY = ['/objects/new', '/o/:id/edit', '/o/:id/change', '/o/:id/report', '/o/:id/estimate', '/warranty', '/assistant'];
const PUBLIC = [['/c/:token', ClientPage], ['/c/:token/estimate', ClientEstimatePage], ['/c/:token/act/:stage', ClientActPage], ['/p/:token', Passport], ['/p/:token/warranty', WarrantyPage], ['/lead/:token', LeadForm]];

function App() {
  const route = useRoute();
  const session = useSession();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      await initBackend();
      setSession(await api.getSession());
      setReady(true);
      api.onAuthChange?.(async () => { setSession(await api.getSession()); bus.emit(); });
    })().catch((e) => { console.error(e); setReady(true); });
  }, []);

  // Публічні сторінки теж чекають, поки підключиться потрібний бекенд
  for (const [p, C] of PUBLIC) {
    const params = match(p, route.path);
    if (params && !ready) return html`<div class="app"></div>`;
    if (params) { document.body.classList.add('light'); return html`<div class="app"><${C} ...${params} query=${route.query} /><${ToastHost} /></div>`; }
  }
  document.body.classList.remove('light');
  if (!ready) return html`<div class="app"></div>`;

  if (!session) return html`<div class="app"><${Login} /><${ToastHost} /></div>`;
  if (!session.member) return html`<div class="app"><${Onboarding} /><${ToastHost} /></div>`;

  let screen = null, nav = true, wide = false;
  for (const [p, C] of PRIVATE) {
    const params = match(p, route.path);
    if (!params) continue;
    if (session.member.role === 'worker' && MANAGER_ONLY.includes(p)) { navigate('/', { replace: true }); return null; }
    const Comp = C || (session.member.role === 'worker' ? WorkerHome : Home);
    wide = ['/', '/map', '/objects', '/o/:id', '/team', '/warranty', '/assistant', '/o/:id/estimate'].includes(p);
    nav = !['/objects/new', '/o/:id/edit', '/o/:id/entry', '/o/:id/change', '/o/:id/report', '/o/:id/estimate'].includes(p);
    screen = html`<${Comp} ...${params} query=${route.query} key=${route.path} />`;
    break;
  }
  if (!screen) { navigate('/', { replace: true }); return null; }

  return html`<div class=${`app${wide ? ' wide' : ''}${nav ? ' with-nav' : ''}`}>
    ${IS_DEMO && html`<${DemoBar} session=${session} />`}
    ${screen}
    ${nav && html`<${Nav} path=${route.path} role=${session.member.role} />`}
    <${ToastHost} />
  </div>`;
}

function DemoBar({ session }) {
  const role = { owner: 'власник', foreman: 'прораб', worker: 'майстер' }[session.member.role];
  return html`<div class="demo-bar">${HAS_BACKEND ? `Демо: дивитесь як ${role}` : `Кабінет без входу: ${role}`} · дані зберігаються лише в цьому браузері · <a href="#/settings" style="color:#000">змінити роль</a></div>`;
}

render(html`<${App} />`, document.getElementById('app'));
// Свіжий код після оновлень і робота без мережі
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
