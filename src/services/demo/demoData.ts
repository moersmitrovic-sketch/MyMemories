/**
 * Synthetic demo data. All names, places and stories are fictional and generated
 * deterministically. Use this data during development – never real personal data
 * before the security features (phase 6) are completed.
 */
import { db } from '@/db/database';
import { getMeta, META_KEYS, setMeta } from '@/db/repositories/meta';
import { createProject, deleteProject } from '@/db/repositories/projects';
import { createPerson, deletePerson, updateMembership } from '@/db/repositories/persons';
import { getTemplate, saveTemplateFields } from '@/db/repositories/templates';
import { createField } from '@/domain/fields';
import { createId } from '@/lib/id';
import { createExperience, deleteExperience, updateExperience } from '@/db/repositories/experiences';
import { addPhoto } from '@/db/repositories/photos';
import { updateProject } from '@/db/repositories/projects';
import { updatePerson } from '@/db/repositories/persons';
import { getProjectColor } from '@/domain/projectAppearance';
import { emptyPersonData, type CustomValues, type ExperienceData, type FieldDefinition, type FieldType, type ID, type TemplateKind } from '@/domain/types';
import type { SeededRandom } from '@/lib/random';
import { createSeededRandom } from '@/lib/random';
import { toIsoDate } from '@/lib/format';
import { createAvatarSvg, createCoverSvg, svgToBuffer, type CoverMotif } from './syntheticImages';

interface DemoManifest {
  projectIds: ID[];
  personIds: ID[];
  experienceIds: ID[];
  createdAt: number;
}

const PROJECTS: { name: string; description: string; icon: string; color: string; motif: CoverMotif }[] = [
  { name: 'Freundeskreis', description: 'Die Menschen, die den Alltag besonders machen.', icon: 'users', color: 'ocean', motif: 'orbs' },
  { name: 'Reisen', description: 'Begegnungen unterwegs – von Lissabon bis Kyoto.', icon: 'plane', color: 'sand', motif: 'dunes' },
  { name: 'Wandern', description: 'Gipfel, Hütten und Weggefährten.', icon: 'mountain', color: 'forest', motif: 'mountains' },
  { name: 'Familie', description: 'Familienfeste, Geschichten und gemeinsame Zeit.', icon: 'house', color: 'rose', motif: 'orbs' },
  { name: 'Berufliche Kontakte', description: 'Konferenzen, Projekte und Mentoren.', icon: 'briefcase', color: 'graphite', motif: 'waves' },
  { name: 'Sport', description: 'Lauftreff, Beachvolleyball und Vereinsleben.', icon: 'dumbbell', color: 'coral', motif: 'waves' },
];

const MOTIFS: CoverMotif[] = ['mountains', 'waves', 'orbs', 'dunes'];

const FIRST_NAMES = [
  'Lena', 'Jonas', 'Mira', 'Elias', 'Sofia', 'Noah', 'Clara', 'Mateo', 'Yuki', 'Amara', 'Lukas', 'Ines',
  'Omar', 'Freya', 'Tomás', 'Hana', 'Felix', 'Leila', 'Arjun', 'Maja', 'Nico', 'Zoe', 'Emil', 'Aiko',
];
const LAST_NAMES = [
  'Beispiel', 'Muster', 'Sonnberg', 'Lindqvist', 'Moreau', 'Tanaka', 'Silva', 'Kowalczyk', 'Haddad', 'Brenner',
  'Oliveira', 'Novak', 'Petrov', 'Rossi', 'Andersen', 'Okafor', 'Nakamura', 'Fischer', 'García', 'Weber',
];
const NICKNAMES: Record<string, string> = { Lena: 'Lenny', Jonas: 'Jo', Mira: 'Mimi', Elias: 'Eli', Freya: 'Frey' };

const PLACES: { code: string; city: string }[] = [
  { code: 'DE', city: 'Hamburg' }, { code: 'DE', city: 'München' }, { code: 'AT', city: 'Wien' },
  { code: 'CH', city: 'Zürich' }, { code: 'FR', city: 'Lyon' }, { code: 'PT', city: 'Lissabon' },
  { code: 'ES', city: 'Valencia' }, { code: 'IT', city: 'Bologna' }, { code: 'SE', city: 'Göteborg' },
  { code: 'JP', city: 'Kyoto' }, { code: 'BR', city: 'Florianópolis' }, { code: 'PL', city: 'Krakau' },
  { code: 'LB', city: 'Beirut' }, { code: 'NG', city: 'Lagos' }, { code: 'IN', city: 'Pune' },
  { code: 'CA', city: 'Vancouver' }, { code: 'NZ', city: 'Wellington' }, { code: 'MX', city: 'Oaxaca' },
];

