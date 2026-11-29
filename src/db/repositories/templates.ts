import { db } from '../database';
import type { TemplateRecord } from '../schema';
import { aadFor, getCodec } from '@/security/codec';
import { createId } from '@/lib/id';
import type { FieldDefinition, ID, Template, TemplateKind } from '@/domain/types';

const TABLE = 'templates';

export async function createEmptyTemplates(projectId: ID, now: number): Promise<TemplateRecord[]> {
  const kinds: TemplateKind[] = ['person', 'experience'];
  return Promise.all(
    kinds.map(async (kind) => {
      const id = createId();
      return {
        id,
        projectId,
        kind,
        createdAt: now,
        updatedAt: now,
        payload: await getCodec().encode({ fields: [] as FieldDefinition[] }, aadFor(TABLE, id)),
      };
    }),
  );
}

export async function decodeTemplate(record: TemplateRecord): Promise<Template> {
  const { fields } = await getCodec().decode(record.payload, aadFor(TABLE, record.id));
  return {
    id: record.id,
    projectId: record.projectId,
    kind: record.kind,
    fields: [...fields].sort((a, b) => a.sortOrder - b.sortOrder),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function getTemplate(projectId: ID, kind: TemplateKind): Promise<Template | undefined> {
  const record = await db.templates.where('[projectId+kind]').equals([projectId, kind]).first();
  return record ? decodeTemplate(record) : undefined;
}

/**
 * Saves template fields. Fields are never physically removed by the editor – they are
 * archived instead – so stored values stay intact (see AGENTS.md → Datenerhalt).
 */
export async function saveTemplateFields(templateId: ID, fields: FieldDefinition[]): Promise<void> {
  const record = await db.templates.get(templateId);
  if (!record) throw new Error('Vorlage nicht gefunden');
  const previous = await decodeTemplate(record);
  const nextIds = new Set(fields.map((f) => f.id));
  const dropped = previous.fields.filter((f) => !nextIds.has(f.id)).map((f) => ({ ...f, archived: true }));
  const payload = await getCodec().encode(
    { fields: [...fields, ...dropped].map((f, i) => ({ ...f, sortOrder: i })) },
    aadFor(TABLE, templateId),
  );
  await db.templates.update(templateId, { payload, updatedAt: Date.now() });
}

export async function listTemplates(): Promise<Template[]> {
  return Promise.all((await db.templates.toArray()).map(decodeTemplate));
}

/** Indexes decoded templates as `${projectId}:${kind}`. */
export function templateKey(projectId: ID, kind: TemplateKind): string {
  return `${projectId}:${kind}`;
}

export function indexTemplates(templates: Template[]): Map<string, Template> {
  return new Map(templates.map((t) => [templateKey(t.projectId, t.kind), t]));
}
