/**
 * Domain model of MyMemories (decoded, in-memory representation).
 * How these entities are persisted is described in src/db/schema.ts and ARCHITECTURE.md.
 */

export type ID = string;
/** Calendar date in ISO format: YYYY-MM-DD */
export type IsoDate = string;
/** Local time in 24h format: HH:mm */
export type LocalTime = string;
/** Unix timestamp in milliseconds */
export type Timestamp = number;

// ---------------------------------------------------------------------------
// Custom fields & templates
// ---------------------------------------------------------------------------

export const FIELD_TYPES = [
  'shortText',
  'longText',
  'number',
  'date',
  'dateTime',
  'singleSelect',
  'multiSelect',
  'boolean',
  'phone',
  'email',
  'url',
  'rating',
  'country',
  'place',
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export type FieldValue = string | number | boolean | string[] | null;

export interface FieldOption {
  id: ID;
  label: string;
}

export interface FieldDefinition {
  id: ID;
  label: string;
  description: string;
  type: FieldType;
  required: boolean;
  defaultValue: FieldValue;
  /** Only used by singleSelect / multiSelect. Options are archived, never removed, to keep old values readable. */
  options: (FieldOption & { archived?: boolean })[];
  sortOrder: number;
  /** Archived fields are hidden in forms but their stored values are kept. */
  archived: boolean;
}

export type TemplateKind = 'person' | 'experience';

export interface Template {
  id: ID;
  projectId: ID;
  kind: TemplateKind;
  fields: FieldDefinition[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Values of custom fields, keyed by FieldDefinition.id (never by label, so renaming is safe). */
export type CustomValues = Record<ID, FieldValue>;

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export interface ProjectData {
  name: string;
  description: string;
  icon: string;
  color: string;
  coverPhotoId: ID | null;
}

export interface Project extends ProjectData {
  id: ID;
  sortOrder: number;
  archived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Persons
// ---------------------------------------------------------------------------

/**
 * Documents whether the person agreed to have their data stored.
 * Storing data of other people should only happen with appropriate permission.
 */
export type ConsentStatus = 'unknown' | 'given' | 'not-required';

export interface PersonData {
  firstName: string;
  lastName: string;
  nickname: string;
  birthday: IsoDate | null;
  /** ISO 3166-1 alpha-2 */
  countryCode: string | null;
  city: string;
  phone: string;
  email: string;
  metDate: IsoDate | null;
  metPlace: string;
  notes: string;
  profilePhotoId: ID | null;
  consent: ConsentStatus;
}

export interface Person extends PersonData {
  id: ID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Many-to-many link between a person and a project. Project specific information
 * lives here, so master data of a person is stored only once.
 */
export interface MembershipData {
  customValues: CustomValues;
  notes: string;
}

export interface Membership extends MembershipData {
  id: ID;
  personId: ID;
  projectId: ID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Experiences
// ---------------------------------------------------------------------------

export interface ExperienceData {
  title: string;
  date: IsoDate;
  time: LocalTime | null;
  location: string;
  countryCode: string | null;
  description: string;
  /** 1–5 or null if not rated */
  rating: number | null;
  customValues: CustomValues;
  /** Ordered photo ids (photos themselves live in the photos table). */
  photoIds: ID[];
}

export interface Experience extends ExperienceData {
  id: ID;
  projectId: ID | null;
  personIds: ID[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

export type PhotoOwnerType = 'person' | 'experience' | 'project';

export interface PhotoMeta {
  mimeType: string;
  width: number;
  height: number;
  byteSize: number;
  caption: string;
}

export interface Photo extends PhotoMeta {
  id: ID;
  ownerType: PhotoOwnerType;
  ownerId: ID;
  createdAt: Timestamp;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export type ThemePreference = 'system' | 'light' | 'dark';

export type ChallengeBasis = 'sovereign' | 'all';

export interface AppSettings {
  /** Minutes of inactivity until the app locks (0 = only manual lock). */
  autoLockMinutes: number;
  imageCompression: {
    enabled: boolean;
    maxDimension: number;
    quality: number;
  };
  stripImageMetadata: boolean;
  lastBackupAt: Timestamp | null;
  /** Reference set of the country challenge: 195 states or all 250 codes incl. territories. */
  challengeBasis: ChallengeBasis;
}

export const DEFAULT_SETTINGS: AppSettings = {
  autoLockMinutes: 5,
  imageCompression: { enabled: true, maxDimension: 2048, quality: 0.85 },
  stripImageMetadata: true,
  lastBackupAt: null,
  challengeBasis: 'sovereign',
};

export function personDisplayName(person: Pick<PersonData, 'firstName' | 'lastName' | 'nickname'>): string {
  const full = [person.firstName, person.lastName].filter((p) => p.trim()).join(' ');
  return full || person.nickname || 'Unbenannte Person';
}

export function emptyPersonData(): PersonData {
  return {
    firstName: '',
    lastName: '',
    nickname: '',
    birthday: null,
    countryCode: null,
    city: '',
    phone: '',
    email: '',
    metDate: null,
    metPlace: '',
    notes: '',
    profilePhotoId: null,
    consent: 'unknown',
  };
}
