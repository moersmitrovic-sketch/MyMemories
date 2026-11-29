import { db } from '../database';
import type { PhotoRecord } from '../schema';
import { aadFor, getCodec } from '@/security/codec';
import { createId } from '@/lib/id';
import type { ID, Photo, PhotoMeta, PhotoOwnerType } from '@/domain/types';

const TABLE = 'photos';
const BLOB_TABLE = 'photoBlobs';

export interface NewPhotoInput {
  ownerType: PhotoOwnerType;
  ownerId: ID;
  meta: PhotoMeta;
  data: ArrayBuffer;
  thumbnail: ArrayBuffer;
}

export async function addPhoto(input: NewPhotoInput, now: number = Date.now()): Promise<ID> {
  const id = createId();
  const codec = getCodec();
  const record: PhotoRecord = {
    id,
    ownerType: input.ownerType,
    ownerId: input.ownerId,
    createdAt: now,
    payload: await codec.encode(input.meta, aadFor(TABLE, id)),
    thumbnail: await codec.encodeBinary(input.thumbnail, aadFor(`${TABLE}.thumbnail`, id)),
  };
  const blob = { id, data: await codec.encodeBinary(input.data, aadFor(BLOB_TABLE, id)) };
  await db.transaction('rw', db.photos, db.photoBlobs, async () => {
    await db.photos.add(record);
    await db.photoBlobs.add(blob);
  });
  return id;
}

export async function decodePhoto(record: PhotoRecord): Promise<Photo> {
  const meta = await getCodec().decode(record.payload, aadFor(TABLE, record.id));
  return { ...meta, id: record.id, ownerType: record.ownerType, ownerId: record.ownerId, createdAt: record.createdAt };
}

export async function listPhotosOfOwner(ownerType: PhotoOwnerType, ownerId: ID): Promise<Photo[]> {
  const records = await db.photos.where('[ownerType+ownerId]').equals([ownerType, ownerId]).sortBy('createdAt');
  return Promise.all(records.map(decodePhoto));
}

/** Returns the decoded image bytes together with the mime type. */
export async function loadPhotoData(
  id: ID,
  variant: 'thumbnail' | 'full',
): Promise<{ data: ArrayBuffer; mimeType: string } | undefined> {
  const record = await db.photos.get(id);
  if (!record) return undefined;
  const codec = getCodec();
  const meta = await codec.decode(record.payload, aadFor(TABLE, id));
  if (variant === 'thumbnail') {
    const data = await codec.decodeBinary(record.thumbnail, aadFor(`${TABLE}.thumbnail`, id));
    // Thumbnails of vector images stay SVG, raster thumbnails are JPEG.
    return { data, mimeType: meta.mimeType === 'image/svg+xml' ? meta.mimeType : 'image/jpeg' };
  }
  const blob = await db.photoBlobs.get(id);
  if (!blob) return undefined;
  return { data: await codec.decodeBinary(blob.data, aadFor(BLOB_TABLE, id)), mimeType: meta.mimeType };
}

export async function deletePhoto(id: ID): Promise<void> {
  await db.transaction('rw', db.photos, db.photoBlobs, async () => {
    await db.photos.delete(id);
    await db.photoBlobs.delete(id);
  });
}

export async function deletePhotosOfOwner(ownerType: PhotoOwnerType, ownerId: ID): Promise<void> {
  const ids = (await db.photos.where('[ownerType+ownerId]').equals([ownerType, ownerId]).primaryKeys()) as ID[];
  await db.photos.bulkDelete(ids);
  await db.photoBlobs.bulkDelete(ids);
}

/** Updates editable photo metadata (currently the caption). */
export async function updatePhotoMeta(id: ID, patch: Partial<Pick<PhotoMeta, 'caption'>>): Promise<void> {
  const record = await db.photos.get(id);
  if (!record) throw new Error('Foto nicht gefunden');
  const meta = await getCodec().decode(record.payload, aadFor(TABLE, id));
  const payload = await getCodec().encode({ ...meta, ...patch }, aadFor(TABLE, id));
  await db.photos.update(id, { payload });
}

export async function getPhotos(ids: ID[]): Promise<Photo[]> {
  const records = await db.photos.bulkGet(ids);
  return Promise.all(records.filter((r): r is PhotoRecord => r !== undefined).map(decodePhoto));
}
