-- Styna 1.0 — схема бази для ремонтних бригад
-- Ролі: owner (власник), foreman (прораб), worker (майстер). Клієнт заходить без акаунта, за секретним посиланням (client_token).
-- Гроші (кошторис, зміни, оплати, чеки) бачать лише власник і прораб.

create extension if not exists pgcrypto;

-- ───────────── таблиці ─────────────
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default '',
  about text not null default '',
  phone text not null default '',
  telegram_username text not null default '',
  public_map boolean not null default false,
  warranty_counter int not null default 0,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null default '',
  full_name text not null default '',
  role text not null check (role in ('owner','foreman','worker')),
  trade text not null default '',
  phone text not null default '',
  telegram_username text not null default '',
  telegram_user_id bigint,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, email)
);
create index on public.members (user_id);
create index on public.members (lower(email));

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  full_name text not null,
  phone text not null default '',
  email text not null default '',
  telegram_username text not null default '',
  created_at timestamptz not null default now()
);

create table public.objects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title text not null,
  apartment text not null default '',
  city text not null default '',
  district text not null default '',
  lat double precision,
  lng double precision,
  kind text not null default 'Квартира',
  area_m2 numeric,
  status text not null default 'lead' check (status in ('lead','estimate','in_progress','handed_over','warranty')),
  start_date date,
  due_date date,
  handed_over_at date,
  warranty_months int not null default 24,
  warranty_scope text not null default '',
  client_id uuid references public.clients(id) on delete set null,
  foreman_id uuid references public.members(id) on delete set null,
  worker_ids uuid[] not null default '{}',
  entrance text not null default '',
  door_code text not null default '',
  notes text not null default '',
  public_on_map boolean not null default false,
  client_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  tg_bind_code text not null unique default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6)),
  telegram_chat_id bigint unique,
  telegram_chat_title text not null default '',
  created_at timestamptz not null default now()
);
create index on public.objects (company_id);

-- Кошторис окремо, щоб майстри не бачили суми
create table public.object_finance (
  object_id uuid primary key references public.objects(id) on delete cascade,
  budget_total numeric not null default 0
);

create table public.stages (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  position int not null default 1,
  name text not null,
  starts_on date,
  ends_on date,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  progress int not null default 0 check (progress between 0 and 100),
  hidden_work boolean not null default false,
  required_photos int not null default 0
);
create index on public.stages (object_id);

create table public.floors (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  name text not null,
  position int not null default 1,
  plan_media_id uuid
);
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  floor_id uuid references public.floors(id) on delete set null,
  name text not null,
  position int not null default 1
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  storage_path text not null,
  mime text not null default 'image/jpeg',
  width int, height int,
  duration numeric not null default 0,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.media (object_id);
alter table public.floors add constraint floors_plan_fk foreign key (plan_media_id) references public.media(id) on delete set null;

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  author_id uuid references public.members(id) on delete set null,
  author_name text not null default '',
  author_trade text not null default '',
  source text not null default 'app' check (source in ('app','telegram','client')),
  kind text not null default 'photo' check (kind in ('photo','voice','text','video')),
  text text not null default '',
  transcript text not null default '',
  room_id uuid references public.rooms(id) on delete set null,
  stage_id uuid references public.stages(id) on delete set null,
  hidden_work boolean not null default false,
  in_passport boolean not null default false,
  layer text,
  media_ids uuid[] not null default '{}',
  duration numeric not null default 0,
  telegram_message_id bigint,
  created_at timestamptz not null default now()
);
create index on public.entries (object_id, created_at desc);

