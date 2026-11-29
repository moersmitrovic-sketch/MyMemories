import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router';
import { Archive, ArchiveRestore, ChartPie, Earth, ArrowDownUp, CalendarHeart, CalendarPlus, Search, SlidersHorizontal, X, Layers, Trash2, UserPlus, Users } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { deleteProject, setProjectArchived } from '@/db/repositories/projects';
import { loadProjectDetail } from '@/services/projects';
import { formatNumber } from '@/lib/format';
import { PersonList } from '@/features/persons/components/PersonViews';
import { ExperienceList } from '@/features/experiences/components/ExperienceList';
import { ProjectCoverArt } from './components/ProjectTile';
import { FilterChip } from '@/components/ui/FilterChip';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { formatFieldValue, isFilterableField } from '@/domain/fields';
import type { FieldDefinition } from '@/domain/types';
import {
  EMPTY_PROJECT_FILTERS,
  filterProjectExperiences,
  filterProjectPersons,
  type ProjectContentFilters,
} from '@/services/search';

type Tab = 'persons' | 'experiences';

export function ProjectDetailPage() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const detail = useLiveQuery(() => loadProjectDetail(projectId), [projectId]);
  const [tab, setTab] = useState<Tab>('persons');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [filters, setFilters] = useState<ProjectContentFilters>(EMPTY_PROJECT_FILTERS);
  const [fieldPicker, setFieldPicker] = useState<FieldDefinition | null>(null);

  if (detail === null) {
    return (
      <>
        <NavBar backLabel="Projekte" backTo="/projekte" />
        <EmptyState className="pt-16" icon={Layers} title="Projekt nicht gefunden" description="Es wurde möglicherweise gelöscht." />
      </>
    );
  }

  const project = detail?.project;
  const visiblePersons = detail ? filterProjectPersons(detail, filters) : [];
  const visibleExperiences = detail ? filterProjectExperiences(detail, filters) : [];

  return (
    <>
      <NavBar
        backLabel="Projekte"
        backTo="/projekte"
        right={project && <NavTextButton onClick={() => navigate(`/projekte/${project.id}/bearbeiten`)}>Bearbeiten</NavTextButton>}
      />
      {!detail || !project ? (
        <div className="h-64 animate-pulse rounded-card bg-fill" />
      ) : (
        <div className="animate-fade-in space-y-6">
          <ProjectCoverArt project={project} className="h-64">
            {project.archived && (
              <span className="mb-2 inline-block rounded-full bg-white/25 px-2.5 py-0.5 text-[12px] font-semibold backdrop-blur">Archiviert</span>
            )}
            <h1 className="text-[30px] font-bold leading-tight tracking-tight">{project.name}</h1>
          </ProjectCoverArt>

          {project.description && <p className="px-1 text-[17px] leading-snug text-muted">{project.description}</p>}

          <div className="grid grid-cols-4 gap-2">
            {[
              ['Personen', detail.stats.persons],
              ['Erlebnisse', detail.stats.experiences],
              ['Länder', detail.stats.countries],
              ['Fotos', detail.stats.photos],
            ].map(([label, value]) => (
              <Card key={label} className="px-2 py-3 text-center">
                <p className="text-[22px] font-bold leading-none tabular">{formatNumber(value as number)}</p>
                <p className="mt-1 text-[12px] font-medium text-muted">{label}</p>
              </Card>
            ))}
          </div>

          <SegmentedControl<Tab>
            ariaLabel="Ansicht"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'persons', label: 'Personen' },
              { value: 'experiences', label: 'Erlebnisse' },
            ]}
          />

          <ProjectFilterBar
            fields={(tab === 'persons' ? detail.personTemplate : detail.experienceTemplate)?.fields.filter((f) => !f.archived && isFilterableField(f)) ?? []}
            filters={filters}
            onChange={setFilters}
            onPickField={setFieldPicker}
            tab={tab}
          />

          {tab === 'persons' ? (
            <div className="space-y-3">
              {detail.persons.length > 0 && visiblePersons.length === 0 ? (
                <EmptyState icon={Search} title="Keine Treffer" description="Passe Suche oder Filter an." />
              ) : detail.persons.length === 0 ? (
                <Card>
                  <EmptyState icon={Users} title="Noch niemand in diesem Projekt" description="Füge Personen hinzu oder ordne bestehende Personen über ihr Profil zu." />
                </Card>
              ) : (
                <PersonList persons={visiblePersons} />
              )}
              <Button variant="tinted" size="lg" onClick={() => navigate(`/personen/neu?projekt=${project.id}`)}>
                <UserPlus className="h-5 w-5" /> Person hinzufügen
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {detail.experiences.length > 0 && visibleExperiences.length === 0 ? (
                <EmptyState icon={Search} title="Keine Treffer" description="Passe Suche oder Filter an." />
              ) : detail.experiences.length === 0 ? (
                <Card>
                  <EmptyState icon={CalendarHeart} title="Noch keine Erlebnisse" description="Halte gemeinsame Momente in diesem Projekt fest." />
                </Card>
              ) : (
                <ExperienceList experiences={visibleExperiences} personsById={detail.personsById} projectsById={detail.projectsById} />
              )}
              <Button variant="tinted" size="lg" onClick={() => navigate(`/erlebnisse/neu?projekt=${project.id}`)}>
                <CalendarPlus className="h-5 w-5" /> Erlebnis hinzufügen
              </Button>
            </div>
          )}

          <ListGroup>
            <ListRow icon={ChartPie} iconClassName="bg-[#5a5fd6]" label="Projektstatistiken" to={`/statistiken?projekt=${project.id}`} />
            <ListRow icon={Earth} iconClassName="bg-[#c27c00]" label="Länder-Challenge im Projekt" to={`/statistiken?bereich=laender&projekt=${project.id}`} />
          </ListGroup>

          <ListGroup title="Vorlagen" footer="Eigene Zusatzfelder für Personen und Erlebnisse in diesem Projekt.">
            <ListRow icon={SlidersHorizontal} iconClassName="bg-accent" label="Personenprofil-Vorlage" detail={String(detail.personTemplate?.fields.filter((f) => !f.archived).length ?? 0)} to={`/projekte/${project.id}/vorlagen?art=person`} />
            <ListRow icon={SlidersHorizontal} iconClassName="bg-accent" label="Erlebnis-Vorlage" detail={String(detail.experienceTemplate?.fields.filter((f) => !f.archived).length ?? 0)} to={`/projekte/${project.id}/vorlagen?art=erlebnis`} />
          </ListGroup>

          <ListGroup footer="Archivierte Projekte erscheinen nicht mehr in der Übersicht. Beim Löschen bleiben Personen und Erlebnisse erhalten.">
            <ListRow
              icon={project.archived ? ArchiveRestore : Archive}
              iconClassName="bg-muted"
              label={project.archived ? 'Wiederherstellen' : 'Archivieren'}
              onClick={() => setProjectArchived(project.id, !project.archived)}
            />
            <ListRow icon={Trash2} iconClassName="bg-danger" label="Projekt löschen" destructive onClick={() => setConfirmDelete(true)} />
          </ListGroup>

          <OptionPickerSheet<string | boolean | null>
            open={fieldPicker !== null}
            title={fieldPicker?.label ?? ''}
            value={filters.fieldFilters.find((f) => f.fieldId === fieldPicker?.id)?.value ?? null}
            options={[
              { value: null, label: 'Alle' },
              ...(fieldPicker?.type === 'boolean'
                ? [{ value: true, label: 'Ja' }, { value: false, label: 'Nein' }]
                : (fieldPicker?.options ?? []).filter((o) => !o.archived).map((o) => ({ value: o.id, label: o.label }))),
            ]}
            onSelect={(value) =>
              fieldPicker &&
              setFilters((f) => ({
                ...f,
                fieldFilters: [
                  ...f.fieldFilters.filter((x) => x.fieldId !== fieldPicker.id),
                  ...(value === null ? [] : [{ fieldId: fieldPicker.id, value }]),
                ],
              }))
            }
            onClose={() => setFieldPicker(null)}
          />

          <ConfirmSheet
            open={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            onConfirm={async () => {
              await deleteProject(project.id);
              void navigate('/projekte', { replace: true });
            }}
            title={`„${project.name}“ löschen?`}
            description="Das Projekt, seine Vorlagen, das Titelbild und die projektspezifischen Angaben werden gelöscht. Personen und Erlebnisse bleiben erhalten."
            confirmLabel="Projekt löschen"
            destructive
          />
        </div>
      )}
    </>
  );
}

