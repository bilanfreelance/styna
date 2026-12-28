// Картка обʼєкта (макет 4): шапка з прогресом і вкладки
import { html } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData } from '../data/api.js';
import { objectProgress, budget, paidSum, doneCount, currentStage, nextPayment } from '../data/domain.js';
import { addr } from '../data/derive.js';
import { Lines, Loading, ErrorBox, Chips } from '../ui/kit.js';
import { navigate, back } from '../lib/router.js';
import { dateLong, money, uah } from '../lib/format.js';
import { mapsLink, appUrl } from '../lib/share.js';
import { useSession } from '../data/session.js';
import { FeedTab } from './tabs/feed.js';
import { StagesTab } from './tabs/stages.js';
import { ChangesTab } from './tabs/changes.js';
import { MoneyTab } from './tabs/money.js';
import { PlanTab } from './tabs/plan.js';
import { ReceiptsTab } from './tabs/receipts.js';
import { InfoTab } from './tabs/info.js';
import { DefectsTab } from './tabs/defects.js';
import { MaterialsTab } from './tabs/materials.js';

export function ObjectScreen({ id, query = {} }) {
  const s = useSession();
  const manager = s.member.role !== 'worker';
  const { data: b, error } = useData(() => api.objectBundle(id), [id]);
  if (error && !b) return html`<${ErrorBox} error=${error} />`;
  if (!b) return html`<${Loading} />`;
  const o = b.object;
  const tab = !manager && ['changes', 'money', 'receipts'].includes(query.t) ? 'feed' : query.t || 'feed';
  const setTab = (t) => navigate(`/o/${id}?t=${t}`, { replace: true });
  const pct = objectProgress(b.stages);
  const bud = budget(o, b.changes);
  const paid = paidSum(b.payments);
  const pending = b.changes.filter((c) => c.status === 'pending').length;
  const cur = currentStage(b.stages);
  const openDefects = (b.defects || []).filter((d) => d.status === 'open').length;
  const newReq = (b.material_requests || []).filter((r) => r.status === 'new').length;

  const tabs = [
    { id: 'feed', label: 'Стрічка' },
    { id: 'stages', label: `Етапи · ${doneCount(b.stages)} з ${b.stages.length}` },
    ...(manager ? [{ id: 'changes', label: pending ? `Зміни · ${pending}` : 'Зміни' }, { id: 'money', label: 'Гроші' }] : []),
    { id: 'defects', label: openDefects ? `Дефекти · ${openDefects}` : 'Дефекти' },
    { id: 'materials', label: newReq && manager ? `Матеріали · ${newReq}` : 'Матеріали' },
    { id: 'plan', label: 'План' },
    ...(manager ? [{ id: 'receipts', label: 'Чеки' }] : []),
    { id: 'info', label: 'Інфо' },
  ];
  const Tab = { feed: FeedTab, stages: StagesTab, changes: ChangesTab, money: MoneyTab, plan: PlanTab, receipts: ReceiptsTab, info: InfoTab, defects: DefectsTab, materials: MaterialsTab }[tab] || FeedTab;

  return html`<div class="screen">
    <div class="top">
      <button class="icon-btn" aria-label="Назад" onClick=${() => back('/objects')}><${Icon} name="back" size=${18} stroke=${2} /></button>
      <span class="top-title">Обʼєкт</span>
      ${manager ? html`<a class="icon-btn yellow" href=${`#/o/${id}/report`} aria-label="Звіт дня"><${Icon} name="doc" size=${18} /></a>` : html`<a class="icon-btn yellow" href=${`#/o/${id}/entry`} aria-label="Додати фото"><${Icon} name="camera" size=${18} /></a>`}
    </div>

    <div class="obj-layout mt12"><div class="obj-side">
    <div class="hero" style="height:220px">
      <${Lines} w=${350} h=${220} variant="wave" opacity=${0.2} />
      <div style="position:absolute;left:20px;top:18px;right:20px;display:flex;gap:6px;overflow:hidden">
        <span class="hero-chip">${o.kind}${o.area_m2 ? ` ${String(o.area_m2).replace('.', ',')} м²` : ''}</span>
        ${b.client && html`<span class="hero-chip ellipsis">${b.client.full_name}</span>`}
      </div>
      <h1 class="ellipsis" style="position:absolute;left:18px;right:18px;top:52px;font-size:44px;font-weight:800;letter-spacing:-.05em;line-height:1">${o.title}</h1>
      <span style="position:absolute;left:20px;top:102px;font-size:13px;color:var(--text2)">${[o.apartment, o.city, o.start_date && `старт ${dateLong(o.start_date)}`].filter(Boolean).join(' · ')}</span>
      <div class="glass stat3" style="position:absolute;left:10px;right:10px;bottom:10px">
        <div><span class="k">Готово</span><span class="v" style="color:var(--yellow)">${pct}%</span></div>
        <div><span class="k">${o.handed_over_at ? 'Здано' : 'Здача'}</span><span class="v">${o.handed_over_at ? dateLong(o.handed_over_at) : o.due_date ? dateLong(o.due_date) : '—'}</span></div>
        ${manager
          ? bud.total ? html`<div><span class="k">Оплачено з ${money(bud.total, { short: true })}</span><span class="v">${money(paid, { short: true })} грн</span></div>` : html`<div><span class="k">Кошторис</span><span class="v">не задано</span></div>`
          : html`<div><span class="k">Зараз</span><span class="v ellipsis" style="max-width:100%">${cur?.name || '—'}</span></div>`}
      </div>
    </div>

    <${ObjSummary} b=${b} manager=${manager} cur=${cur} />
    </div><div class="obj-main">
    ${manager && o.status === 'lead' && (o.lead_source === 'form' || o.lead_note) && html`<div class="card" style="margin-bottom:12px;border:1px solid var(--yellow)">
      <span class="tag yellow">${o.lead_source === 'form' ? 'Заявка з сайту' : 'Заявка'}</span>
      <p class="txt mt8" style="white-space:pre-wrap;line-height:1.45">${o.lead_note || 'Коментаря немає'}</p>
      ${b.client?.phone && html`<a class="btn btn-yellow sm mt12" href=${`tel:${b.client.phone.replace(/\s/g, '')}`}><${Icon} name="phone" size=${14} /> Подзвонити ${b.client.full_name.split(' ')[0]}</a>`}
    </div>`}
    <div class="obj-tabs"><${Chips} items=${tabs} value=${tab} onChange=${setTab} /></div>
    <div class="mt16"><${Tab} b=${b} manager=${manager} me=${s.member} query=${query} /></div>
    </div></div>
  </div>`;
}

