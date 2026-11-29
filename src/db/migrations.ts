import type Dexie from 'dexie';

/**
 * Database schema history.
 *
 * NEVER edit or delete an existing version entry once it has been released.
 * To change the schema, append a new version with the full store definition
 * and (if needed) an `upgrade` function that transforms existing data.
 * Dexie runs all pending upgrades in order inside a single transaction, so
 * user data is preserved across updates. Every migration needs a test in
 * src/db/database.test.ts.
 */
export interface SchemaVersion {
  version: number;
  description: string;
  stores: Record<string, string | null>;
  upgrade?: Parameters<ReturnType<Dexie['version']>['upgrade']>[0];
}

export const SCHEMA_VERSIONS: SchemaVersion[] = [
  {
    version: 1,
    description: 'Initiales Schema: Projekte, Personen, Mitgliedschaften, Erlebnisse, Vorlagen, Fotos, Meta',
    stores: {
      projects: 'id, sortOrder, archived, createdAt, updatedAt',
      persons: 'id, createdAt, updatedAt',
      memberships: 'id, personId, projectId, &[personId+projectId], updatedAt',
      experiences: 'id, projectId, createdAt, updatedAt',
      experiencePersons: 'id, experienceId, personId, &[experienceId+personId]',
      templates: 'id, projectId, &[projectId+kind]',
      photos: 'id, [ownerType+ownerId], createdAt',
      photoBlobs: 'id',
      meta: 'key',
    },
  },
];

export const CURRENT_SCHEMA_VERSION = SCHEMA_VERSIONS[SCHEMA_VERSIONS.length - 1]!.version;
