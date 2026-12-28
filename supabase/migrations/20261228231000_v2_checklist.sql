-- Майстер відмічає чек-лист етапу на своєму обʼєкті (змінювати сам етап він не може)
create or replace function public.stage_checklist(p_stage uuid, p_checklist jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_obj uuid;
begin
  select object_id into v_obj from stages where id = p_stage and status <> 'done';
  if v_obj is null then raise exception 'Етап уже закрито'; end if;
  if not can_see_object(v_obj) then raise exception 'Немає прав на цю дію'; end if;
  if jsonb_typeof(p_checklist) <> 'array' or jsonb_array_length(p_checklist) > 60 then raise exception 'Неправильний чек-лист'; end if;
  update stages set checklist = p_checklist where id = p_stage;
end $$;
revoke execute on function public.stage_checklist(uuid, jsonb) from public, anon;
grant execute on function public.stage_checklist(uuid, jsonb) to authenticated;
