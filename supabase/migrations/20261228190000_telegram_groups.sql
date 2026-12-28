-- Альбоми фото з Telegram: кілька повідомлень з одним media_group_id стають одним записом
alter table public.entries add column if not exists telegram_group_id text;
create index if not exists entries_tg_group on public.entries (object_id, telegram_group_id) where telegram_group_id is not null;
