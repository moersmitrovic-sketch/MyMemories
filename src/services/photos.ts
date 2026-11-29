import { addPhoto, deletePhoto } from '@/db/repositories/photos';
import { getSettings } from '@/db/repositories/meta';
import type { ID, PhotoOwnerType } from '@/domain/types';
import { processImage } from './images';

/** Imports photos chosen by the user and stores them for the given owner. Returns the new ids. */
export async function importPhotos(files: Iterable<File>, ownerType: PhotoOwnerType, ownerId: ID): Promise<ID[]> {
  const settings = await getSettings();
  const ids: ID[] = [];
  // Sequential on purpose: keeps memory usage low on the iPhone.
  for (const file of files) {
    const image = await processImage(file, settings);
    ids.push(await addPhoto({ ownerType, ownerId, meta: image.meta, data: image.data, thumbnail: image.thumbnail }));
  }
  return ids;
}

export async function removePhoto(id: ID): Promise<void> {
  await deletePhoto(id);
}
