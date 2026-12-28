// Мітки обʼєктів на мапі: іконка за типом, колір за станом
const I = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const KIND_ICON = {
  'Квартира': I('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4"/>'),
  'Будинок': I('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  'Санвузол': I('<path d="M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M6 12V6a2 2 0 0 1 4 0"/><path d="M8 19l-1 2M16 19l1 2"/>'),
  'Кухня': I('<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M4 13h16M8 5v4M12 5v4M16 5v4"/>'),
  'Комерційне приміщення': I('<path d="M3 9 5 4h14l2 5"/><path d="M4 9h16v11H4z"/><path d="M9 20v-6h6v6"/>'),
  'Окрема кімната': I('<rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="14.5" cy="12" r="1"/>'),
};
export const kindIcon = (k) => KIND_ICON[k] || KIND_ICON['Квартира'];

// Стан на мапі. «Потребує рішення» має перевагу над статусом.
export const MAP_STATE = {
  alert: { label: 'Потребує рішення', color: '#FF7A59' },
  work: { label: 'У роботі', color: '#FFC83D' },
  plan: { label: 'Замір і кошторис', color: '#E4E5E7' },
  done: { label: 'Здано, гарантія', color: '#8E9196' },
};
export function mapState(o, alertIds) {
  if (alertIds.has(o.id)) return 'alert';
  if (o.status === 'in_progress') return 'work';
  if (o.status === 'lead' || o.status === 'estimate') return 'plan';
  return 'done';
}
