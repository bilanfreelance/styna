// Налаштування Styna.
// SUPABASE_URL і publishable key публічні за задумом: доступ до даних обмежують правила RLS (supabase/migrations).
export const CONFIG = {
  APP_NAME: 'Styna',
  SUPABASE_URL: 'https://dpisqmdtnfkfrcucuahr.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_18N7QgfBTCH2pVw0A8wDCw_Q4NbqoNg',
  // Ім'я Telegram-бота без @, коли його буде створено (для кнопки «Підключити чат»)
  TELEGRAM_BOT: '',
};
const configured = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
// Демо-режим: якщо Supabase не налаштовано або людина натиснула «Переглянути демо»
export const IS_DEMO = !configured || localStorage.getItem('styna:mode') === 'demo';
export const HAS_BACKEND = configured;
export function setDemoMode(on) {
  if (on) localStorage.setItem('styna:mode', 'demo'); else localStorage.removeItem('styna:mode');
  location.href = location.href.split('#')[0] + '#/';
  location.reload();
}
