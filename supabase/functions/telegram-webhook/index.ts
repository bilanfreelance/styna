// Styna: Telegram-бот бригади. Фото, відео, голосові й текст з чату обʼєкта потрапляють у стрічку.
// Потрібні секрети: TELEGRAM_BOT_TOKEN (від @BotFather) і TELEGRAM_WEBHOOK_SECRET (будь-який довгий рядок).
// Вебхук: https://api.telegram.org/bot<TOKEN>/setWebhook?url=<URL функції>&secret_token=<SECRET>
// У груповому чаті бот бачить фото лише з вимкненим режимом приватності (@BotFather → /setprivacy → Disable) або як адміністратор.
import { createClient } from 'npm:@supabase/supabase-js@2';

const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN');
const SECRET = Deno.env.get('TELEGRAM_WEBHOOK_SECRET');
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const tg = (method: string, body: unknown) => fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

async function download(fileId: string) {
  const f = await tg('getFile', { file_id: fileId });
  if (!f.ok) throw new Error('getFile failed');
  const res = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.result.file_path}`);
  return new Uint8Array(await res.arrayBuffer());
}

Deno.serve(async (req) => {
  if (!TOKEN || !SECRET) return new Response('not configured', { status: 503 });
  if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== SECRET) return new Response('forbidden', { status: 403 });
  const update = await req.json();
  const msg = update.message || update.channel_post;
  if (!msg) return new Response('ok');
  const chatId = msg.chat.id;
  const text: string = msg.text || msg.caption || '';

  // Привʼязка чату до обʼєкта: /bind КОД (код у вкладці «Інфо» обʼєкта)
  const bind = text.match(/^\/bind(?:@\w+)?\s+([A-F0-9]{6})/i);
  if (bind) {
    const { data: o } = await admin.from('objects').update({ telegram_chat_id: chatId, telegram_chat_title: msg.chat.title || '' }).eq('tg_bind_code', bind[1].toUpperCase()).select('title, apartment').maybeSingle();
    await tg('sendMessage', { chat_id: chatId, text: o ? `Готово: цей чат привʼязано до обʼєкта ${o.title} ${o.apartment}. Фото й голосові звідси потраплятимуть у стрічку Styna.` : 'Код не знайдено. Перевірте його у вкладці «Інфо» обʼєкта.' });
    return new Response('ok');
  }

  const { data: obj } = await admin.from('objects').select('id, company_id').eq('telegram_chat_id', chatId).maybeSingle();
  if (!obj) return new Response('ok');

  // Автор: за Telegram-id або іменем користувача в команді
  const from = msg.from || {};
  let { data: member } = await admin.from('members').select('id, full_name, trade').eq('company_id', obj.company_id).eq('telegram_user_id', from.id).maybeSingle();
  if (!member && from.username) {
    const r = await admin.from('members').select('id, full_name, trade').eq('company_id', obj.company_id).ilike('telegram_username', from.username).maybeSingle();
    member = r.data;
    if (member) await admin.from('members').update({ telegram_user_id: from.id }).eq('id', member.id);
  }

  let fileId: string | null = null, mime = 'image/jpeg', kind = 'text', duration = 0;
  if (msg.photo?.length) { fileId = msg.photo[msg.photo.length - 1].file_id; kind = 'photo'; }
  else if (msg.voice) { fileId = msg.voice.file_id; mime = msg.voice.mime_type || 'audio/ogg'; kind = 'voice'; duration = msg.voice.duration || 0; }
  else if (msg.video) { fileId = msg.video.file_id; mime = msg.video.mime_type || 'video/mp4'; kind = 'video'; duration = msg.video.duration || 0; }
  else if (!text || text.startsWith('/')) return new Response('ok');

  const mediaIds: string[] = [];
  if (fileId) {
    const bytes = await download(fileId);
    const id = crypto.randomUUID();
    const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'mp4' : 'jpg';
    const path = `${obj.company_id}/${obj.id}/${id}.${ext}`;
    const up = await admin.storage.from('media').upload(path, bytes, { contentType: mime });
    if (!up.error) { await admin.from('media').insert({ id, object_id: obj.id, storage_path: path, mime, duration }); mediaIds.push(id); }
  }

  // Кілька фото одним повідомленням (альбом) збираємо в один запис
  if (msg.media_group_id) {
    const { data: ex } = await admin.from('entries').select('id, media_ids, text').eq('object_id', obj.id).eq('telegram_group_id', String(msg.media_group_id)).maybeSingle();
    if (ex) { await admin.from('entries').update({ media_ids: [...ex.media_ids, ...mediaIds], text: ex.text || text }).eq('id', ex.id); return new Response('ok'); }
  }

  await admin.from('entries').insert({
    object_id: obj.id, author_id: member?.id ?? null,
    author_name: member?.full_name || [from.first_name, from.last_name].filter(Boolean).join(' ') || 'Учасник чату',
    author_trade: member?.trade || '', source: 'telegram', kind, text: text.slice(0, 4000), media_ids: mediaIds, duration,
    telegram_message_id: msg.message_id, telegram_group_id: msg.media_group_id ? String(msg.media_group_id) : null,
  });
  return new Response('ok');
});
