// Публічна мапа виконаних обʼєктів для сайту компанії (вставляється через iframe)
import { html, render, useState, useEffect } from './lib/html.js';
import { MapView } from './ui/mapview.js';
import { Media } from './ui/kit.js';
import { monthYear, nWord } from './lib/format.js';
import { demo } from './data/demo-backend.js';
import { IS_DEMO } from './config.js';

const params = new URLSearchParams(location.search);
const companyId = params.get('c');
const useDemo = params.get('demo') === '1' || IS_DEMO;

async function backend() {
  if (useDemo) return demo;
  const { supa } = await import('./data/supabase-backend.js');
  await supa.init();
  return supa;
}

function App() {
  const [st, set] = useState({ loading: true });
  const [sel, setSel] = useState(null);
  useEffect(() => { (async () => {
    try { const be = await backend(); const [company, list] = await Promise.all([be.publicCompany(companyId), be.publicObjects(companyId)]); set({ company, list }); }
    catch (e) { set({ error: e.message }); }
  })(); }, []);
  if (st.loading) return html`<div class="pm meta">Завантажую…</div>`;
  if (st.error || !st.company) return html`<div class="pm meta">Мапа недоступна${st.error ? `: ${st.error}` : ''}.</div>`;
  const pts = st.list.map((o) => ({ id: o.id, lat: o.lat, lng: o.lng, color: '#FFC83D', label: `${o.kind}, ${o.district || o.city}`, selected: o.id === sel }));
  return html`<div class="pm">
    <h1 style="font-size:32px;font-weight:800;letter-spacing:-.04em">Обʼєкти <span style="color:var(--yellow)">«${st.company.name}»</span></h1>
    <p class="meta mt8">${nWord(st.list.length, ['виконаний ремонт', 'виконані ремонти', 'виконаних ремонтів'])}${st.company.city ? ` · ${st.company.city}` : ''}. Показано лише район, без адрес.</p>
    <div class="mt16"><${MapView} points=${pts} onSelect=${setSel} height=${420} /></div>
    <div class="pm-grid mt16">${st.list.map((o) => html`<button class="card" style=${`text-align:left;${o.id === sel ? 'outline:2px solid var(--yellow)' : ''}`} onClick=${() => setSel(o.id)}>
      <div class="grid2" style="gap:6px">${o.before ? html`<${Media} m=${o.before} alt="До ремонту" badge="до" style="height:110px" />` : html`<div class="thumb" style="height:110px"></div>`}${o.after ? html`<${Media} m=${o.after} alt="Після ремонту" badge="після" style="height:110px" />` : html`<div class="thumb" style="height:110px"></div>`}</div>
      <div class="row-title mt12">${o.kind}${o.area_m2 ? `, ${String(o.area_m2).replace('.', ',')} м²` : ''}</div>
      <div class="meta mt4">${o.district || o.city}${o.finished_on ? ` · ${monthYear(o.finished_on).toLowerCase()}` : ''}</div>
    </button>`)}</div>
    <p class="meta mt16" style="text-align:center">Зроблено в Styna</p>
  </div>`;
}
render(html`<${App} />`, document.getElementById('app'));