// Бічна панель обʼєкта на компʼютері: головне про обʼєкт і швидкі дії
function ObjSummary({ b, manager, cur }) {
  const o = b.object;
  const next = manager ? nextPayment(b.payments) : null;
  const rows = [
    b.client && ['Клієнт', `${b.client.full_name}${b.client.phone ? ` · ${b.client.phone}` : ''}`],
    ['Адреса', [o.title, o.apartment, o.entrance].filter(Boolean).join(', ')],
    cur && ['Зараз', `${cur.name}${cur.progress ? ` · ${cur.progress}%` : ''}`],
    next && ['Наступна оплата', `${uah(next.amount)}${next.due_on ? ` до ${dateLong(next.due_on)}` : ''}`],
    (b.workers || []).length > 0 && ['Бригада', b.workers.map((w) => w.full_name.split(' ')[0]).join(', ')],
  ].filter(Boolean);
  return html`<div class="card desk-only mt12">
    <div class="stack" style="gap:12px">${rows.map(([k, v]) => html`<div class="stack" style="gap:2px"><span class="meta">${k}</span><span style="font-size:14px;line-height:1.4">${v}</span></div>`)}</div>
    <div class="stack mt16" style="gap:8px">
      ${manager ? html`<a class="btn btn-yellow block" href=${`#/o/${o.id}/report`}>Звіт дня для клієнта</a>` : html`<a class="btn btn-yellow block" href=${`#/o/${o.id}/entry`}>Додати фото</a>`}
      ${manager && html`<a class="btn btn-ghost block" href=${`#/o/${o.id}/estimate`}>Кошторис і PDF</a>`}
      ${manager && o.client_token && html`<a class="btn btn-ghost block" href=${appUrl(`/c/${o.client_token}`)} target="_blank" rel="noopener">Як бачить клієнт</a>`}
      ${o.lat && html`<a class="btn btn-ghost block" href=${mapsLink(o.lat, o.lng, `${o.title}, ${o.city}`)} target="_blank" rel="noopener">Маршрут у Google Maps</a>`}
    </div>
  </div>`;
}

export { addr };
