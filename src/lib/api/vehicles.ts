import { supabase } from '../supabase';
import { friendlyError } from '../errors';
import { publicUrl, uploadFile } from '../storage';
import type { Vehicle, VehicleType } from '../types';

export type VehicleInput = {
  type: VehicleType;
  brand: string;
  model: string;
  year?: number | null;
  power?: string;
  max_speed_kmh?: number | null;
  range_km?: number | null;
  description?: string;
  photoUris?: string[];
};

const SELECT = 'id, owner_id, type, brand, model, year, power, max_speed_kmh, range_km, description, photos, created_at, updated_at';

export async function listVehiclesByOwner(ownerId: string): Promise<Vehicle[]> {
  const { data, error } = await supabase
    .from('vehicles')
    .select(SELECT)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(friendlyError(error));
  return (data ?? []) as Vehicle[];
}

export async function getVehicle(id: string): Promise<Vehicle | null> {
  const { data, error } = await supabase.from('vehicles').select(SELECT).eq('id', id).maybeSingle();
  if (error) throw new Error(friendlyError(error));
  return (data as Vehicle) ?? null;
}

async function uploadPhotos(ownerId: string, uris: string[]): Promise<string[]> {
  const urls: string[] = [];
  for (const uri of uris.slice(0, 5)) {
    const path = await uploadFile('vehicules', ownerId, uri, 'image');
    urls.push(publicUrl('vehicules', path));
  }
  return urls;
}

export async function createVehicle(ownerId: string, input: VehicleInput): Promise<Vehicle> {
  if (!input.brand.trim() || !input.model.trim()) {
    throw new Error('La marque et le modèle sont obligatoires.');
  }
  if (input.year && (input.year < 1950 || input.year > new Date().getFullYear() + 1)) {
    throw new Error('Année invalide.');
  }

  const photos = await uploadPhotos(ownerId, input.photoUris ?? []);

  const { data, error } = await supabase
    .from('vehicles')
    .insert({
      owner_id: ownerId,
      type: input.type,
      brand: input.brand.trim(),
      model: input.model.trim(),
      year: input.year ?? null,
      power: input.power?.trim() ?? '',
      max_speed_kmh: input.max_speed_kmh ?? null,
      range_km: input.range_km ?? null,
      description: input.description?.trim() ?? '',
      photos,
    })
    .select(SELECT)
    .maybeSingle();

  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Véhicule non enregistré.');
  return data as Vehicle;
}

export async function updateVehicle(
  id: string,
  ownerId: string,
  input: VehicleInput,
): Promise<Vehicle> {
  if (!input.brand.trim() || !input.model.trim()) {
    throw new Error('La marque et le modèle sont obligatoires.');
  }
  const newPhotos = await uploadPhotos(ownerId, input.photoUris ?? []);

  const { data: current } = await supabase.from('vehicles').select('photos').eq('id', id).maybeSingle();
  const existing = ((current as { photos: string[] } | null)?.photos ?? []).filter(
    (photo) => !photo.startsWith('blob:'),
  );

  const { data, error } = await supabase
    .from('vehicles')
    .update({
      type: input.type,
      brand: input.brand.trim(),
      model: input.model.trim(),
      year: input.year ?? null,
      power: input.power?.trim() ?? '',
      max_speed_kmh: input.max_speed_kmh ?? null,
      range_km: input.range_km ?? null,
      description: input.description?.trim() ?? '',
      photos: [...existing, ...newPhotos].slice(0, 5),
    })
    .eq('id', id)
    .select(SELECT)
    .maybeSingle();

  if (error) throw new Error(friendlyError(error));
  if (!data) throw new Error('Véhicule introuvable.');
  return data as Vehicle;
}

export async function deleteVehicle(id: string): Promise<void> {
  const { error } = await supabase.from('vehicles').delete().eq('id', id);
  if (error) throw new Error(friendlyError(error));
}

export async function removeVehiclePhoto(vehicleId: string, photoUrl: string): Promise<void> {
  const { data } = await supabase.from('vehicles').select('photos').eq('id', vehicleId).maybeSingle();
  const photos = ((data as { photos: string[] } | null)?.photos ?? []).filter((photo) => photo !== photoUrl);
  const { error } = await supabase.from('vehicles').update({ photos }).eq('id', vehicleId);
  if (error) throw new Error(friendlyError(error));
}