const EXPERIENCES: { title: string; location: string; description: string; project: number; country?: string }[] = [
  { title: 'Sonnenaufgang am Gipfelkreuz', location: 'Zugspitze', description: 'Um 4 Uhr los, oben mit Tee und Wolkenmeer belohnt.', project: 2 },
  { title: 'Spieleabend mit Lasagne', location: 'WG-Küche', description: 'Drei Runden Siedler, eine legendäre Lasagne.', project: 0 },
  { title: 'Kennengelernt im Nachtzug', location: 'Nightjet Wien–Venedig', description: 'Stundenlang über Musik und Reisepläne geredet.', project: 1 , country: 'AT' },
  { title: 'Hüttenabend mit Kaiserschmarrn', location: 'Lamsenjochhütte', description: 'Kartenspiele bei Kerzenlicht nach dem Gewitter.', project: 2 },
  { title: 'Konferenz-Keynote', location: 'Messe Berlin', description: 'Spannender Austausch nach dem Vortrag über Offline-First-Apps.', project: 4 },
  { title: 'Omas 80. Geburtstag', location: 'Gartenfest', description: 'Die ganze Familie an einer langen Tafel.', project: 3 },
  { title: 'Stadtlauf 10 km', location: 'Alsterufer', description: 'Neue Bestzeit – zusammen ins Ziel gesprintet.', project: 5 },
  { title: 'Streetfood-Tour', location: 'Mercado da Ribeira', description: 'Pastéis de Nata im Akkord probiert.', project: 1 , country: 'PT' },
  { title: 'Beachvolleyball-Turnier', location: 'Strandbad', description: 'Platz drei und sehr viel Sonnencreme.', project: 5 },
  { title: 'Mentoring-Lunch', location: 'Café am Markt', description: 'Gute Tipps zur Projektplanung und zum Netzwerken.', project: 4 },
  { title: 'Tempelbesuch im Herbstlaub', location: 'Kiyomizu-dera', description: 'Gemeinsam die Ahornblätter fotografiert.', project: 1 , country: 'JP' },
  { title: 'Grillabend am See', location: 'Badesee', description: 'Bis spät in die Nacht erzählt und Sterne gezählt.', project: 0 },
  { title: 'Weihnachtsplätzchen backen', location: 'Elternhaus', description: 'Drei Bleche Vanillekipferl, eins davon verbrannt.', project: 3 },
  { title: 'Gratwanderung im Nebel', location: 'Allgäuer Alpen', description: 'Erst nichts gesehen, dann plötzlich Panorama.', project: 2 },
  { title: 'Hackathon-Wochenende', location: 'Coworking Space', description: 'Prototyp gebaut, Pizza gegessen, Jury überzeugt.', project: 4 },
  { title: 'Kochkurs Ramen', location: 'Kochschule', description: 'Brühe 12 Stunden gekocht – hat sich gelohnt.', project: 0 },
  { title: 'Fahrradtour an der Küste', location: 'Ostseeküstenradweg', description: '70 km Gegenwind und ein großartiges Fischbrötchen.', project: 5 },
  { title: 'Sprachtandem', location: 'Bibliothek', description: 'Deutsch gegen Portugiesisch – mit viel Gelächter.', project: 1 , country: 'PT' },
  { title: 'Hochzeit von Cousine Ida', location: 'Weingut', description: 'Getanzt bis zum Morgengrauen.', project: 3 , country: 'IT' },
  { title: 'Bouldern am Feierabend', location: 'Boulderhalle', description: 'Endlich die gelbe Route geschafft.', project: 5 },
  { title: 'Konzert unter freiem Himmel', location: 'Stadtpark', description: 'Spontan gekommen, Lieblingsband entdeckt.', project: 0 },
  { title: 'Wüstencamp unter Sternen', location: 'Wadi Rum', description: 'Die klarste Milchstraße, die wir je gesehen haben.', project: 1 , country: 'JO' },
  { title: 'Teamtag mit Workshop', location: 'Seminarhaus', description: 'Design Sprint und gemeinsames Abendessen.', project: 4 },
  { title: 'Schneeschuhwanderung', location: 'Bregenzerwald', description: 'Fußspuren von Gämsen entdeckt.', project: 2 , country: 'AT' },
];

