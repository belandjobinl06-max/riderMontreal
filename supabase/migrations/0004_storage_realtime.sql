-- =====================================================================
-- RIDER MONTRÉAL — 0004 : stockage (photos/vidéos), realtime, grants
-- =====================================================================

-- Conversion sûre d'un segment de chemin en uuid (dossiers storage).
create or replace function public.safe_uuid(p_text text)
returns uuid language plpgsql immutable as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end $$;

-- ----------------------------- Buckets ------------------------------
insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', true),
  ('publications', 'publications', true),
  ('vehicules', 'vehicules', true),
  ('groupes', 'groupes', true),
  ('sorties', 'sorties', true),
  ('messages', 'messages', false)
on conflict (id) do nothing;

-- ---------------------- Avatars (lecture publique) ------------------
drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ------------- Publications / véhicules / groupes / sorties ---------
do $$
declare
  v_bucket text;
begin
  foreach v_bucket in array array['publications', 'vehicules', 'groupes', 'sorties'] loop
    execute format($f$
      drop policy if exists %I on storage.objects;
      create policy %I on storage.objects for select using (bucket_id = %L);
    $f$, v_bucket || '_read', v_bucket || '_read', v_bucket);

    execute format($f$
      drop policy if exists %I on storage.objects;
      create policy %I on storage.objects for insert to authenticated
        with check (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text);
    $f$, v_bucket || '_insert', v_bucket || '_insert', v_bucket);

    execute format($f$
      drop policy if exists %I on storage.objects;
      create policy %I on storage.objects for update to authenticated
        using (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text);
    $f$, v_bucket || '_update', v_bucket || '_update', v_bucket);

    execute format($f$
      drop policy if exists %I on storage.objects;
      create policy %I on storage.objects for delete to authenticated
        using (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text);
    $f$, v_bucket || '_delete', v_bucket || '_delete', v_bucket);
  end loop;
end $$;

-- ------------- Messages (privé : membres de la conversation) --------
drop policy if exists messages_media_read on storage.objects;
create policy messages_media_read on storage.objects for select to authenticated
  using (
    bucket_id = 'messages'
    and public.is_conversation_member(public.safe_uuid((storage.foldername(name))[1]))
  );

drop policy if exists messages_media_insert on storage.objects;
create policy messages_media_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'messages'
    and public.is_conversation_member(public.safe_uuid((storage.foldername(name))[1]))
  );

drop policy if exists messages_media_delete on storage.objects;
create policy messages_media_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'messages'
    and public.is_conversation_member(public.safe_uuid((storage.foldername(name))[1]))
  );

-- ----------------------------- Realtime -----------------------------
do $$
declare
  v_table text;
  v_tables text[] := array[
    'posts', 'comments', 'post_likes', 'messages', 'conversations',
    'group_messages', 'notifications', 'live_locations', 'rides',
    'ride_participants', 'group_members'
  ];
begin
  foreach v_table in array v_tables loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end $$;

alter table public.live_locations replica identity full;
alter table public.messages replica identity full;
alter table public.group_messages replica identity full;
alter table public.notifications replica identity full;

-- ------------------------------ Grants ------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke all on function public.push_notification(uuid, uuid, public.notification_type, text, text, text, uuid) from anon, authenticated;
