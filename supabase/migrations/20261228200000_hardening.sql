-- Тригерні функції не мають викликатися через API напряму.
revoke execute on function public.tg_change_number() from public, anon, authenticated;
revoke execute on function public.tg_warranty_number() from public, anon, authenticated;
-- Службові функції RLS потрібні лише авторизованим користувачам.
revoke execute on function public.can_manage_object(uuid) from public, anon;
revoke execute on function public.can_see_object(uuid) from public, anon;
revoke execute on function public.my_role(uuid) from public, anon;
revoke execute on function public.my_member_id(uuid) from public, anon;
revoke execute on function public.claim_invites() from public, anon;
revoke execute on function public.create_company(text, text, text) from public, anon;
