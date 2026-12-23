import { BACKEND_NOT_CONFIGURED_MESSAGE } from '@/constants/config';
import {
  payloadForInsert,
  payloadForUpdate,
  type OwnerSnapshot,
} from '@/features/properties/listingPayload';
import type {
  DraftImage,
  ListingFormValues,
  PropertyStatus,
} from '@/features/properties/propertyTypes';
import {
  validateListingForDraft,
  validateListingForPublish,
} from '@/lib/propertyValidation';

import { getSupabaseClient } from './supabase';
import { trackEvent } from './analyticsService';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

function randomSegment(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function extensionAndType(uri: string): { extension: string; contentType: string } {
  const match = uri.split('?')[0]?.match(/\.([a-zA-Z0-9]+)$/);
  const extension = (match?.[1] ?? 'jpg').toLowerCase();
  const contentType =
    extension === 'png'
      ? 'image/png'
      : extension === 'webp'
        ? 'image/webp'
        : extension === 'heic' || extension === 'heif'
          ? 'image/heic'
          : 'image/jpeg';
  return { extension, contentType };
}

async function uploadLocalImage(
  ownerId: string,
  folderSegment: string,
  localUri: string,
  index: number,
): Promise<string> {
  const supabase = requireClient();
  const { extension, contentType } = extensionAndType(localUri);
  const response = await fetch(localUri);
  const blob = await response.blob();
  const path = `${ownerId}/${folderSegment}/${Date.now()}-${index}-${randomSegment()}.${extension}`;
  const { error } = await supabase.storage
    .from('property-images')
    .upload(path, blob, { contentType, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export interface SaveListingArgs {
  userId: string;
  /** Null = create. Non-null = edit that listing (must be the owner's). */
  propertyId: string | null;
  values: ListingFormValues;
  amenityCodes: string[];
  images: DraftImage[];
  targetStatus: 'draft' | 'published';
  ownerSnapshot: OwnerSnapshot;
}

/**
 * Saves a listing end-to-end:
 * 1) uploads any new local photos FIRST (a failed upload changes no DB
 *    rows — the wizard draft is retained for retry),
 * 2) writes the property row (status draft/published),
 * 3) reconciles image rows (delete removed, insert new, refresh
 *    order/category/cover — exactly one cover),
 * 4) replaces the amenity links.
 * Failures after step 1 surface honestly; already-overwritten rows are
 * re-saveable because the wizard keeps its full draft on device.
 */
export async function saveListing(args: SaveListingArgs): Promise<string> {
  const supabase = requireClient();
  const { userId, propertyId, values, images, targetStatus } = args;

  if (targetStatus === 'published') {
    const problems = validateListingForPublish(values, images.length);
    if (problems.length > 0) {
      throw new Error(`Cannot publish yet: ${problems.join(' ')}`);
    }
  } else {
    const problems = validateListingForDraft(values);
    if (problems.length > 0) {
      throw new Error(`Cannot save a draft yet: ${problems.join(' ')}`);
    }
  }

  // 1) Upload new photos before touching DB rows.
  const folderSegment = propertyId ?? `new-${randomSegment()}`;
  const uploadedPaths = new Map<string, string>(); // localUri -> storagePath
  for (let i = 0; i < images.length; i += 1) {
    const image = images[i];
    if (image && !image.storagePath && image.localUri) {
      const path = await uploadLocalImage(userId, folderSegment, image.localUri, i);
      uploadedPaths.set(image.localUri, path);
    }
  }

  // Normalise covers: exactly one cover (first flagged, else first image).
  let coverAssigned = false;
  const desiredImages = images.map((image) => {
    const storagePath = image.storagePath ?? (image.localUri ? uploadedPaths.get(image.localUri) ?? null : null);
    let isCover = image.isCover;
    if (!coverAssigned && storagePath) {
      isCover = true;
      coverAssigned = true;
    } else if (coverAssigned) {
      isCover = false;
    }
    return { ...image, storagePath, isCover };
  });
  if (!coverAssigned && desiredImages.length > 0) {
    throw new Error('Add at least one photo before saving this listing.');
  }

  // 2) Property row, preserving the original publication timestamp.
  let listingId = propertyId;
  let publishedAt: string | null = null;
  if (propertyId) {
    const { data: existing, error: existingError } = await supabase
      .from('properties')
      .select('published_at')
      .eq('id', propertyId)
      .single();
    if (existingError) throw new Error(existingError.message);
    const existingPublishedAt =
      (existing as unknown as { published_at: string | null }).published_at ?? null;
    publishedAt =
      targetStatus === 'published' ? (existingPublishedAt ?? new Date().toISOString()) : existingPublishedAt;
    const { error } = await supabase
      .from('properties')
      .update(payloadForUpdate(values, args.ownerSnapshot, targetStatus, publishedAt))
      .eq('id', propertyId)
      .eq('owner_id', userId);
    if (error) throw new Error(error.message);
  } else {
    publishedAt = targetStatus === 'published' ? new Date().toISOString() : null;
    const { data, error } = await supabase
      .from('properties')
      .insert(
        payloadForInsert(values, userId, args.ownerSnapshot, targetStatus, publishedAt),
      )
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    listingId = (data as unknown as { id: string }).id;
  }
  if (!listingId) throw new Error('Listing could not be saved. Please try again.');

  // 3) Reconcile image rows.
  const { data: existingImageData, error: existingImageError } = await supabase
    .from('property_images')
    .select('*')
    .eq('property_id', listingId);
  if (existingImageError) throw new Error(existingImageError.message);
  interface ImageRow {
    id: string;
    storage_path: string;
    category: string;
    sort_order: number;
    is_cover: boolean;
  }
  const existingImages = (existingImageData ?? []) as unknown as ImageRow[];
  const desiredPaths = new Set(desiredImages.map((image) => image.storagePath));
  const removedImages = existingImages.filter((row) => !desiredPaths.has(row.storage_path));

  if (removedImages.length > 0) {
    const { error } = await supabase
      .from('property_images')
      .delete()
      .in('id', removedImages.map((row) => row.id));
    if (error) throw new Error(error.message);
    await supabase.storage
      .from('property-images')
      .remove(removedImages.map((row) => row.storage_path))
      .catch(() => undefined);
  }

  const existingByPath = new Map(existingImages.map((row) => [row.storage_path, row]));
  for (let i = 0; i < desiredImages.length; i += 1) {
    const desired = desiredImages[i];
    if (!desired?.storagePath) continue;
    const existing = existingByPath.get(desired.storagePath);
    if (existing) {
      const { error } = await supabase
        .from('property_images')
        .update({ category: desired.category, sort_order: i, is_cover: desired.isCover })
        .eq('id', existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from('property_images').insert({
        property_id: listingId,
        storage_path: desired.storagePath,
        category: desired.category,
        sort_order: i,
        is_cover: desired.isCover,
      });
      if (error) throw new Error(error.message);
    }
  }

  // 4) Replace amenity links.
  const { error: deleteLinksError } = await supabase
    .from('property_amenities')
    .delete()
    .eq('property_id', listingId);
  if (deleteLinksError) throw new Error(deleteLinksError.message);

  if (args.amenityCodes.length > 0) {
    const { data: amenityData, error: amenityError } = await supabase
      .from('amenities')
      .select('id, code')
      .in('code', args.amenityCodes);
    if (amenityError) throw new Error(amenityError.message);
    const rows = ((amenityData ?? []) as unknown as { id: string }[]).map((amenity) => ({
      property_id: listingId as string,
      amenity_id: amenity.id,
    }));
    if (rows.length > 0) {
      const { error: insertLinksError } = await supabase
        .from('property_amenities')
        .insert(rows);
      if (insertLinksError) throw new Error(insertLinksError.message);
    }
  }

  return listingId;
}

export async function setPropertyStatus(
  propertyId: string,
  status: PropertyStatus,
): Promise<void> {
  const supabase = requireClient();
  const patch: { status: PropertyStatus; published_at?: string } = { status };
  let firstPublish = false;
  if (status === 'published') {
    const { data } = await supabase
      .from('properties')
      .select('published_at')
      .eq('id', propertyId)
      .maybeSingle();
    const existing = (data as unknown as { published_at: string | null } | null)?.published_at;
    patch.published_at = existing ?? new Date().toISOString();
    firstPublish = !existing;
  }
  const { error } = await supabase.from('properties').update(patch).eq('id', propertyId);
  if (error) throw new Error(error.message);
  if (firstPublish) {
    trackEvent('listing_published', null, { propertyId });
  }
}

export async function deleteListing(propertyId: string): Promise<void> {
  const supabase = requireClient();
  const { data, error: fetchError } = await supabase
    .from('property_images')
    .select('storage_path')
    .eq('property_id', propertyId);
  if (fetchError) throw new Error(fetchError.message);
  const paths = ((data ?? []) as unknown as { storage_path: string }[]).map(
    (row) => row.storage_path,
  );

  const { error } = await supabase.from('properties').delete().eq('id', propertyId);
  if (error) throw new Error(error.message);

  if (paths.length > 0) {
    await supabase.storage
      .from('property-images')
      .remove(paths)
      .catch(() => undefined);
  }
}
