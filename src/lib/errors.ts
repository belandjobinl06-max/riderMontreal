/** Traduction des erreurs Supabase en messages clairs en français. */
const DICTIONARY: Record<string, string> = {
  invalid_credentials: 'Courriel ou mot de passe incorrect.',
  invalid_grant: 'Courriel ou mot de passe incorrect.',
  email_not_confirmed: 'Confirme ton courriel avant de te connecter.',
  user_already_exists: 'Un compte existe déjà avec ce courriel.',
  email_exists: 'Un compte existe déjà avec ce courriel.',
  weak_password: 'Le mot de passe doit contenir au moins 8 caractères.',
  over_email_send_rate_limit: 'Trop de courriels envoyés. Réessaie dans quelques minutes.',
  over_request_rate_limit: 'Trop de tentatives. Patiente un instant avant de réessayer.',
  signup_disabled: 'Les inscriptions sont désactivées sur ce projet.',
  same_password: 'Le nouveau mot de passe doit être différent.',
  session_not_found: 'Ta session a expiré. Reconnecte-toi.',
  refresh_token_not_found: 'Ta session a expiré. Reconnecte-toi.',
  not_authenticated: 'Tu dois être connecté pour faire ça.',
  authentification_requise: 'Tu dois être connecté pour faire ça.',
  acces_refuse: 'Action réservée à la modération.',
  forbidden: 'Tu n’as pas la permission de faire ça.',
  row_level_security: 'Tu n’as pas la permission de faire ça.',
  destinataire_invalide: 'Destinataire invalide.',
  '23505': 'Cette valeur existe déjà (nom d’utilisateur ou courriel).',
  '23503': 'Référence invalide.',
  '42501': 'Permission refusée par la sécurité de la base de données.',
  PGRST116: 'Élément introuvable.',
};

type AnyError = { message?: string; code?: string; details?: string; hint?: string } | null | undefined;

function normalizeError(input: unknown): AnyError {
  if (!input) return null;
  if (typeof input === 'string') return { message: input };
  if (typeof input === 'object') return input as AnyError;
  return { message: String(input) };
}

export function friendlyError(input: unknown): string {
  const error = normalizeError(input);
  if (!error) return 'Une erreur inattendue est survenue.';
  const raw = `${error.message ?? ''}`;
  const code = error.code ?? '';

  if (DICTIONARY[code]) return DICTIONARY[code];
  for (const key of Object.keys(DICTIONARY)) {
    if (raw.toLowerCase().includes(key.toLowerCase())) return DICTIONARY[key];
  }

  if (raw.includes('duplicate key') && raw.includes('username')) {
    return 'Ce nom d’utilisateur est déjà pris.';
  }
  if (raw.includes('duplicate key')) {
    return 'Cet élément existe déjà.';
  }
  if (raw.includes('Failed to fetch') || raw.includes('Network request failed')) {
    return 'Connexion impossible. Vérifie ton réseau puis réessaie.';
  }
  if (raw.includes('Payload too large')) {
    return 'Le fichier est trop volumineux.';
  }
  if (raw.includes('row-level security') || raw.includes('permission denied')) {
    return 'Permission refusée par la sécurité de la base de données.';
  }
  return raw || 'Une erreur inattendue est survenue.';
}

export function throwIf(error: AnyError): void {
  if (error) throw new Error(friendlyError(error));
}
