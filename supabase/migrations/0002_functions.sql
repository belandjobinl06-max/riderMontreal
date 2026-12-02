-- =====================================================================
-- RIDER MONTRÉAL — 0002 : fonctions, triggers et procédures métier
-- =====================================================================

-- ----------------------- Utilitaires génériques ---------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- -------------------------- Rôles applicatifs -----------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and not is_suspended
  );
$$;

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'moderateur') and not is_suspended
  );
$$;

create or replace function public.is_active_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and not is_suspended and deleted_at is null
  );
$$;

create or replace function public.is_conversation_member(p_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation and user_id = auth.uid()
  );
$$;

create or replace function public.is_group_member(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = auth.uid()
  );
$$;

create or replace function public.can_view_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group
      and (
        not g.is_private
        or exists (
          select 1 from public.group_members m
          where m.group_id = g.id and m.user_id = auth.uid()
        )
        or public.is_moderator()
      )
  );
$$;

-- --------------------- Création automatique du profil ---------------
-- Le profil est créé à l'inscription, à partir des métadonnées
-- fournies par l'application (username, display_name).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_username text;
  v_display  text;
begin
  v_username := nullif(trim(new.raw_user_meta_data ->> 'username'), '');
  if v_username is null then
    v_username := 'rider_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  v_username := regexp_replace(lower(v_username), '[^a-z0-9._]', '', 'g');
  if length(v_username) < 3 then
    v_username := 'rider_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  v_display := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');

  insert into public.profiles (id, username, display_name, city)
  values (new.id, v_username, coalesce(v_display, v_username), 'Montréal')
  on conflict ((lower(username))) do nothing;

  if not found then
    insert into public.profiles (id, username, display_name, city)
    values (new.id, v_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4),
            coalesce(v_display, v_username), 'Montréal')
    on conflict do nothing;
  end if;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------- Horodatages ------------------------------
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists vehicles_touch on public.vehicles;
create trigger vehicles_touch before update on public.vehicles
  for each row execute function public.touch_updated_at();

-- --------------------- Compteurs dénormalisés -----------------------
create or replace function public.on_post_like_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

drop trigger if exists post_likes_counter on public.post_likes;
create trigger post_likes_counter
  after insert or delete on public.post_likes
  for each row execute function public.on_post_like_change();

create or replace function public.on_comment_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_author uuid;
  v_post   public.posts;
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id;
    select * into v_post from public.posts where id = new.post_id;
    if v_post.id is not null then
      perform public.push_notification(
        v_post.author_id, new.author_id, 'commentaire',
        'Nouveau commentaire',
        left(new.content, 120),
        'post', new.post_id
      );
    end if;
  elsif tg_op = 'DELETE' then
    update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

drop trigger if exists comments_counter on public.comments;
create trigger comments_counter
  after insert or delete on public.comments
  for each row execute function public.on_comment_change();

create or replace function public.on_group_member_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.groups set member_count = member_count + 1 where id = new.group_id;
    if auth.uid() is not null and auth.uid() <> new.user_id then
      perform public.push_notification(
        new.user_id, auth.uid(), 'invitation_groupe',
        'Invitation à un groupe',
        (select name from public.groups where id = new.group_id),
        'groupe', new.group_id
      );
    end if;
  elsif tg_op = 'DELETE' then
    update public.groups set member_count = greatest(member_count - 1, 0) where id = old.group_id;
  end if;
  return null;
end $$;

drop trigger if exists group_members_counter on public.group_members;
create trigger group_members_counter
  after insert or delete on public.group_members
  for each row execute function public.on_group_member_change();

