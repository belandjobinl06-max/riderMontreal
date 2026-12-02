export type UserRole = 'rider' | 'moderateur' | 'admin';
export type MediaType = 'image' | 'video';
export type VehicleType = 'trottinette' | 'moto' | 'velo' | 'autre';
export type GroupRole = 'proprietaire' | 'moderateur' | 'membre';
export type ReportStatus = 'ouvert' | 'en_revision' | 'resolu' | 'rejete';
export type ReportTarget = 'publication' | 'commentaire' | 'profil' | 'groupe' | 'message';
export type NotificationType =
  | 'message'
  | 'commentaire'
  | 'abonne'
  | 'invitation_groupe'
  | 'nouvelle_sortie'
  | 'participation_sortie'
  | 'moderation'
  | 'systeme';

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string;
  city: string;
  avatar_url: string | null;
  role: UserRole;
  is_suspended: boolean;
  suspended_reason: string | null;
  gps_sharing_enabled: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileLite = Pick<
  Profile,
  'id' | 'username' | 'display_name' | 'avatar_url' | 'city' | 'role' | 'is_suspended'
>;

export type Post = {
  id: string;
  author_id: string;
  content: string;
  media_url: string | null;
  media_type: MediaType | null;
  group_id: string | null;
  ride_id: string | null;
  like_count: number;
  comment_count: number;
  is_hidden: boolean;
  created_at: string;
  author?: ProfileLite | null;
  group?: { id: string; name: string } | null;
  liked_by_me?: boolean;
};

export type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  is_hidden: boolean;
  created_at: string;
  author?: ProfileLite | null;
};

export type Conversation = {
  id: string;
  created_by: string | null;
  last_message_at: string;
  created_at: string;
  members: ProfileLite[];
  last_message?: { content: string; sender_id: string; created_at: string; media_url: string | null } | null;
  unread_count?: number;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  media_url: string | null;
  created_at: string;
  sender?: ProfileLite | null;
};

export type Group = {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  city: string;
  cover_url: string | null;
  is_private: boolean;
  member_count: number;
  created_at: string;
  owner?: ProfileLite | null;
  is_member?: boolean;
  my_role?: GroupRole | null;
};

export type GroupMember = {
  group_id: string;
  user_id: string;
  role: GroupRole;
  joined_at: string;
  profile?: ProfileLite | null;
};

export type GroupMessage = {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  media_url: string | null;
  created_at: string;
  sender?: ProfileLite | null;
};

export type Ride = {
  id: string;
  created_by: string;
  group_id: string | null;
  title: string;
  description: string;
  starts_at: string;
  meeting_point: string;
  latitude: number | null;
  longitude: number | null;
  cover_url: string | null;
  participant_count: number;
  created_at: string;
  creator?: ProfileLite | null;
  group?: { id: string; name: string } | null;
  is_participant?: boolean;
};

export type RideParticipant = {
  ride_id: string;
  user_id: string;
  joined_at: string;
  profile?: ProfileLite | null;
};

export type Vehicle = {
  id: string;
  owner_id: string;
  type: VehicleType;
  brand: string;
  model: string;
  year: number | null;
  power: string;
  max_speed_kmh: number | null;
  range_km: number | null;
  description: string;
  photos: string[];
  created_at: string;
  updated_at: string;
  owner?: ProfileLite | null;
};

export type LiveLocation = {
  user_id: string;
  latitude: number;
  longitude: number;
  heading: number | null;
  speed_kmh: number | null;
  accuracy_m: number | null;
  is_visible: boolean;
  expires_at: string | null;
  updated_at: string;
  profile?: ProfileLite | null;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: NotificationType;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
  actor?: ProfileLite | null;
};

export type Report = {
  id: string;
  reporter_id: string;
  target_type: ReportTarget;
  target_id: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  reporter?: ProfileLite | null;
};

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  trottinette: 'Trottinette électrique',
  moto: 'Moto',
  velo: 'Vélo électrique',
  autre: 'Autre véhicule',
};
