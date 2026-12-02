-- =====================================================================
-- RIDER MONTRÉAL — 0003 : sécurité niveau ligne (RLS)
-- Chaque table est protégée. Aucune donnée privée n'est lisible sans
-- autorisation explicite.
-- =====================================================================

-- Empêche l'auto-promotion : seul un admin peut changer role / suspension.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    new.is_suspended := old.is_suspended;
    new.suspended_reason := old.suspended_reason;
    new.deleted_at := old.deleted_at;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- ----------------------------- Profils ------------------------------
alter table public.profiles enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (deleted_at is null or id = auth.uid() or public.is_moderator());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'rider' and is_suspended = false);

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- --------------------------- Abonnements ----------------------------
alter table public.follows enable row level security;

drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select to authenticated
  using (true);

drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and public.is_active_member());

drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete to authenticated
  using (follower_id = auth.uid() or public.is_admin());

-- ----------------------------- Groupes ------------------------------
alter table public.groups enable row level security;

drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups for select to authenticated
  using (public.can_view_group(id) or public.is_moderator());

drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated
  with check (owner_id = auth.uid() and public.is_active_member());

drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists groups_delete on public.groups;
create policy groups_delete on public.groups for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

alter table public.group_members enable row level security;

drop policy if exists group_members_select on public.group_members;
create policy group_members_select on public.group_members for select to authenticated
  using (public.can_view_group(group_id) or public.is_moderator());

drop policy if exists group_members_insert on public.group_members;
create policy group_members_insert on public.group_members for insert to authenticated
  with check (
    public.is_active_member()
    and (
      (user_id = auth.uid() and public.can_view_group(group_id))
      or exists (
        select 1 from public.groups g
        where g.id = group_id and (g.owner_id = auth.uid() or public.is_admin())
      )
    )
  );

drop policy if exists group_members_update on public.group_members;
create policy group_members_update on public.group_members for update to authenticated
  using (exists (select 1 from public.groups g where g.id = group_id and g.owner_id = auth.uid())
         or public.is_admin())
  with check (exists (select 1 from public.groups g where g.id = group_id and g.owner_id = auth.uid())
              or public.is_admin());

drop policy if exists group_members_delete on public.group_members;
create policy group_members_delete on public.group_members for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.groups g where g.id = group_id and g.owner_id = auth.uid())
    or public.is_admin()
  );

alter table public.group_messages enable row level security;

drop policy if exists group_messages_select on public.group_messages;
create policy group_messages_select on public.group_messages for select to authenticated
  using (public.is_group_member(group_id) or public.is_moderator());

drop policy if exists group_messages_insert on public.group_messages;
create policy group_messages_insert on public.group_messages for insert to authenticated
  with check (
    sender_id = auth.uid() and public.is_group_member(group_id) and public.is_active_member()
  );

drop policy if exists group_messages_delete on public.group_messages;
create policy group_messages_delete on public.group_messages for delete to authenticated
  using (sender_id = auth.uid() or public.is_moderator());

-- --------------------------- Publications ---------------------------
alter table public.posts enable row level security;

drop policy if exists posts_select on public.posts;
create policy posts_select on public.posts for select to authenticated
  using (
    (group_id is null or public.can_view_group(group_id))
    and (not is_hidden or author_id = auth.uid() or public.is_moderator())
  );

drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_active_member()
    and (group_id is null or public.is_group_member(group_id))
  );

drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_moderator());

alter table public.post_likes enable row level security;

drop policy if exists post_likes_select on public.post_likes;
create policy post_likes_select on public.post_likes for select to authenticated
  using (true);

drop policy if exists post_likes_insert on public.post_likes;
create policy post_likes_insert on public.post_likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member());

drop policy if exists post_likes_delete on public.post_likes;
create policy post_likes_delete on public.post_likes for delete to authenticated
  using (user_id = auth.uid());

alter table public.comments enable row level security;

drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select to authenticated
  using (
    not is_hidden
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.group_id is null or public.can_view_group(p.group_id))
        and (not p.is_hidden or p.author_id = auth.uid() or public.is_moderator())
    )
  );

drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_active_member()
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.group_id is null or public.can_view_group(p.group_id))
        and (not p.is_hidden or p.author_id = auth.uid() or public.is_moderator())
    )
  );

drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (
    author_id = auth.uid()
    or public.is_moderator()
    or exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  );

-- --------------------------- Messagerie -----------------------------
alter table public.conversations enable row level security;

drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select to authenticated
  using (public.is_conversation_member(id));

drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations for insert to authenticated
  with check (created_by = auth.uid() and public.is_active_member());

alter table public.conversation_members enable row level security;

drop policy if exists conversation_members_select on public.conversation_members;
create policy conversation_members_select on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists conversation_members_insert on public.conversation_members;
create policy conversation_members_insert on public.conversation_members for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists conversation_members_update on public.conversation_members;
create policy conversation_members_update on public.conversation_members for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists conversation_members_delete on public.conversation_members;
create policy conversation_members_delete on public.conversation_members for delete to authenticated
  using (user_id = auth.uid());

alter table public.messages enable row level security;

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id)
    and public.is_active_member()
  );

drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated
  using (sender_id = auth.uid());

-- ----------------------- Sorties / événements -----------------------
alter table public.rides enable row level security;

drop policy if exists rides_select on public.rides;
create policy rides_select on public.rides for select to authenticated
  using (group_id is null or public.can_view_group(group_id));

drop policy if exists rides_insert on public.rides;
create policy rides_insert on public.rides for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_active_member()
    and (group_id is null or public.is_group_member(group_id))
  );

drop policy if exists rides_update on public.rides;
create policy rides_update on public.rides for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists rides_delete on public.rides;
create policy rides_delete on public.rides for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

alter table public.ride_participants enable row level security;

drop policy if exists ride_participants_select on public.ride_participants;
create policy ride_participants_select on public.ride_participants for select to authenticated
  using (true);

drop policy if exists ride_participants_insert on public.ride_participants;
create policy ride_participants_insert on public.ride_participants for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member());

drop policy if exists ride_participants_delete on public.ride_participants;
create policy ride_participants_delete on public.ride_participants for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.rides r where r.id = ride_id and r.created_by = auth.uid())
  );

-- ------------------------------ Garage ------------------------------
alter table public.vehicles enable row level security;

drop policy if exists vehicles_select on public.vehicles;
create policy vehicles_select on public.vehicles for select to authenticated
  using (true);

drop policy if exists vehicles_insert on public.vehicles;
create policy vehicles_insert on public.vehicles for insert to authenticated
  with check (owner_id = auth.uid() and public.is_active_member());

drop policy if exists vehicles_update on public.vehicles;
create policy vehicles_update on public.vehicles for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists vehicles_delete on public.vehicles;
create policy vehicles_delete on public.vehicles for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- ----------------------- Position GPS en direct ---------------------
alter table public.live_locations enable row level security;

-- Lecture uniquement des positions réellement partagées, non expirées.
drop policy if exists live_locations_select on public.live_locations;
create policy live_locations_select on public.live_locations for select to authenticated
  using (
    is_visible
    and (expires_at is null or expires_at > now())
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and not p.is_suspended and p.deleted_at is null
    )
  );

drop policy if exists live_locations_insert on public.live_locations;
create policy live_locations_insert on public.live_locations for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member());

drop policy if exists live_locations_update on public.live_locations;
create policy live_locations_update on public.live_locations for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists live_locations_delete on public.live_locations;
create policy live_locations_delete on public.live_locations for delete to authenticated
  using (user_id = auth.uid());

-- -------------------------- Notifications ---------------------------
alter table public.notifications enable row level security;

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- --------------------------- Signalements ---------------------------
alter table public.reports enable row level security;

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_moderator());

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_active_member());

drop policy if exists reports_update on public.reports;
create policy reports_update on public.reports for update to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

drop policy if exists reports_delete on public.reports;
create policy reports_delete on public.reports for delete to authenticated
  using (public.is_admin());
