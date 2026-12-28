// Налаштування Styna.
// SUPABASE_URL і publishable key публічні за задумом: доступ до даних обмежують правила RLS (supabase/migrations).
export const CONFIG = {
  APP_NAME: 'Styna',
  SUPABASE_URL: 'https://dpisqmdtnfkfrcucuahr.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_18N7QgfBTCH2pVw0A8wDCw_Q4NbqoNg',
  // Ім'я Telegram-бота без @, коли його буде створено (для кнопки «Підключити чат»)
  TELEGRAM_BOT: '',
  // Увімкніть, коли в Supabase налаштовано вхід через Google (README → «Вхід через Google»).
  // Поки false, застосунок відкривається одразу в кабінеті власника з даними в цьому браузері.
  GOOGLE_ENABLED: false,
};
const configured = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
// Демо-режим: якщо Supabase не налаштовано або людина натиснула «Переглянути демо»
export const HAS_BACKEND = configured && CONFIG.GOOGLE_ENABLED;
export const IS_DEMO = !HAS_BACKEND || localStorage.getItem('styna:mode') === 'demo';
export function setDemoMode(on) {
  if (on) localStorage.setItem('styna:mode', 'demo'); else localStorage.removeItem('styna:mode');
  location.href = location.href.split('#')[0] + '#/';
  location.reload();
}
