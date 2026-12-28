// Нова зміна для погодження клієнтом
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate, toast } from '../data/api.js';
import { addr } from '../data/derive.js';
import { budget } from '../data/domain.js';
import { Top, Field, Loading, ErrorBox } from '../ui/kit.js';
import { navigate } from '../lib/router.js';
import { uah, nWord, firstName, dative } from '../lib/format.js';
import { telegramShare, appUrl } from '../lib/share.js';

export function ChangeNew({ id, query = {} }) {
  const { data: b, error } = useData(() => api.objectBundle(id), [id]);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  if (error && !b) return html`<${ErrorBox} error=${error} />`;
  if (!b) return html`<${Loading} />`;
  const entry = query.entry ? b.entries.find((e) => e.id === query.entry) : null;
  const st = f || { title: '', description: entry?.text || '', amount: (entry?.text?.match(/\+?\s?(\d[\d\s]{2,})\s?грн/)?.[1] || '').replace(/\s/g, ''), extra_days: 0 };
  const set = (p) => setF({ ...st, ...p });
  const bud = budget(b.object, b.changes);
  const save = async (send) => {
    if (!st.title.trim() || !Number(st.amount)) { toast('Вкажіть, що за робота, і ціну'); return; }
    setBusy(true);
    try {
      const c = await mutate(() => api.addChange({ object_id: id, title: st.title.trim(), description: st.description.trim(), amount: Number(st.amount), extra_days: Number(st.extra_days) || 0, entry_id: entry?.id || null }), 'Зміну створено, вона чекає рішення клієнта');
      if (send) telegramShare(`${b.client ? firstName(b.client.full_name) + ', добрий день' : 'Добрий день'}! Потрібне ваше рішення: «${c.title}», +${uah(c.amount)}${c.extra_days ? `, плюс ${nWord(c.extra_days, ['день', 'дні', 'днів'])}` : ''}. Погодити можна одним натиском:`, appUrl(`/c/${b.object.client_token}`));
      navigate(`/o/${id}?t=changes`, { replace: true });
    } catch { setBusy(false); }
  };
  return html`<div class="screen no-nav">
    <${Top} title="Зміна для погодження" sub=${addr(b.object)} backTo=${`/o/${id}`} />
    <div class="stack g16 mt16">
      <p class="txt txt2">Клієнт побачить зміну на своїй сторінці й натисне «Погоджую» або «Запитати». Починайте роботу після погодження: так не буде суперечок про доплати в кінці.</p>
      <${Field} label="Що за робота"><input class="input" value=${st.title} onInput=${(e) => set({ title: e.target.value })} placeholder="Армування тріщини на кухні" /><//>
      <${Field} label="Пояснення для клієнта" help="Чому це потрібно і що буде без цього."><textarea class="textarea" value=${st.description} onInput=${(e) => set({ description: e.target.value })} placeholder="Тріщина 40 см біля вікна. Без сітки вона проявиться під фарбою."></textarea><//>
      <div class="form-grid">
        <${Field} label="Ціна, грн"><input class="input" type="number" min="0" inputmode="numeric" value=${st.amount} onInput=${(e) => set({ amount: e.target.value })} /><//>
        <${Field} label="Додаткові дні"><input class="input" type="number" min="0" value=${st.extra_days} onInput=${(e) => set({ extra_days: e.target.value })} /><//>
      </div>
      <div class="card"><div class="between"><span class="meta">Зараз для клієнта</span><span class="strong">${uah(bud.total)}</span></div><div class="between mt8"><span class="meta">Після погодження</span><span class="strong" style="color:var(--yellow)">${uah(bud.total + (Number(st.amount) || 0))}</span></div></div>
      <button class="btn btn-yellow block md" onClick=${() => save(true)} disabled=${busy}><${Icon} name="send" size=${16} /> Створити й надіслати ${b.client ? dative(b.client.full_name) : 'клієнту'}</button>
      <button class="btn btn-ghost block" onClick=${() => save(false)} disabled=${busy}>Лише створити</button>
    </div>
  </div>`;
}
