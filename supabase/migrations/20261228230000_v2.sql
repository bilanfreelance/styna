-- Styna 2.0: чек-листи й акти етапів, дефекти, заявки й облік матеріалів,
-- кошторис рядками, розрахунок з майстрами, відгуки, портфоліо, заявки на замір.

-- Етапи: чек-лист, акт прийому клієнтом
alter table public.stages add column if not exists checklist jsonb not null default '[]';
alter table public.stages add column if not exists accepted_at timestamptz;
alter table public.stages add column if not exists accepted_by text not null default '';
alter table public.stages add column if not exists client_note text not null default '';

-- Оплати привʼязуються до етапу (аванс, оплата за етап)
alter table public.payments add column if not exists stage_id uuid references public.stages(id) on delete set null;

-- Кошторис рядками (бачать лише власник і прораб, клієнт отримує через client_view)
alter table public.object_finance add column if not exists estimate jsonb not null default '[]';
alter table public.object_finance add column if not exists estimate_note text not null default '';

-- Відгук клієнта і згода на портфоліо, джерело заявки
alter table public.objects add column if not exists review jsonb;
alter table public.objects add column if not exists lead_note text not null default '';
alter table public.objects add column if not exists lead_source text not null default '';

-- Публічна форма заявки на замір
alter table public.companies add column if not exists lead_token text unique default replace(gen_random_uuid()::text, '-', '');
update public.companies set lead_token = replace(gen_random_uuid()::text, '-', '') where lead_token is null;