create table public.pins (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  floor_id uuid not null references public.floors(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  x numeric not null, y numeric not null,
  layer text not null default 'other',
  title text not null default '',
  note text not null default '',
  media_id uuid references public.media(id) on delete set null,
  entry_id uuid references public.entries(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.changes (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  number int not null default 0,
  title text not null,
  description text not null default '',
  amount numeric not null default 0,
  extra_days int not null default 0,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text not null default '',
  client_comment text not null default '',
  entry_id uuid references public.entries(id) on delete set null
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  position int not null default 1,
  title text not null,
  amount numeric not null default 0,
  due_on date,
  status text not null default 'planned' check (status in ('planned','paid')),
  paid_at date,
  retention boolean not null default false
);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  media_id uuid references public.media(id) on delete set null,
  shop text not null default '',
  total numeric not null default 0,
  purchased_on date not null default current_date,
  items jsonb not null default '[]',
  recognized boolean not null default false,
  paid_by text not null default 'company' check (paid_by in ('company','client')),
  created_at timestamptz not null default now()
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  name text not null,
  where_used text not null default '',
  batch text not null default '',
  spare text not null default ''
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  date date not null,
  done jsonb not null default '[]',
  next jsonb not null default '[]',
  needs jsonb not null default '[]',
  media_ids uuid[] not null default '{}',
  counts jsonb not null default '{}',
  status text not null default 'draft' check (status in ('draft','sent')),
  sent_at timestamptz,
  author_name text not null default '',
  unique (object_id, date)
);

create table public.warranty_requests (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  number int not null default 0,
  reason text not null default 'other',
  description text not null default '',
  media_id uuid references public.media(id) on delete set null,
  status text not null default 'new' check (status in ('new','scheduled','done')),
  scheduled_for date,
  created_at timestamptz not null default now()
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  due_on date not null,
  text text not null
);

create table public.dispatches (
  id uuid primary key default gen_random_uuid(),
  object_id uuid not null references public.objects(id) on delete cascade,
  member_id uuid references public.members(id) on delete cascade,
  task text not null default '',
  for_date date,
  sent_at timestamptz not null default now()
);

-- ───────────── допоміжні функції доступу ─────────────
create or replace function public.my_role(p_company uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from members where company_id = p_company and user_id = auth.uid() and active limit 1
$$;

create or replace function public.my_member_id(p_company uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from members where company_id = p_company and user_id = auth.uid() and active limit 1
$$;

create or replace function public.can_see_object(p_object uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from objects o join members m on m.company_id = o.company_id
    where o.id = p_object and m.user_id = auth.uid() and m.active
      and (m.role in ('owner','foreman') or m.id = any(o.worker_ids) or m.id = o.foreman_id)
  )
$$;

create or replace function public.can_manage_object(p_object uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from objects o join members m on m.company_id = o.company_id
    where o.id = p_object and m.user_id = auth.uid() and m.active and m.role in ('owner','foreman')
  )
$$;

-- ───────────── RLS ─────────────
alter table public.companies enable row level security;
alter table public.members enable row level security;
alter table public.clients enable row level security;
alter table public.objects enable row level security;
alter table public.object_finance enable row level security;
alter table public.stages enable row level security;
alter table public.floors enable row level security;
alter table public.rooms enable row level security;
alter table public.media enable row level security;
alter table public.entries enable row level security;
alter table public.pins enable row level security;
alter table public.changes enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.materials enable row level security;
alter table public.reports enable row level security;
alter table public.warranty_requests enable row level security;
alter table public.reminders enable row level security;
alter table public.dispatches enable row level security;

create policy companies_read on public.companies for select to authenticated using (my_role(id) is not null);
create policy companies_update on public.companies for update to authenticated using (my_role(id) = 'owner') with check (my_role(id) = 'owner');

create policy members_read on public.members for select to authenticated using (my_role(company_id) is not null);
create policy members_insert on public.members for insert to authenticated with check (my_role(company_id) = 'owner' or (my_role(company_id) = 'foreman' and role = 'worker'));
create policy members_update on public.members for update to authenticated using (my_role(company_id) = 'owner' or (my_role(company_id) = 'foreman' and role = 'worker')) with check (my_role(company_id) = 'owner' or (my_role(company_id) = 'foreman' and role = 'worker'));
create policy members_delete on public.members for delete to authenticated using (my_role(company_id) = 'owner' and user_id is distinct from auth.uid());

create policy clients_read on public.clients for select to authenticated using (my_role(company_id) is not null);
create policy clients_write on public.clients for all to authenticated using (my_role(company_id) in ('owner','foreman')) with check (my_role(company_id) in ('owner','foreman'));

create policy objects_read on public.objects for select to authenticated using (can_see_object(id));
create policy objects_insert on public.objects for insert to authenticated with check (my_role(company_id) in ('owner','foreman'));
create policy objects_update on public.objects for update to authenticated using (can_manage_object(id)) with check (my_role(company_id) in ('owner','foreman'));
create policy objects_delete on public.objects for delete to authenticated using (my_role(company_id) = 'owner');

create policy finance_all on public.object_finance for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));

-- Таблиці, які бачить уся бригада обʼєкта, а змінюють власник і прораб
create policy stages_read on public.stages for select to authenticated using (can_see_object(object_id));
create policy stages_write on public.stages for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy floors_read on public.floors for select to authenticated using (can_see_object(object_id));
create policy floors_write on public.floors for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy rooms_read on public.rooms for select to authenticated using (can_see_object(object_id));
create policy rooms_write on public.rooms for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy materials_read on public.materials for select to authenticated using (can_see_object(object_id));
create policy materials_write on public.materials for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy reports_read on public.reports for select to authenticated using (can_see_object(object_id));
create policy reports_write on public.reports for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));

