// Чеки на матеріали: фото чека, сума, хто платив
import { html, useState } from '../../lib/html.js';
import { Icon } from '../../lib/icons.js';
import { api, mutate, toast } from '../../data/api.js';
import { Sheet, Field, Media, PhotoPick, Empty, Viewer } from '../../ui/kit.js';
import { uah, dateLong, isoDay } from '../../lib/format.js';

export function ReceiptsTab({ b }) {
  const [add, setAdd] = useState(false);
  const [view, setView] = useState(null);
  const sum = (who) => b.receipts.filter((r) => !who || r.paid_by === who).reduce((a, r) => a + Number(r.total), 0);
  return html`
    <div class="grid2">
      <div class="card"><span class="meta">Матеріали бригади</span><div class="num mt4" style="font-size:20px">${uah(sum('company'))}</div></div>
      <div class="card"><span class="meta">Купив клієнт</span><div class="num mt4" style="font-size:20px">${uah(sum('client'))}</div></div>
    </div>
    <button class="btn btn-yellow block mt12" onClick=${() => setAdd(true)}><${Icon} name="receipt" size=${16} /> Додати чек</button>
    <div class="stack mt12">
      ${b.receipts.length === 0 && html`<${Empty}>Чеків ще немає. Фото чека зберігається в картці обʼєкта, клієнт бачить чеки за свої гроші.<//>`}
      ${b.receipts.map((r) => html`<div class="card" key=${r.id}>
        <div class="center-row" style="align-items:flex-start">
          ${r.media_id && b.media[r.media_id] && html`<${Media} m=${b.media[r.media_id]} alt="Фото чека" style="width:56px;height:56px" onClick=${() => setView(b.media[r.media_id])} />`}
          <div class="grow">
            <div class="between"><span class="row-title">${r.shop || 'Магазин'}</span><span class="row-title">${uah(r.total)}</span></div>
            <div class="meta mt4">${dateLong(r.purchased_on)} · ${r.paid_by === 'client' ? 'купив клієнт' : 'купила бригада'}${r.recognized ? ' · розпізнано автоматично' : ''}</div>
          </div>
        </div>
        ${r.items?.length > 0 && html`<div class="divider-list mt12">${r.items.map((it) => html`<div class="between" style="padding:8px 0"><span class="txt txt2 grow">${it.name}${it.qty > 1 ? ` × ${it.qty}` : ''}</span><span class="meta">${uah(it.price * (it.qty || 1))}</span></div>`)}</div>`}
        <button class="meta mt8" style="color:var(--grey)" onClick=${() => confirm('Видалити чек?') && mutate(() => api.deleteReceipt(r.id))}>Видалити</button>
      </div>`)}
    </div>
    ${view && html`<${Viewer} items=${[view]} onClose=${() => setView(null)} />`}
    <${ReceiptSheet} open=${add} b=${b} onClose=${() => setAdd(false)} />`;
}

function ReceiptSheet({ open, b, onClose }) {
  const [f, setF] = useState({ shop: '', total: '', purchased_on: isoDay(), paid_by: 'company', items: '' });
  const [file, setFile] = useState(null);
  if (!open) return null;
  const save = async () => {
    if (!Number(f.total)) { toast('Вкажіть суму чека'); return; }
    const items = f.items.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(.*?)[\s—–-]+(\d[\d\s]*)\s*(грн)?$/); return m ? { name: m[1].trim(), qty: 1, price: Number(m[2].replace(/\s/g, '')) } : { name: l, qty: 1, price: 0 }; });
    await mutate(() => api.addReceipt({ object_id: b.object.id, shop: f.shop, total: Number(f.total), purchased_on: f.purchased_on, paid_by: f.paid_by, items, file }), 'Чек додано');
    setFile(null); setF({ shop: '', total: '', purchased_on: isoDay(), paid_by: 'company', items: '' });
    onClose();
  };
  return html`<${Sheet} open=${open} onClose=${onClose} title="Новий чек">
    <div class="stack g12">
      <div class="center-row">${file ? html`<img src=${file.preview} alt="Фото чека" style="width:72px;height:72px;object-fit:cover;border-radius:12px" />` : null}<${PhotoPick} multiple=${false} capture=${true} label=${file ? 'Інше фото' : 'Сфотографувати чек'} onPick=${(fs) => setFile(fs[0])} /></div>
      <p class="help">Автоматичне розпізнавання позицій і суми запрацює після підключення AI на сервері. Поки впишіть суму вручну.</p>
      <div class="form-grid">
        <${Field} label="Магазин"><input class="input" value=${f.shop} onInput=${(e) => setF({ ...f, shop: e.target.value })} placeholder="Епіцентр" /><//>
        <${Field} label="Сума, грн"><input class="input" type="number" min="0" value=${f.total} onInput=${(e) => setF({ ...f, total: e.target.value })} /><//>
      </div>
      <div class="form-grid">
        <${Field} label="Дата"><input class="input" type="date" value=${f.purchased_on} onInput=${(e) => setF({ ...f, purchased_on: e.target.value })} /><//>
        <${Field} label="Хто платив"><select class="select" value=${f.paid_by} onChange=${(e) => setF({ ...f, paid_by: e.target.value })}><option value="company">Бригада</option><option value="client">Клієнт</option></select><//>
      </div>
      <${Field} label="Позиції (необовʼязково, кожна з нового рядка)" help="Наприклад: Клей Ceresit CM 17 — 1240"><textarea class="textarea" value=${f.items} onInput=${(e) => setF({ ...f, items: e.target.value })}></textarea><//>
      <button class="btn btn-yellow block" onClick=${save}>Зберегти чек</button>
    </div>
  <//>`;
}