/** Inserts the synthetic demo data set. Returns the number of created persons. */
export async function loadDemoData(now: number = Date.now()): Promise<number> {
  if (await hasDemoData()) return 0;
  const rand = createSeededRandom(20261129);
  const day = 86_400_000;
  const manifest: DemoManifest = { projectIds: [], personIds: [], experienceIds: [], createdAt: now };

  for (const [index, def] of PROJECTS.entries()) {
    const project = await createProject(
      { name: def.name, description: def.description, icon: def.icon, color: def.color, coverPhotoId: null },
      now - (PROJECTS.length - index) * day * 30,
    );
    const colors = getProjectColor(def.color);
    const cover = svgToBuffer(createCoverSvg(rand, colors.from, colors.to, def.motif));
    const coverId = await addPhoto({
      ownerType: 'project',
      ownerId: project.id,
      meta: { mimeType: 'image/svg+xml', width: 960, height: 600, byteSize: cover.byteLength, caption: '' },
      data: cover,
      thumbnail: cover,
    });
    await updateProject(project.id, { coverPhotoId: coverId });
    manifest.projectIds.push(project.id);
  }

  const demoFields = await setupDemoTemplates(manifest.projectIds);

  const personCount = 26;
  for (let i = 0; i < personCount; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const lastName = rand.pick(LAST_NAMES);
    const place = rand.pick(PLACES);
    const projectIds = rand
      .sample(manifest.projectIds, rand.chance(0.3) ? 2 : 1)
      .concat(i < 4 ? [manifest.projectIds[0]!] : []);
    const createdAt = now - rand.int(5, 700) * day;
    const metDate = toIsoDate(new Date(createdAt - rand.int(0, 400) * day));
    const person = await createPerson(
      {
        ...emptyPersonData(),
        firstName,
        lastName,
        nickname: NICKNAMES[firstName] ?? '',
        birthday: toIsoDate(new Date(rand.int(1965, 2004), rand.int(0, 11), rand.int(1, 28))),
        countryCode: rand.chance(0.92) ? place.code : null,
        city: place.city,
        phone: `+49 151 ${rand.int(1000000, 9999999)}`,
        email: `${firstName.toLowerCase()}@example.com`,
        metDate,
        metPlace: place.city,
        notes: 'Synthetischer Testdatensatz.',
        consent: 'given',
      },
      [...new Set(projectIds)],
      createdAt,
    );
    for (const projectId of new Set(projectIds)) {
      const fields = demoFields.get(`${projectId}:person`);
      if (fields) await updateMembership(person.id, projectId, { customValues: demoValues(fields, rand) });
    }
    if (rand.chance(0.8)) {
      const avatar = svgToBuffer(createAvatarSvg(rand));
      const photoId = await addPhoto({
        ownerType: 'person',
        ownerId: person.id,
        meta: { mimeType: 'image/svg+xml', width: 400, height: 400, byteSize: avatar.byteLength, caption: '' },
        data: avatar,
        thumbnail: avatar,
      });
      await updatePerson(person.id, { profilePhotoId: photoId });
    }
    // Spread "last edited" timestamps so the dashboard shows a natural order.
    await db.persons.update(person.id, { updatedAt: now - rand.int(0, 60) * day - i * 1000 });
    manifest.personIds.push(person.id);
  }

  for (const [index, def] of EXPERIENCES.entries()) {
    const date = new Date(now - rand.int(3, 720) * day);
    const data: ExperienceData = {
      title: def.title,
      date: toIsoDate(date),
      time: rand.chance(0.5) ? `${String(rand.int(8, 21)).padStart(2, '0')}:${rand.pick(['00', '15', '30', '45'])}` : null,
      location: def.location,
      countryCode: def.country ?? null,
      description: def.description,
      rating: rand.chance(0.7) ? rand.int(3, 5) : null,
      customValues: (() => {
        const fields = demoFields.get(`${manifest.projectIds[def.project]}:experience`);
        return fields ? demoValues(fields, rand) : {};
      })(),
      photoIds: [],
    };
    const experience = await createExperience(
      data,
      { projectId: manifest.projectIds[def.project] ?? null, personIds: rand.sample(manifest.personIds, rand.int(1, 3)) },
      now - (EXPERIENCES.length - index) * day * 3,
    );
    if (index % 3 !== 2) {
      const project = PROJECTS[def.project]!;
      const colors = getProjectColor(rand.pick(['ocean', 'sky', 'sand', 'forest', 'coral', 'plum', 'amber', 'rose']));
      const photoIds: ID[] = [];
      for (let n = rand.int(1, 3); n > 0; n--) {
        const image = svgToBuffer(createCoverSvg(rand, colors.from, colors.to, n === 1 ? project.motif : rand.pick(MOTIFS)));
        photoIds.push(
          await addPhoto({
            ownerType: 'experience',
            ownerId: experience.id,
            meta: { mimeType: 'image/svg+xml', width: 960, height: 600, byteSize: image.byteLength, caption: '' },
            data: image,
            thumbnail: image,
          }),
        );
      }
      await updateExperience(experience.id, { photoIds });
    }
    manifest.experienceIds.push(experience.id);
  }

  await setMeta(META_KEYS.demoData, manifest);
  return personCount;
}

