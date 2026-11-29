import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { FormSection, TextAreaRow, TextRow } from '@/components/form/FormFields';
import { ImagePicker } from '@/components/form/ImagePicker';
import { ColorPicker, IconPicker } from '@/components/form/AppearancePickers';
import { EmptyState } from '@/components/ui/EmptyState';
import { getProject } from '@/db/repositories/projects';
import { DEFAULT_PROJECT_COLOR, DEFAULT_PROJECT_ICON, getProjectColor } from '@/domain/projectAppearance';
import { saveProject } from '@/services/projects';
import { ProjectIcon } from './components/ProjectIcon';
import { ChevronRight, Layers } from 'lucide-react';
import { Link } from 'react-router';
import type { ID } from '@/domain/types';

interface Draft {
  name: string;
  description: string;
  icon: string;
  color: string;
}

const EMPTY: Draft = { name: '', description: '', icon: DEFAULT_PROJECT_ICON, color: DEFAULT_PROJECT_COLOR };

export function ProjectFormPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft | null>(projectId ? null : EMPTY);
  const [coverPhotoId, setCoverPhotoId] = useState<ID | null>(null);
  const [cover, setCover] = useState<File | null | undefined>(undefined);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    void getProject(projectId).then((project) => {
      if (!active) return;
      if (!project) return setNotFound(true);
      setDraft({ name: project.name, description: project.description, icon: project.icon, color: project.color });
      setCoverPhotoId(project.coverPhotoId);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  const update = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const cancel = () => navigate(projectId ? `/projekte/${projectId}` : '/projekte', { replace: true });

  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return setError('Bitte gib dem Projekt einen Namen.');
    setSaving(true);
    try {
      const id = await saveProject(projectId ?? null, {
        data: { ...draft, name: draft.name.trim(), description: draft.description.trim() },
        cover,
      });
      void navigate(`/projekte/${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
      setSaving(false);
    }
  };

  if (notFound) return <EmptyState className="pt-24" icon={Layers} title="Projekt nicht gefunden" />;

  const color = getProjectColor(draft?.color ?? DEFAULT_PROJECT_COLOR);

  return (
    <>
      <NavBar
        title={projectId ? 'Projekt bearbeiten' : 'Neues Projekt'}
        left={<NavTextButton onClick={cancel}>Abbrechen</NavTextButton>}
        right={
          <NavTextButton bold onClick={save} disabled={!draft || saving}>
            {saving ? 'Sichern …' : 'Sichern'}
          </NavTextButton>
        }
      />
      {draft && (
        <div className="animate-fade-in pt-2">
          <FormSection title="Titelbild" footer="Ohne Titelbild wird ein Farbverlauf in der Projektfarbe verwendet.">
            <ImagePicker
              shape="cover"
              label="Titelbild wählen"
              photoId={coverPhotoId}
              pending={cover}
              onChange={setCover}
              fallback={
                <span className="relative flex h-full w-full items-end p-4 text-left text-white" style={{ background: `linear-gradient(135deg, ${color.to}, ${color.from})` }}>
                  <span className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-[14px] bg-white/20 backdrop-blur-md">
                    <ProjectIcon icon={draft.icon} className="h-5 w-5" />
                  </span>
                  <span className="text-[22px] font-bold tracking-tight">{draft.name || 'Projektname'}</span>
                </span>
              }
            />
          </FormSection>

          <FormSection>
            <TextRow
              label="Name"
              value={draft.name}
              onChange={(name) => {
                update({ name });
                setError(null);
              }}
              placeholder="z. B. Reisen"
              maxLength={60}
              autoFocus={!projectId}
              enterKeyHint="next"
              error={error ?? undefined}
            />
            <TextAreaRow label="Beschreibung" value={draft.description} onChange={(description) => update({ description })} placeholder="Worum geht es in diesem Projekt?" rows={3} maxLength={500} />
          </FormSection>

          <FormSection title="Symbol">
            <IconPicker value={draft.icon} onChange={(icon) => update({ icon })} />
          </FormSection>

          <FormSection title="Farbe">
            <ColorPicker value={draft.color} onChange={(c) => update({ color: c })} />
          </FormSection>

          <FormSection
            title="Vorlagen"
            footer="Eigene Felder für Personen und Erlebnisse dieses Projekts, z. B. „Niveau“ oder „Lieblingsessen“."
          >
            {projectId ? (
              <>
                <Link to={`/projekte/${projectId}/vorlagen?art=person`} className="flex min-h-[52px] items-center justify-between border-b border-separator px-4 text-[17px] active:bg-fill">
                  Personenprofil-Vorlage <ChevronRight className="h-4 w-4 text-subtle" strokeWidth={2.5} />
                </Link>
                <Link to={`/projekte/${projectId}/vorlagen?art=erlebnis`} className="flex min-h-[52px] items-center justify-between px-4 text-[17px] active:bg-fill">
                  Erlebnis-Vorlage <ChevronRight className="h-4 w-4 text-subtle" strokeWidth={2.5} />
                </Link>
              </>
            ) : (
              <div className="px-4 py-3 text-[15px] text-muted">Vorlagen kannst du nach dem ersten Sichern bearbeiten.</div>
            )}
          </FormSection>
        </div>
      )}
    </>
  );
}
