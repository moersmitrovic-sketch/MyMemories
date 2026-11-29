import Dexie, { type EntityTable } from 'dexie';
import { SCHEMA_VERSIONS } from './migrations';
import type {
  ExperiencePersonRecord,
  ExperienceRecord,
  MembershipRecord,
  MetaRecord,
  PersonRecord,
  PhotoBlobRecord,
  PhotoRecord,
  ProjectRecord,
  TemplateRecord,
} from './schema';

export const DATABASE_NAME = 'mymemories';

export class MyMemoriesDatabase extends Dexie {
  projects!: EntityTable<ProjectRecord, 'id'>;
  persons!: EntityTable<PersonRecord, 'id'>;
  memberships!: EntityTable<MembershipRecord, 'id'>;
  experiences!: EntityTable<ExperienceRecord, 'id'>;
  experiencePersons!: EntityTable<ExperiencePersonRecord, 'id'>;
  templates!: EntityTable<TemplateRecord, 'id'>;
  photos!: EntityTable<PhotoRecord, 'id'>;
  photoBlobs!: EntityTable<PhotoBlobRecord, 'id'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor(name: string = DATABASE_NAME) {
    super(name);
    for (const schema of SCHEMA_VERSIONS) {
      const version = this.version(schema.version).stores(schema.stores);
      if (schema.upgrade) version.upgrade(schema.upgrade);
    }
  }
}

export const db = new MyMemoriesDatabase();

/** Asks the browser to keep our data even under storage pressure (best effort, especially on iOS). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
