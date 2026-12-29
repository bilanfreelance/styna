-- Етап не можна прийняти, доки на ньому є невиправлений дефект
create or replace function public.client_accept_stage(p_token text, p_stage uuid, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o objects; v_name text;
begin
  select * into o from objects where client_token = p_token;
  if not found then raise exception 'Посилання недійсне'; end if;
  if exists (select 1 from defects where stage_id = p_stage and object_id = o.id and status = 'open') then
    raise exception 'На етапі є невиправлене зауваження. Приймете після виправлення.';
  end if;
  select full_name into v_name from clients where id = o.client_id;
  update stages set accepted_at = now(), accepted_by = coalesce(v_name, 'Клієнт'), client_note = left(coalesce(p_note, ''), 1000)
  where id = p_stage and object_id = o.id and status = 'done' and accepted_at is null;
  if not found then raise exception 'Цей етап ще не закрито або вже прийнято'; end if;
end $$;
