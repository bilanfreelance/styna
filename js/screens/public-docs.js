// Публічні сторінки без входу: кошторис і акт для клієнта, форма заявки на замір
import { html, useState, useEffect } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, toast } from '../data/api.js';
import { Loading, Field } from '../ui/kit.js';
import { EstimateDoc, ActDoc } from './estimate.js';
import { MapView } from '../ui/mapview.js';

const Bar = ({ token, title }) => html`<div class="row no-print" style="gap:8px;flex-wrap:wrap;margin-bottom:16px;align-items:center">
  <a class="btn btn-ghost sm" href=${`#/c/${token}`}><${Icon} name="back" size=${14} /> До ремонту</a>
  <button class="btn btn-black sm" onClick=${() => window.print()}><${Icon} name="doc" size=${14} /> Зберегти в PDF</button>
  <span class="meta" style="flex-basis:100%">${title}</span>
</div>`;

export function ClientEstimatePage({ token }) {
  const { data: b, loading } = useData(() => api.clientBundle(token), [token]);
  if (loading && !b) return html`<${Loading} />`;
  if (!b) return html`<div class="screen no-nav"><div class="empty mt32">Посилання недійсне.</div></div>`;
  return html`<div class="screen no-nav" style="max-width:920px">
    <${Bar} token=${token} title="У вікні друку виберіть «Зберегти як PDF»" />
    <${EstimateDoc} company=${b.company} object=${b.object} client=${b.client} lines=${b.estimate || []} note=${b.estimate_note || ''} />
  </div>`;
}

export function ClientActPage({ token, stage }) {
  const { data: b, loading } = useData(() => api.clientBundle(token), [token]);
  if (loading && !b) return html`<${Loading} />`;
  const s = b?.stages.find((x) => x.id === stage);
  if (!b || !s) return html`<div class="screen no-nav"><div class="empty mt32">Акт не знайдено.</div></div>`;
  const photos = b.entries.filter((e) => e.stage_id === s.id).flatMap((e) => e.media_ids);
  return html`<div class="screen no-nav" style="max-width:920px">
    <${Bar} token=${token} title=${`Акт: ${s.name}`} />
    <${ActDoc} company=${b.company} object=${b.object} client=${b.client} stage=${s} photos=${photos} />
  </div>`;
}

const KINDS = ['Квартира', 'Будинок', 'Санвузол', 'Кухня', 'Окрема кімната', 'Комерційне приміщення'];

export function LeadForm({ token }) {
  const { data: co, loading } = useData(() => api.leadCompany(token), [token]);
  const [f, setF] = useState({ name: '', phone: '', address: '', kind: 'Квартира', area: '', when: '', note: '', lat: null, lng: null });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [focus, setFocus] = useState(null);
  useEffect(() => { document.body.classList.add('light'); return () => document.body.classList.remove('light'); }, []);
  if (loading && !co) return html`<${Loading} />`;
  if (!co) return html`<div class="screen no-nav"><div class="empty mt32">Форма недоступна. Можливо, посилання застаріло.</div></div>`;
  const set = (k) => (e) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); };
  const phoneOk = f.phone.replace(/\D/g, '').length >= 10;
  const ok = f.name.trim() && phoneOk && f.address.trim();
  const find = async () => {
    try {
      const q = [f.address, co.city].filter(Boolean).join(', ');
      const r = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(q)}`);
      const c = (await r.json()).features?.[0]?.geometry?.coordinates;
      if (!c) { toast('Адресу не знайдено, можна поставити мітку на мапі'); return; }
      setF((x) => ({ ...x, lat: c[1], lng: c[0] })); setFocus({ lat: c[1], lng: c[0], zoom: 16, key: Date.now() });
    } catch { toast('Пошук адреси зараз недоступний'); }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) { toast(!phoneOk ? 'Перевірте номер телефону' : 'Заповніть імʼя, телефон і адресу'); return; }
    setBusy(true);
    try {
      const note = [f.area && `Площа: ${f.area} м²`, f.when && `Коли зручно: ${f.when}`, f.note].filter(Boolean).join('\n');
      await api.submitLead(token, { name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim(), kind: f.kind, note, lat: f.lat, lng: f.lng });
      setSent(true);
    } catch (err) { toast(err.message || 'Не вдалося надіслати'); }
    finally { setBusy(false); }
  };
  if (sent) return html`<div class="screen no-nav" style="max-width:560px"><div class="card mt32" style="text-align:center;padding:32px 20px">
    <div style="font-size:44px;font-weight:800;letter-spacing:-.05em">Дякуємо!</div>
    <p class="txt mt12">Заявку отримано. «${co.name}» звʼяжеться з вами${co.phone ? `, або зателефонуйте самі: ${co.phone}` : ''}.</p>
  </div></div>`;
  return html`<form class="screen no-nav" style="max-width:560px" onSubmit=${submit}>
    <div class="mt16"><span class="meta">${co.name}${co.city ? ` · ${co.city}` : ''}</span><h1 style="font-size:32px;font-weight:800;letter-spacing:-.04em;margin-top:4px">Заявка на замір</h1><p class="txt mt8" style="color:#3A3A3A">${co.about ? `${co.about[0].toUpperCase()}${co.about.slice(1)}. ` : ''}Залиште контакти й адресу, і ми домовимось про зручний час.</p></div>
    <div class="card mt16 stack g12">
      <div class="form-grid"><${Field} label="Імʼя"><input class="input" required value=${f.name} onInput=${set('name')} autocomplete="name" /><//><${Field} label="Телефон"><input class="input" required type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="tel" placeholder="+380" /><//></div>
      <${Field} label="Адреса обʼєкта"><input class="input" required value=${f.address} onInput=${set('address')} onBlur=${() => f.address.trim().length > 4 && !f.lat && find()} placeholder="Вулиця, будинок, квартира" /><//>
      <div style="height:200px;border-radius:16px;overflow:hidden"><${MapView} points=${f.lat ? [{ id: 'lead', lat: f.lat, lng: f.lng, color: '#FFC83D', label: 'Ваш обʼєкт', selected: true }] : []} center=${f.lng ? [f.lng, f.lat] : undefined} picking=${true} onPick=${(lat, lng) => setF((x) => ({ ...x, lat, lng }))} height=${200} focus=${focus} /></div>
      <p class="help">${f.lat ? 'Мітку поставлено. Якщо не той будинок, торкніться мапи.' : 'Мітка зʼявиться після введення адреси, або торкніться мапи.'}</p>
      <div class="form-grid"><${Field} label="Що ремонтуємо"><select class="select" value=${f.kind} onChange=${set('kind')}>${KINDS.map((k) => html`<option>${k}</option>`)}</select><//><${Field} label="Площа, м²"><input class="input" inputmode="decimal" value=${f.area} onInput=${set('area')} /><//></div>
      <${Field} label="Коли зручно на замір"><input class="input" value=${f.when} onInput=${set('when')} placeholder="будні після 17:00" /><//>
      <${Field} label="Що хочете зробити"><textarea class="textarea" value=${f.note} onInput=${set('note')} placeholder="Ремонт під ключ, бюджет, побажання"></textarea><//>
      <button class="btn btn-black block" disabled=${busy}>${busy ? 'Надсилаю…' : 'Надіслати заявку'}</button>
      <p class="help">Натискаючи, ви погоджуєтесь, що «${co.name}» звʼяжеться з вами за цим номером щодо ремонту.</p>
    </div>
  </form>`;
}
