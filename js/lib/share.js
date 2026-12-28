// Надсилання без бота: відкриває Telegram з готовим текстом, або системне «Поділитися».
export function appUrl(hashPath) {
  const base = location.origin + location.pathname;
  return `${base}#${hashPath}`;
}
export function telegramShare(text, url = '') {
  const u = new URL('https://t.me/share/url');
  if (url) u.searchParams.set('url', url);
  u.searchParams.set('text', text);
  window.open(u.toString(), '_blank', 'noopener');
}
export function telegramChat(username) {
  if (!username) return null;
  return `https://t.me/${String(username).replace(/^@/, '')}`;
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; }
}
export function mapsLink(lat, lng, address = '') {
  if (lat && lng) return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
