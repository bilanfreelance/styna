-- Файл можна покласти лише в папку своєї компанії: <company_id>/<object_id>/...
alter policy media_files_insert on storage.objects
  with check (
    bucket_id = 'media'
    and public.can_see_object(((storage.foldername(name))[2])::uuid)
    and exists (select 1 from public.objects o where o.id = ((storage.foldername(name))[2])::uuid and o.company_id::text = (storage.foldername(name))[1])
  );
