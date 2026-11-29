/**
 * Persisted record shapes (what is actually stored in IndexedDB).
 *
 * Rules (see ARCHITECTURE.md → "Datenbank"):
 * - Only random ids, foreign keys, timestamps and sort/archive flags are stored in clear text,
 *   because IndexedDB can only index unencrypted values.
 * - Every piece of user content lives in `payload` (an EncodedPayload), which is encrypted
 *   once encryption is enabled (phase 6).
 * - Booleans are stored as 0/1 because IndexedDB cannot index booleans.
 */
import type { EncodedBinary, EncodedPayload } from '@/security/codec';
import type {
  ExperienceData,
  ID,
  MembershipData,
  PersonData,
  PhotoMeta,
  PhotoOwnerType,
  ProjectData,
  TemplateKind,
  FieldDefinition,
  Timestamp,
} from '@/domain/types';

interface BaseRecord {
  id: ID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ProjectRecord extends BaseRecord {
  sortOrder: number;
  archived: 0 | 1;
  payload: EncodedPayload<ProjectData>;
}

export interface PersonRecord extends BaseRecord {
  payload: EncodedPayload<PersonData>;
}

export interface MembershipRecord extends BaseRecord {
  personId: ID;
  projectId: ID;
  payload: EncodedPayload<MembershipData>;
}

export interface ExperienceRecord extends BaseRecord {
  projectId: ID | null;
  payload: EncodedPayload<ExperienceData>;
}

export interface ExperiencePersonRecord {
  id: ID;
  experienceId: ID;
  personId: ID;
}

export interface TemplateRecord extends BaseRecord {
  projectId: ID;
  kind: TemplateKind;
  payload: EncodedPayload<{ fields: FieldDefinition[] }>;
}

export interface PhotoRecord {
  id: ID;
  ownerType: PhotoOwnerType;
  ownerId: ID;
  createdAt: Timestamp;
  payload: EncodedPayload<PhotoMeta>;
  /** Small preview image (JPEG/WebP/SVG), loaded for lists and galleries. */
  thumbnail: EncodedBinary;
}

/** Full resolution image data is kept in a separate table so lists never load it. */
export interface PhotoBlobRecord {
  id: ID;
  data: EncodedBinary;
}

/** Key/value store for settings, security configuration and internal bookkeeping. */
export interface MetaRecord {
  key: string;
  value: unknown;
}

export const TABLES = [
  'projects',
  'persons',
  'memberships',
  'experiences',
  'experiencePersons',
  'templates',
  'photos',
  'photoBlobs',
  'meta',
] as const;

export type TableName = (typeof TABLES)[number];