-- Дефекти й доробки
create table if not exists public.defects (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  title text not null,
  room_id uuid references public.rooms(id) on delete set null,
  stage_id uuid references public.stages(id) on delete set null,
  media_id uuid references public.media(id) on delete set null,
  assignee_id uuid references public.members(id) on delete set null,
  due_on date,
  status text not null default 'open' check (status in ('open','fixed')),
  fixed_at timestamptz,
  fixed_media_id uuid references public.media(id) on delete set null,
  source text not null default 'crew',
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists defects_object on public.defects(object_id);

-- Заявки на матеріали: майстер просить, власник чи прораб погоджує
create table if not exists public.material_requests (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  author_id uuid references public.members(id) on delete set null,
  author_name text not null default '',
  items jsonb not null default '[]',
  needed_by date,
  status text not null default 'new' check (status in ('new','approved','bought','rejected')),
  comment text not null default '',
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists matreq_object on public.material_requests(object_id);

-- Облік матеріалів на обʼєкті: привезли, використали, лишилось
create table if not exists public.stock_items (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  name text not null,
  unit text not null default 'шт',
  delivered numeric not null default 0,
  used numeric not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists stock_object on public.stock_items(object_id);

-- Розрахунок з майстрами за етапи (без табеля годин)
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  stage_id uuid references public.stages(id) on delete set null,
  member_id uuid references public.members(id) on delete set null,
  amount numeric not null default 0,
  status text not null default 'planned' check (status in ('planned','paid')),
  paid_on date,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists payouts_object on public.payouts(object_id);

alter table public.defects enable row level security;
alter table public.material_requests enable row level security;
alter table public.stock_items enable row level security;
alter table public.payouts enable row level security;

-- Дефекти й облік матеріалів веде вся бригада обʼєкта, видаляють власник і прораб
create policy defects_read on public.defects for select to authenticated using (can_see_object(object_id));
create policy defects_insert on public.defects for insert to authenticated with check (can_see_object(object_id));
create policy defects_update on public.defects for update to authenticated using (can_see_object(object_id)) with check (can_see_object(object_id));
create policy defects_delete on public.defects for delete to authenticated using (can_manage_object(object_id));
create policy stock_read on public.stock_items for select to authenticated using (can_see_object(object_id));
create policy stock_insert on public.stock_items for insert to authenticated with check (can_see_object(object_id));
create policy stock_update on public.stock_items for update to authenticated using (can_see_object(object_id)) with check (can_see_object(object_id));
create policy stock_delete on public.stock_items for delete to authenticated using (can_manage_object(object_id));
-- Заявку може створити кожен на обʼєкті, рішення ухвалюють власник і прораб
create policy matreq_read on public.material_requests for select to authenticated using (can_see_object(object_id));
create policy matreq_insert on public.material_requests for insert to authenticated with check (can_see_object(object_id));
create policy matreq_update on public.material_requests for update to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy matreq_delete on public.material_requests for delete to authenticated using (can_manage_object(object_id));
-- Виплати майстрам бачать лише власник і прораб
create policy payouts_all on public.payouts for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));

-- Сторінка клієнта: додаємо кошторис, дефекти, відгук, контакти компанії
create or replace function public.client_view(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o objects; r jsonb;
begin
  select * into o from objects where client_token = p_token;
  if not found then return null; end if;
  select jsonb_build_object(
    'object', to_jsonb(o) - 'tg_bind_code' - 'telegram_chat_id' - 'door_code' - 'worker_ids'
      || jsonb_build_object('budget_total', (select budget_total from object_finance where object_id = o.id)),
    'estimate', coalesce((select estimate from object_finance where object_id = o.id), '[]'),
    'estimate_note', coalesce((select estimate_note from object_finance where object_id = o.id), ''),
    'company', (select jsonb_build_object('id', id, 'name', name, 'city', city, 'phone', phone, 'telegram_username', telegram_username, 'about', about) from companies where id = o.company_id),
    'client', (select to_jsonb(c) from clients c where c.id = o.client_id),
    'foreman', (select jsonb_build_object('id', id, 'full_name', full_name, 'trade', trade, 'telegram_username', telegram_username, 'phone', phone) from members where id = o.foreman_id),
    'workers', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'full_name', full_name, 'trade', trade)) from members where id = any(o.worker_ids)), '[]'),
    'stages', coalesce((select jsonb_agg(to_jsonb(s) order by s.position) from stages s where s.object_id = o.id), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(x) order by x.date desc) from reports x where x.object_id = o.id and x.status = 'sent'), '[]'),
    'entries', coalesce((select jsonb_agg(to_jsonb(e) - 'telegram_message_id' order by e.created_at desc) from entries e where e.object_id = o.id and (e.in_passport or e.hidden_work
        or exists (select 1 from reports x where x.object_id = o.id and x.status = 'sent' and x.media_ids && e.media_ids))), '[]'),
    'changes', coalesce((select jsonb_agg(to_jsonb(c) order by c.number desc) from changes c where c.object_id = o.id and c.status <> 'cancelled'), '[]'),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) order by p.position) from payments p where p.object_id = o.id), '[]'),
    'receipts', coalesce((select jsonb_agg(to_jsonb(p) order by p.purchased_on desc) from receipts p where p.object_id = o.id and p.paid_by = 'client'), '[]'),
    'floors', coalesce((select jsonb_agg(to_jsonb(f) order by f.position) from floors f where f.object_id = o.id), '[]'),
    'rooms', coalesce((select jsonb_agg(to_jsonb(f) order by f.position) from rooms f where f.object_id = o.id), '[]'),
    'pins', coalesce((select jsonb_agg(to_jsonb(f)) from pins f where f.object_id = o.id), '[]'),
    'materials', coalesce((select jsonb_agg(to_jsonb(f)) from materials f where f.object_id = o.id), '[]'),
    'warranty', coalesce((select jsonb_agg(to_jsonb(w) order by w.created_at desc) from warranty_requests w where w.object_id = o.id), '[]'),
    'reminders', coalesce((select jsonb_agg(to_jsonb(w) order by w.due_on) from reminders w where w.object_id = o.id), '[]'),
    'defects', coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc) from defects d where d.object_id = o.id), '[]'),
    'media', coalesce((select jsonb_object_agg(m.id, jsonb_build_object('id', m.id, 'mime', m.mime, 'storage_path', m.storage_path, 'width', m.width, 'height', m.height, 'duration', m.duration)) from media m where m.object_id = o.id), '{}')
  ) into r;
  return r;
end $$;

