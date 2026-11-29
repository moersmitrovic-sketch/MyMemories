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
  /** Full name as one field (since 1.1) */
  name: string;
  nickname: string;
  /** Age in years at the time it was entered (since 1.1; replaces the birthday) */
  age: number | null;
  /** Date the age was entered – the displayed age is advanced from here once a year. */
  ageRecordedOn: IsoDate | null;
  /** ISO 3166-1 alpha-2 */
  countryCode: string | null;
  phone: string;
  metDate: IsoDate | null;
  metPlace: string;
  notes: string;
  profilePhotoId: ID | null;
  consent: ConsentStatus;
  /**
   * Values of fields that are no longer edited (data model 1.0: first/last name, birthday,
   * city, e-mail). They are kept so that updates never lose data, and included in exports.
   */
  legacy?: LegacyPersonFields;
}

export interface LegacyPersonFields {
  firstName?: string;
  lastName?: string;
  birthday?: IsoDate;
  city?: string;
  email?: string;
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

export function personDisplayName(person: Pick<PersonData, 'name' | 'nickname'>): string {
  return person.name.trim() || person.nickname.trim() || 'Unbenannte Person';
}

/** Short form for compact places (avatars rows, chips): first word of the name or the nickname. */
export function personShortName(person: Pick<PersonData, 'name' | 'nickname'>): string {
  return person.nickname.trim() || person.name.trim().split(/\s+/)[0] || 'Unbenannt';
}

export function emptyPersonData(): PersonData {
  return {
    name: '',
    nickname: '',
    age: null,
    ageRecordedOn: null,
    countryCode: null,
    phone: '',
    metDate: null,
    metPlace: '',
    notes: '',
    profilePhotoId: null,
    consent: 'unknown',
  };
}