interface ProjectFilterBarProps {
  tab: Tab;
  fields: FieldDefinition[];
  filters: ProjectContentFilters;
  onChange: (filters: ProjectContentFilters) => void;
  onPickField: (field: FieldDefinition) => void;
}

/** Search field, custom field filters and sort toggle inside a project. */
function ProjectFilterBar({ tab, fields, filters, onChange, onPickField }: ProjectFilterBarProps) {
  const sortLabel =
    tab === 'persons'
      ? filters.personSort === 'name' ? 'Name A–Z' : 'Zuletzt hinzugefügt'
      : filters.experienceSort === 'newest' ? 'Neueste zuerst' : 'Älteste zuerst';
  const toggleSort = () =>
    onChange(
      tab === 'persons'
        ? { ...filters, personSort: filters.personSort === 'name' ? 'added' : 'name' }
        : { ...filters, experienceSort: filters.experienceSort === 'newest' ? 'oldest' : 'newest' },
    );
  return (
    <div className="space-y-2.5">
      <div className="flex h-10 items-center gap-2 rounded-xl bg-fill px-3">
        <Search className="h-4 w-4 shrink-0 text-muted" />
        <input
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder={tab === 'persons' ? 'Im Projekt suchen' : 'Erlebnisse durchsuchen'}
          aria-label="Im Projekt suchen"
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
        />
        {filters.query && (
          <button type="button" aria-label="Suche leeren" onClick={() => onChange({ ...filters, query: '' })} className="text-muted">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 scrollbar-none" role="toolbar" aria-label="Filter">
        {fields.map((field) => {
          const active = filters.fieldFilters.find((f) => f.fieldId === field.id);
          const label = active
            ? `${field.label}: ${field.type === 'boolean' ? (active.value ? 'Ja' : 'Nein') : formatFieldValue({ ...field, type: 'singleSelect' }, active.value as string)}`
            : field.label;
          return (
            <FilterChip
              key={field.id}
              label={label}
              active={Boolean(active)}
              onClick={() => onPickField(field)}
              onClear={() => onChange({ ...filters, fieldFilters: filters.fieldFilters.filter((f) => f.fieldId !== field.id) })}
            />
          );
        })}
        <button type="button" onClick={toggleSort} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-fill px-3.5 text-[15px] font-medium active:bg-fill-strong">
          <ArrowDownUp className="h-4 w-4" />
          {sortLabel}
        </button>
      </div>
    </div>
  );
}