-- Клієнт приймає закритий етап одним натиском
create or replace function public.client_accept_stage(p_token text, p_stage uuid, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o objects; v_name text;
begin
  select * into o from objects where client_token = p_token;
  if not found then raise exception 'Посилання недійсне'; end if;
  select full_name into v_name from clients where id = o.client_id;
  update stages set accepted_at = now(), accepted_by = coalesce(v_name, 'Клієнт'), client_note = left(coalesce(p_note, ''), 1000)
  where id = p_stage and object_id = o.id and status = 'done' and accepted_at is null;
  if not found then raise exception 'Цей етап ще не закрито або вже прийнято'; end if;
end $$;

-- Клієнт повідомляє про недолік на етапі: зʼявляється дефект для бригади
create or replace function public.client_report_defect(p_token text, p_title text, p_stage uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare o objects; v_name text;
begin
  select * into o from objects where client_token = p_token;
  if not found then raise exception 'Посилання недійсне'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Опишіть, що не так'; end if;
  if (select count(*) from defects where object_id = o.id and source = 'client' and created_at > now() - interval '1 day') >= 20 then raise exception 'Забагато повідомлень за добу'; end if;
  select full_name into v_name from clients where id = o.client_id;
  insert into defects(object_id, title, stage_id, source, created_by_name)
  values (o.id, left(p_title, 500), (select id from stages where id = p_stage and object_id = o.id), 'client', coalesce(v_name, 'Клієнт'));
end $$;

-- Відгук після здачі; згода на портфоліо дає сам клієнт
create or replace function public.client_review(p_token text, p_rating int, p_text text, p_public boolean) returns void
language plpgsql security definer set search_path = public as $$
declare o objects; v_name text;
begin
  select * into o from objects where client_token = p_token;
  if not found then raise exception 'Посилання недійсне'; end if;
  if o.status not in ('handed_over','warranty') then raise exception 'Відгук можна залишити після здачі робіт'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'Оцінка від 1 до 5'; end if;
  select full_name into v_name from clients where id = o.client_id;
  update objects set review = jsonb_build_object('rating', p_rating, 'text', left(coalesce(p_text, ''), 2000), 'public_ok', coalesce(p_public, false),
    'name', split_part(coalesce(v_name, 'Клієнт'), ' ', 1), 'at', now()) where id = o.id;
end $$;

-- Заявка на замір з сайту бригади: новий клієнт і обʼєкт у статусі «Замір»
create or replace function public.submit_lead(p_token text, p_name text, p_phone text, p_address text, p_kind text, p_note text, p_lat double precision, p_lng double precision) returns void
language plpgsql security definer set search_path = public as $$
declare c companies; v_client uuid;
begin
  select * into c from companies where lead_token = p_token;
  if not found then raise exception 'Форма недійсна'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = '' or coalesce(trim(p_address), '') = '' then raise exception 'Вкажіть імʼя, телефон і адресу'; end if;
  if (select count(*) from objects where company_id = c.id and lead_source = 'form' and created_at > now() - interval '1 hour') >= 20 then raise exception 'Забагато заявок, спробуйте пізніше'; end if;
  insert into clients(company_id, full_name, phone) values (c.id, left(p_name, 120), left(p_phone, 40)) returning id into v_client;
  insert into objects(company_id, title, city, kind, status, client_id, lat, lng, lead_note, lead_source)
  values (c.id, left(p_address, 200), c.city, coalesce(nullif(p_kind, ''), 'Квартира'), 'lead', v_client, p_lat, p_lng, left(coalesce(p_note, ''), 2000), 'form');
end $$;

create or replace function public.lead_company(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', name, 'city', city, 'phone', phone, 'about', about) from companies where lead_token = p_token
$$;

-- Портфоліо: зданий ремонт з відгуком, якщо клієнт дав згоду
create or replace function public.public_objects(p_company uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id, 'district', o.district, 'city', o.city, 'kind', o.kind, 'area_m2', o.area_m2, 'finished_on', o.handed_over_at,
    'lat', round(o.lat::numeric, 2), 'lng', round(o.lng::numeric, 2),
    'review', case when (o.review->>'public_ok')::boolean then o.review - 'public_ok' else null end,
    'before', (select m.id from entries e join media m on m.id = e.media_ids[1] where e.object_id = o.id and cardinality(e.media_ids) > 0 order by e.created_at asc limit 1),
    'after', (select m.id from entries e join media m on m.id = e.media_ids[1] where e.object_id = o.id and e.in_passport and cardinality(e.media_ids) > 0 order by e.created_at desc limit 1)
  )), '[]')
  from objects o join companies c on c.id = o.company_id
  where o.company_id = p_company and c.public_map and o.status in ('handed_over','warranty')
    and (o.public_on_map or coalesce((o.review->>'public_ok')::boolean, false))
$$;

revoke execute on function public.client_accept_stage(text, uuid, text), public.client_report_defect(text, text, uuid), public.client_review(text, int, text, boolean),
  public.submit_lead(text, text, text, text, text, text, double precision, double precision), public.lead_company(text) from public;
grant execute on function public.client_accept_stage(text, uuid, text), public.client_report_defect(text, text, uuid), public.client_review(text, int, text, boolean),
  public.submit_lead(text, text, text, text, text, text, double precision, double precision), public.lead_company(text) to anon, authenticated;