export async function hasDemoData(): Promise<boolean> {
  return Boolean(await getMeta<DemoManifest>(META_KEYS.demoData));
}

/** Removes exactly the records created by loadDemoData – other data is left untouched. */
export async function removeDemoData(): Promise<void> {
  const manifest = await getMeta<DemoManifest>(META_KEYS.demoData);
  if (!manifest) return;
  for (const id of manifest.experienceIds) await deleteExperience(id);
  for (const id of manifest.personIds) await deletePerson(id);
  for (const id of manifest.projectIds) await deleteProject(id);
  await db.meta.delete(META_KEYS.demoData);
}

// ---------------------------------------------------------------------------
// Demo templates (custom fields) with value generators
// ---------------------------------------------------------------------------

interface DemoField {
  field: FieldDefinition;
  value: (rand: SeededRandom) => CustomValues[string];
}

function demoField(type: FieldType, label: string, sortOrder: number, options: string[] = [], extra: Partial<FieldDefinition> = {}): FieldDefinition {
  return { ...createField(type, sortOrder), label, options: options.map((o) => ({ id: createId(), label: o })), ...extra };
}

function pickOption(field: FieldDefinition) {
  return (rand: SeededRandom) => rand.pick(field.options).id;
}

function pickOptions(field: FieldDefinition) {
  return (rand: SeededRandom) => rand.sample(field.options, rand.int(1, 2)).map((o) => o.id);
}

/** project index → kind → fields */
function demoTemplateDefinitions(): Record<number, Partial<Record<TemplateKind, DemoField[]>>> {
  const hobbies = demoField('multiSelect', 'Gemeinsame Hobbys', 1, ['Kochen', 'Musik', 'Spieleabende', 'Kino', 'Reisen']);
  const condition = demoField('singleSelect', 'Kondition', 0, ['Gemütlich', 'Sportlich', 'Gipfelstürmer']);
  const sports = demoField('multiSelect', 'Sportarten', 0, ['Laufen', 'Volleyball', 'Bouldern', 'Radfahren']);
  const level = demoField('singleSelect', 'Niveau', 1, ['Anfänger', 'Fortgeschritten', 'Profi']);
  return {
    0: {
      person: [
        { field: demoField('shortText', 'Lieblingsessen', 0, [], { description: 'Was kocht man für sie oder ihn?' }), value: (r) => r.pick(['Ramen', 'Lasagne', 'Falafel', 'Pho', 'Käsespätzle', 'Tacos']) },
        { field: hobbies, value: pickOptions(hobbies) },
      ],
    },
    1: {
      experience: [
        { field: demoField('shortText', 'Unterkunft', 0), value: (r) => r.pick(['Hostel', 'Ferienwohnung', 'Zelt', 'Pension']) },
        { field: demoField('boolean', 'Würde wiederkommen', 1), value: (r) => r.chance(0.8) },
      ],
    },
    2: {
      person: [{ field: condition, value: pickOption(condition) }],
      experience: [
        { field: demoField('number', 'Höhenmeter', 0), value: (r) => r.int(4, 18) * 100 },
        { field: demoField('place', 'Hütte', 1), value: (r) => r.pick(['Lamsenjochhütte', 'Prinz-Luitpold-Haus', 'Rappenseehütte']) },
      ],
    },
    5: {
      person: [
        { field: sports, value: pickOptions(sports) },
        { field: level, value: pickOption(level) },
      ],
      experience: [{ field: demoField('number', 'Distanz (km)', 0), value: (r) => r.int(5, 42) }],
    },
  };
}

async function setupDemoTemplates(projectIds: ID[]): Promise<Map<string, DemoField[]>> {
  const result = new Map<string, DemoField[]>();
  for (const [index, kinds] of Object.entries(demoTemplateDefinitions())) {
    const projectId = projectIds[Number(index)];
    if (!projectId) continue;
    for (const [kind, fields] of Object.entries(kinds) as [TemplateKind, DemoField[]][]) {
      const template = await getTemplate(projectId, kind);
      if (!template) continue;
      await saveTemplateFields(template.id, fields.map((f) => f.field));
      result.set(`${projectId}:${kind}`, fields);
    }
  }
  return result;
}

function demoValues(fields: DemoField[], rand: SeededRandom): CustomValues {
  return Object.fromEntries(fields.map(({ field, value }) => [field.id, value(rand)]));
}