-- Медіа, записи й мітки може додавати кожен на своєму обʼєкті
create policy media_read on public.media for select to authenticated using (can_see_object(object_id));
create policy media_insert on public.media for insert to authenticated with check (can_see_object(object_id));
create policy media_delete on public.media for delete to authenticated using (can_manage_object(object_id));
create policy entries_read on public.entries for select to authenticated using (can_see_object(object_id));
create policy entries_insert on public.entries for insert to authenticated with check (can_see_object(object_id));
create policy entries_update on public.entries for update to authenticated using (can_manage_object(object_id) or author_id = (select my_member_id(o.company_id) from objects o where o.id = object_id)) with check (can_see_object(object_id));
create policy entries_delete on public.entries for delete to authenticated using (can_manage_object(object_id) or author_id = (select my_member_id(o.company_id) from objects o where o.id = object_id));
create policy pins_read on public.pins for select to authenticated using (can_see_object(object_id));
create policy pins_write on public.pins for all to authenticated using (can_see_object(object_id)) with check (can_see_object(object_id));

-- Гроші: лише власник і прораб
create policy changes_all on public.changes for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy payments_all on public.payments for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy receipts_all on public.receipts for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy warranty_all on public.warranty_requests for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy reminders_all on public.reminders for all to authenticated using (can_manage_object(object_id)) with check (can_manage_object(object_id));
create policy dispatches_read on public.dispatches for select to authenticated using (can_manage_object(object_id) or member_id = (select my_member_id(o.company_id) from objects o where o.id = object_id));
create policy dispatches_write on public.dispatches for insert to authenticated with check (can_manage_object(object_id));

-- ───────────── тригери нумерації ─────────────
create or replace function public.tg_change_number() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.number is null or new.number = 0 then
    select coalesce(max(number), 0) + 1 into new.number from changes where object_id = new.object_id;
  end if;
  return new;
end $$;
create trigger changes_number before insert on public.changes for each row execute function public.tg_change_number();

create or replace function public.tg_warranty_number() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.number is null or new.number = 0 then
    update companies c set warranty_counter = warranty_counter + 1
      from objects o where o.id = new.object_id and c.id = o.company_id
      returning c.warranty_counter into new.number;
  end if;
  return new;
end $$;
create trigger warranty_number before insert on public.warranty_requests for each row execute function public.tg_warranty_number();

-- ───────────── вхід і компанія ─────────────
-- Привʼязати запрошення за Google-поштою до акаунта, що увійшов
create or replace function public.claim_invites() returns setof public.members
language plpgsql security definer set search_path = public as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then return; end if;
  update members set user_id = auth.uid(),
    full_name = case when full_name = '' then coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', full_name) else full_name end
  where user_id is null and lower(email) = v_email and v_email <> '';
  return query select * from members where user_id = auth.uid() and active order by created_at;
end $$;

