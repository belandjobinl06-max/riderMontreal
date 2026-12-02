import { Platform } from 'react-native';
import { supabase } from './supabase';
import { throwIf } from './errors';

export type Bucket = 'avatars' | 'publications' | 'vehicules' | 'groupes' | 'sorties' | 'messages';

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

function extensionOf(uri: string, fallback: string): string {
  const clean = uri.split('?')[0].split('#')[0];
  const match = /\.([a-zA-Z0-9]{2,5})$/.exec(clean);
  return (match?.[1] ?? fallback).toLowerCase();
}

function randomId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Téléverse un fichier local vers un bucket Supabase Storage.
 * Le dossier doit être l'identifiant du membre (politique RLS) ou
 * l'identifiant de conversation pour le bucket privé « messages ».
 */
export async function uploadFile(
  bucket: Bucket,
  folder: string,
  uri: string,
  kind: 'image' | 'video' = 'image',
): Promise<string> {
  const ext = extensionOf(uri, kind === 'video' ? 'mp4' : 'jpg');
  const mime = MIME[ext] ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg');
  const path = `${folder}/${Date.now()}-${randomId()}.${ext}`;

  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    if (!response.ok && !uri.startsWith('blob:') && !uri.startsWith('data:')) {
      throw new Error('Lecture du fichier impossible.');
    }
    const blob = await response.blob();
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, blob, { contentType: blob.type || mime, upsert: false });
    throwIf(error);
  } else {
    const form = new FormData();
    // React Native accepte un objet { uri, name, type } dans FormData.
    form.append('file', { uri, name: `upload.${ext}`, type: mime } as unknown as Blob);
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, form as unknown as ArrayBuffer, { contentType: mime, upsert: false });
    throwIf(error);
  }

  return path;
}

export function publicUrl(bucket: Bucket, path: string): string {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** URL signée temporaire pour le bucket privé « messages ». */
export async function signedUrl(bucket: Bucket, path: string, expiresIn = 3600): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return '';
  return data.signedUrl;
}

/** Une valeur déjà HTTP (ancien média public) est renvoyée telle quelle. */
export function resolveMedia(bucket: Bucket, value?: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//.test(value)) return value;
  return publicUrl(bucket, value);
}

export async function removeFile(bucket: Bucket, path: string): Promise<void> {
  if (!path || /^https?:\/\//.test(path)) return;
  await supabase.storage.from(bucket).remove([path]);
}