create or replace function public.on_ride_participant_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_ride public.rides;
begin
  if tg_op = 'INSERT' then
    update public.rides set participant_count = participant_count + 1 where id = new.ride_id;
    select * into v_ride from public.rides where id = new.ride_id;
    if v_ride.id is not null and v_ride.created_by <> new.user_id then
      perform public.push_notification(
        v_ride.created_by, new.user_id, 'participation_sortie',
        'Nouveau participant',
        'Quelqu''un rejoint ta sortie « ' || v_ride.title || ' »',
        'sortie', new.ride_id
      );
    end if;
  elsif tg_op = 'DELETE' then
    update public.rides set participant_count = greatest(participant_count - 1, 0)
      where id = old.ride_id;
  end if;
  return null;
end $$;

drop trigger if exists ride_participants_counter on public.ride_participants;
create trigger ride_participants_counter
  after insert or delete on public.ride_participants
  for each row execute function public.on_ride_participant_change();

-- Le propriétaire d'un groupe en devient membre d'office.
create or replace function public.on_group_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.owner_id, 'proprietaire')
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists groups_owner_membership on public.groups;
create trigger groups_owner_membership
  after insert on public.groups
  for each row execute function public.on_group_created();

-- Le créateur d'une sortie y est inscrit d'office.
create or replace function public.on_ride_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.ride_participants (ride_id, user_id)
  values (new.id, new.created_by)
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists rides_creator_participant on public.rides;
create trigger rides_creator_participant
  after insert on public.rides
  for each row execute function public.on_ride_created();