create or replace function public.create_company(p_name text, p_city text, p_full_name text) returns public.members
language plpgsql security definer set search_path = public as $$
declare v_company uuid; v_member members;
begin
  if auth.uid() is null then raise exception 'Потрібно увійти'; end if;
  if exists (select 1 from members where user_id = auth.uid() and active) then raise exception 'Ви вже в компанії'; end if;
  insert into companies (name, city) values (trim(p_name), coalesce(trim(p_city), '')) returning id into v_company;
  insert into members (company_id, user_id, email, full_name, role, trade)
    values (v_company, auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')), trim(p_full_name), 'owner', 'власник')
    returning * into v_member;
  return v_member;
end $$;

-- ───────────── сторона клієнта (без входу, за посиланням) ─────────────
create or replace function public.client_view(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o objects; r jsonb;
begin
  select * into o from objects where client_token = p_token;
  if not found then return null; end if;
  select jsonb_build_object(
    'object', to_jsonb(o) - 'tg_bind_code' - 'telegram_chat_id' - 'door_code' - 'worker_ids'
      || jsonb_build_object('budget_total', (select budget_total from object_finance where object_id = o.id)),
    'company', (select jsonb_build_object('id', id, 'name', name, 'city', city, 'phone', phone, 'telegram_username', telegram_username) from companies where id = o.company_id),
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
    'media', coalesce((select jsonb_object_agg(m.id, jsonb_build_object('id', m.id, 'mime', m.mime, 'storage_path', m.storage_path, 'width', m.width, 'height', m.height, 'duration', m.duration)) from media m where m.object_id = o.id), '{}')
  ) into r;
  return r;
end $$;

create or replace function public.client_decide(p_token text, p_change uuid, p_decision text, p_comment text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o objects; v_name text;
begin
  select * into o from objects where client_token = p_token;
  if not found then raise exception 'Посилання недійсне'; end if;
  select full_name into v_name from clients where id = o.client_id;
  update changes set status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
    decided_at = now(), decided_by = coalesce(v_name, 'Клієнт'), client_comment = coalesce(p_comment, '')
  where id = p_change and object_id = o.id and status = 'pending';
  if not found then raise exception 'Цю зміну вже вирішено'; end if;
end $$;

create or replace function public.client_undo(p_token text, p_change uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update changes c set status = 'pending', decided_at = null, decided_by = '', client_comment = ''
  from objects o where o.client_token = p_token and c.object_id = o.id and c.id = p_change
    and c.status in ('approved','rejected') and c.decided_at > now() - interval '15 minutes';
  if not found then raise exception 'Скасувати можна протягом 15 хвилин після рішення'; end if;
end $$;

create or replace function public.client_warranty(p_token text, p_reason text, p_description text, p_media uuid default null) returns public.warranty_requests
language plpgsql security definer set search_path = public as $$
declare o objects; w warranty_requests;
begin
  select * into o from objects where client_token = p_token;
  if not found then raise exception 'Посилання недійсне'; end if;
  insert into warranty_requests (object_id, reason, description, media_id)
    values (o.id, coalesce(p_reason, 'other'), left(coalesce(p_description, ''), 2000),
      (select id from media where id = p_media and object_id = o.id))
    returning * into w;
  return w;
end $$;

create or replace function public.client_cancel_warranty(p_token text, p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from warranty_requests w using objects o where o.client_token = p_token and w.object_id = o.id and w.id = p_id and w.status = 'new'
$$;

-- Публічна мапа виконаних обʼєктів для сайту компанії: лише район і округлені координати
create or replace function public.public_objects(p_company uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id, 'district', o.district, 'city', o.city, 'kind', o.kind, 'area_m2', o.area_m2, 'finished_on', o.handed_over_at,
    'lat', round(o.lat::numeric, 2), 'lng', round(o.lng::numeric, 2),
    'before', (select m.id from entries e join media m on m.id = e.media_ids[1] where e.object_id = o.id and cardinality(e.media_ids) > 0 order by e.created_at asc limit 1),
    'after', (select m.id from entries e join media m on m.id = e.media_ids[1] where e.object_id = o.id and e.in_passport and cardinality(e.media_ids) > 0 order by e.created_at desc limit 1)
  )), '[]')
  from objects o join companies c on c.id = o.company_id
  where o.company_id = p_company and c.public_map and o.public_on_map and o.status in ('handed_over','warranty')
$$;
create or replace function public.public_company(p_company uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'name', name, 'city', city, 'phone', phone, 'telegram_username', telegram_username) from companies where id = p_company and public_map
$$;

-- Доступ до функцій
revoke execute on all functions in schema public from public, anon;
grant execute on function public.my_role(uuid), public.my_member_id(uuid), public.can_see_object(uuid), public.can_manage_object(uuid), public.claim_invites(), public.create_company(text, text, text) to authenticated;
grant execute on function public.client_view(text), public.client_decide(text, uuid, text, text), public.client_undo(text, uuid), public.client_warranty(text, text, text, uuid), public.client_cancel_warranty(text, uuid), public.public_objects(uuid), public.public_company(uuid) to anon, authenticated;

-- ───────────── сховище файлів ─────────────
-- Шлях: <company_id>/<object_id>/<uuid>.<ext>. Бакет приватний; клієнт отримує підписані посилання через функцію client-api.
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', false, 26214400) on conflict (id) do nothing;

create policy media_files_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.can_see_object(((storage.foldername(name))[2])::uuid));
create policy media_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_see_object(((storage.foldername(name))[2])::uuid));
create policy media_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.can_manage_object(((storage.foldername(name))[2])::uuid));
