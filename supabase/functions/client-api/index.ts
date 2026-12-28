// Styna: дії клієнта без входу (за секретним токеном обʼєкта) і фото для публічної мапи.
// Працює з сервісним ключем, тому кожну дію перевіряє за токеном чи прапорцем public_map.
import { createClient } from 'npm:@supabase/supabase-js@2';
export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const IMAGE = /^image\/(jpeg|png|webp)$/;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX = 8 * 1024 * 1024;

async function objectByToken(token: unknown) {
  if (typeof token !== 'string' || token.length < 8) return null;
  const { data } = await admin.from('objects').select('id, company_id, client_id').eq('client_token', token).maybeSingle();
  return data;
}

async function sign(objectIds: string[], ids: unknown) {
  if (!Array.isArray(ids) || ids.length === 0) return {};
  const { data: rows } = await admin.from('media').select('id, storage_path').in('id', ids.slice(0, 300)).in('object_id', objectIds);
  if (!rows?.length) return {};
  const { data } = await admin.storage.from('media').createSignedUrls(rows.map((r) => r.storage_path), 3600);
  const urls: Record<string, string> = {};
  rows.forEach((r, i) => { if (data?.[i]?.signedUrl) urls[r.id] = data[i].signedUrl; });
  return urls;
}

async function upload(o: { id: string; company_id: string }, mime: unknown, b64: unknown) {
  if (typeof mime !== 'string' || !IMAGE.test(mime)) throw new Error('Можна додати лише фото (JPEG, PNG, WebP)');
  if (typeof b64 !== 'string') throw new Error('Немає файлу');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  if (bytes.length > MAX) throw new Error('Фото завелике (до 8 МБ)');
  const id = crypto.randomUUID();
  const path = `${o.company_id}/${o.id}/${id}.${EXT[mime]}`;
  const up = await admin.storage.from('media').upload(path, bytes, { contentType: mime });
  if (up.error) throw new Error(up.error.message);
  const ins = await admin.from('media').insert({ id, object_id: o.id, storage_path: path, mime });
  if (ins.error) throw new Error(ins.error.message);
  return id;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Лише POST' }, 405);
  try {
    const body = await req.json();
    const action = body?.action;

    if (action === 'public-sign') {
      const { data: c } = await admin.from('companies').select('id, public_map').eq('id', body.company).maybeSingle();
      if (!c?.public_map) return json({ urls: {} });
      const { data: objs } = await admin.from('objects').select('id').eq('company_id', c.id).eq('public_on_map', true).in('status', ['handed_over', 'warranty']);
      return json({ urls: await sign((objs || []).map((x) => x.id), body.ids) });
    }

    const o = await objectByToken(body?.token);
    if (!o) return json({ error: 'Посилання недійсне' }, 404);

    if (action === 'sign') return json({ urls: await sign([o.id], body.ids) });

    if (action === 'upload') return json({ media_id: await upload(o, body.mime, body.data) });

    if (action === 'add-photo') {
      const mediaId = await upload(o, body.mime, body.data);
      const { data: client } = o.client_id ? await admin.from('clients').select('full_name').eq('id', o.client_id).maybeSingle() : { data: null };
      let roomId: string | null = null;
      if (typeof body.room_id === 'string') {
        const { data: r } = await admin.from('rooms').select('id').eq('id', body.room_id).eq('object_id', o.id).maybeSingle();
        roomId = r?.id ?? null;
      }
      const ins = await admin.from('entries').insert({
        object_id: o.id, author_name: client?.full_name || 'Клієнт', author_trade: 'власник квартири', source: 'client', kind: 'photo',
        text: typeof body.text === 'string' && body.text.trim() ? body.text.slice(0, 1000) : 'Фото від власника квартири',
        room_id: roomId, in_passport: true, media_ids: [mediaId],
      });
      if (ins.error) throw new Error(ins.error.message);
      return json({ ok: true });
    }

    return json({ error: 'Невідома дія' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || 'Помилка сервера' }, 400);
  }
});