-- ------------------------- Notifications ----------------------------
create or replace function public.push_notification(
  p_user uuid,
  p_actor uuid,
  p_type public.notification_type,
  p_title text,
  p_body text,
  p_entity_type text default null,
  p_entity_id uuid default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = p_actor then
    return;
  end if;
  insert into public.notifications (user_id, actor_id, type, title, body, entity_type, entity_id)
  values (p_user, p_actor, p_type, p_title, left(coalesce(p_body, ''), 240),
          p_entity_type, p_entity_id);
end $$;

revoke all on function public.push_notification(uuid, uuid, public.notification_type, text, text, text, uuid) from public;

create or replace function public.on_follow_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.push_notification(
    new.following_id, new.follower_id, 'abonne',
    'Nouvel abonné',
    'Quelqu''un s''est abonné à ton profil',
    'profil', new.follower_id
  );
  return null;
end $$;

drop trigger if exists follows_notify on public.follows;
create trigger follows_notify
  after insert on public.follows
  for each row execute function public.on_follow_created();

create or replace function public.on_message_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_member uuid;
begin
  update public.conversations set last_message_at = new.created_at
    where id = new.conversation_id;

  for v_member in
    select user_id from public.conversation_members
    where conversation_id = new.conversation_id and user_id <> new.sender_id
  loop
    perform public.push_notification(
      v_member, new.sender_id, 'message',
      'Nouveau message',
      case when new.content <> '' then left(new.content, 120) else 'Photo' end,
      'conversation', new.conversation_id
    );
  end loop;
  return null;
end $$;

drop trigger if exists messages_notify on public.messages;
create trigger messages_notify
  after insert on public.messages
  for each row execute function public.on_message_created();

create or replace function public.on_ride_created_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_follower uuid;
begin
  if new.group_id is not null then
    for v_follower in
      select user_id from public.group_members where group_id = new.group_id
    loop
      perform public.push_notification(
        v_follower, new.created_by, 'nouvelle_sortie',
        'Nouvelle sortie de groupe',
        new.title || ' — ' || to_char(new.starts_at, 'DD/MM/YYYY HH24:MI'),
        'sortie', new.id
      );
    end loop;
  else
    for v_follower in
      select follower_id from public.follows where following_id = new.created_by
    loop
      perform public.push_notification(
        v_follower, new.created_by, 'nouvelle_sortie',
        'Nouvelle sortie',
        new.title || ' — ' || to_char(new.starts_at, 'DD/MM/YYYY HH24:MI'),
        'sortie', new.id
      );
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists rides_notify on public.rides;
create trigger rides_notify
  after insert on public.rides
  for each row execute function public.on_ride_created_notify();

create or replace function public.on_report_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_admin uuid;
begin
  for v_admin in
    select id from public.profiles where role = 'admin' and not is_suspended
  loop
    perform public.push_notification(
      v_admin, new.reporter_id, 'moderation',
      'Nouveau signalement',
      new.reason,
      'signalement', new.id
    );
  end loop;
  return null;
end $$;

drop trigger if exists reports_notify on public.reports;
create trigger reports_notify
  after insert on public.reports
  for each row execute function public.on_report_created();

-- ----------------------- Procédures applicatives --------------------
-- Ouvre (ou retrouve) la conversation privée entre deux membres.
create or replace function public.get_or_create_conversation(p_other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'authentification_requise';
  end if;
  if p_other = v_uid then
    raise exception 'destinataire_invalide';
  end if;

  select c.id into v_id
  from public.conversations c
  join public.conversation_members m1
    on m1.conversation_id = c.id and m1.user_id = v_uid
  join public.conversation_members m2
    on m2.conversation_id = c.id and m2.user_id = p_other
  limit 1;

  if v_id is not null then
    return v_id;
  end if;

  insert into public.conversations (created_by) values (v_uid) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id)
  values (v_id, v_uid), (v_id, p_other);

  return v_id;
end $$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.conversation_members
    set last_read_at = now()
    where conversation_id = p_conversation and user_id = auth.uid();
end $$;

create or replace function public.mark_all_notifications_read()
returns void language sql security definer set search_path = public as $$
  update public.notifications set is_read = true
  where user_id = auth.uid() and is_read = false;
$$;

-- ---------------------- Suppression de compte -----------------------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare v uuid := auth.uid();
begin
  if v is null then
    raise exception 'authentification_requise';
  end if;

  delete from public.posts where author_id = v;
  delete from public.comments where author_id = v;
  delete from public.messages where sender_id = v;
  delete from public.group_messages where sender_id = v;
  delete from public.vehicles where owner_id = v;
  delete from public.live_locations where user_id = v;
  delete from public.follows where follower_id = v or following_id = v;

  update public.profiles set
    username = 'supprime_' || substr(replace(v::text, '-', ''), 1, 8),
    display_name = 'Compte supprimé',
    bio = '',
    avatar_url = null,
    city = 'Montréal',
    is_suspended = true,
    gps_sharing_enabled = false,
    deleted_at = now()
  where id = v;
end $$;

-- ---------------------- Actions de modération -----------------------
create or replace function public.admin_set_suspension(
  p_user uuid, p_suspended boolean, p_reason text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'acces_refuse';
  end if;
  update public.profiles
    set is_suspended = p_suspended,
        suspended_reason = case when p_suspended then p_reason else null end
    where id = p_user;
  if p_suspended then
    delete from public.live_locations where user_id = p_user;
  end if;
  perform public.push_notification(
    p_user, auth.uid(), 'moderation',
    case when p_suspended then 'Compte suspendu' else 'Compte réactivé' end,
    coalesce(p_reason, ''), 'profil', p_user
  );
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'acces_refuse';
  end if;
  update public.profiles set role = p_role where id = p_user;
end $$;

create or replace function public.admin_moderate_post(p_post uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_post public.posts;
begin
  if not public.is_moderator() then
    raise exception 'acces_refuse';
  end if;
  update public.posts set is_hidden = p_hidden where id = p_post returning * into v_post;
  if v_post.id is not null then
    perform public.push_notification(
      v_post.author_id, auth.uid(), 'moderation',
      case when p_hidden then 'Publication masquée' else 'Publication rétablie' end,
      'Décision de modération', 'post', p_post
    );
  end if;
end $$;

-- --------------------- Contrainte différée --------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'posts_ride_fk'
  ) then
    alter table public.posts
      add constraint posts_ride_fk foreign key (ride_id)
      references public.rides (id) on delete set null;
  end if;
end $$;
