import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router';
import { CalendarHeart, Clock, ImagePlus, MapPin, MessageSquareText, Star, Trash2 } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { PhotoImage } from '@/components/ui/PhotoImage';
import { PhotoGrid } from '@/components/ui/PhotoGrid';
import { PhotoLightbox } from '@/components/ui/PhotoLightbox';
import { StarRating } from '@/components/ui/StarRating';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Sheet } from '@/components/ui/Sheet';
import { ProjectIcon } from '@/features/projects/components/ProjectIcon';
import { CustomFieldValues } from '@/components/form/CustomFields';
import { deleteExperience } from '@/db/repositories/experiences';
import { updatePhotoMeta } from '@/db/repositories/photos';
import { addExperiencePhotos, loadExperienceDetail, moveExperiencePhoto, removeExperiencePhoto } from '@/services/experiences';
import { ImageImportError } from '@/services/images';
import { getProjectColor } from '@/domain/projectAppearance';
import { personDisplayName, type ID } from '@/domain/types';
import { getCountry } from '@/lib/countries';
import { parseIsoDate, plural } from '@/lib/format';

const longDate = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function ExperienceDetailPage() {
  const { experienceId = '' } = useParams();
  const navigate = useNavigate();
  const detail = useLiveQuery(() => loadExperienceDetail(experienceId), [experienceId]);
  const inputRef = useRef<HTMLInputElement>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [caption, setCaption] = useState<{ id: ID; text: string } | null>(null);
  const [confirm, setConfirm] = useState<{ type: 'experience' } | { type: 'photo'; id: ID } | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (detail === null) {
    return (
      <>
        <NavBar backLabel="Erlebnisse" backTo="/erlebnisse" />
        <EmptyState className="pt-16" icon={CalendarHeart} title="Erlebnis nicht gefunden" description="Es wurde möglicherweise gelöscht." />
      </>
    );
  }

  const nav = (
    <NavBar
      backLabel="Erlebnisse"
      backTo="/erlebnisse"
      right={detail && <NavTextButton onClick={() => navigate(`/erlebnisse/${experienceId}/bearbeiten`)}>Bearbeiten</NavTextButton>}
    />
  );
  if (!detail) return <>{nav}<div className="aspect-[4/3] animate-pulse rounded-card bg-fill" /></>;

  const { experience, persons, project, photos } = detail;
  const country = getCountry(experience.countryCode);
  const cover = photos[0];
  const color = getProjectColor(project?.color ?? 'graphite');
  const photoIds = photos.map((p) => p.id);
  const captions = new Map(photos.map((p) => [p.id, p.caption]));

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setAdding(true);
    setError(null);
    try {
      await addExperiencePhotos(experience.id, Array.from(files));
    } catch (err) {
      setError(err instanceof ImageImportError ? err.message : 'Fotos konnten nicht importiert werden.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      {nav}
      <article className="animate-fade-in space-y-6">
        <header className="relative -mx-5 overflow-hidden sm:mx-0 sm:rounded-card">
          <div className="relative aspect-[4/3] w-full">
            {cover ? (
              <button type="button" className="absolute inset-0" onClick={() => setLightbox(0)} aria-label="Titelbild öffnen">
                <PhotoImage photoId={cover.id} variant="full" className="h-full w-full" />
              </button>
            ) : (
              <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${color.to}, ${color.from})` }} />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-white">
              <p className="text-[13px] font-semibold uppercase tracking-wide text-white/75">{longDate.format(parseIsoDate(experience.date))}</p>
              <h1 className="mt-1 text-[30px] font-bold leading-tight tracking-tight">{experience.title}</h1>
            </div>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-muted">
          {experience.time && (
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{experience.time} Uhr</span>
          )}
          {(experience.location || country) && (
            <span className="flex items-center gap-1.5">
              {country ? <span className="text-[17px]">{country.flag}</span> : <MapPin className="h-4 w-4" />}
              {[experience.location, country?.name].filter(Boolean).join(', ')}
            </span>
          )}
          {experience.rating && <StarRating value={experience.rating} />}
          {project && (
            <Link to={`/projekte/${project.id}`} className="flex h-8 items-center gap-1.5 rounded-full bg-fill px-3 text-[14px] font-medium text-text active:bg-fill-strong">
              <ProjectIcon icon={project.icon} className="h-4 w-4" style={{ color: color.value }} />
              {project.name}
            </Link>
          )}
        </div>

        {experience.description && (
          <p className="select-text whitespace-pre-line text-[17px] leading-relaxed">{experience.description}</p>
        )}

        {detail.template && <CustomFieldValues fields={detail.template.fields} values={experience.customValues} />}

        <section>
          <h2 className="mb-3 text-[20px] font-bold tracking-tight">
            {persons.length ? plural(persons.length, 'Person', 'Personen') : 'Personen'}
          </h2>
          {persons.length === 0 ? (
            <Card className="p-4 text-[15px] text-muted">Keine Personen zugeordnet.</Card>
          ) : (
            <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-1 scrollbar-none">
              {persons.map((p) => (
                <Link key={p.id} to={`/personen/${p.id}`} className="flex w-[72px] shrink-0 flex-col items-center text-center active:scale-95">
                  <Avatar photoId={p.profilePhotoId} firstName={p.firstName || p.nickname} lastName={p.lastName} className="h-[64px] w-[64px] text-[64px] shadow-card" />
                  <span className="mt-1.5 w-full truncate text-[13px] font-medium">{p.firstName || personDisplayName(p)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[20px] font-bold tracking-tight">Fotos</h2>
            {photos.length > 0 && <span className="text-[15px] text-muted tabular">{photos.length}</span>}
          </div>
          {photos.length === 0 ? (
            <Card>
              <EmptyState
                icon={ImagePlus}
                title="Noch keine Fotos"
                action={<Button variant="tinted" disabled={adding} onClick={() => inputRef.current?.click()}>{adding ? 'Import …' : 'Fotos hinzufügen'}</Button>}
              />
            </Card>
          ) : (
            <PhotoGrid photoIds={photoIds} onOpen={setLightbox} onAdd={() => inputRef.current?.click()} adding={adding} />
          )}
          {error && <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p>}
          <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
        </section>

        <ListGroup className="mt-10">
          <ListRow icon={Trash2} iconClassName="bg-danger" label="Erlebnis löschen" destructive onClick={() => setConfirm({ type: 'experience' })} />
        </ListGroup>
      </article>

      <PhotoLightbox
        photoIds={photoIds}
        index={lightbox}
        onIndexChange={setLightbox}
        caption={(id) => captions.get(id)}
        actions={(photoId) => (
          <>
            <Button variant="secondary" size="sm" className="h-10 bg-white/15 text-white" disabled={photoId === photoIds[0]} onClick={async () => { await moveExperiencePhoto(experience.id, photoId, 0); setLightbox(0); }}>
              <Star className="h-4 w-4" /> {photoId === photoIds[0] ? 'Titelbild' : 'Als Titelbild'}
            </Button>
            <Button variant="secondary" size="sm" className="h-10 bg-white/15 text-white" onClick={() => setCaption({ id: photoId, text: captions.get(photoId) ?? '' })}>
              <MessageSquareText className="h-4 w-4" /> Text
            </Button>
            <Button variant="danger" size="sm" className="h-10 bg-white/15 text-[#ff6b6b]" onClick={() => setConfirm({ type: 'photo', id: photoId })}>
              <Trash2 className="h-4 w-4" /> Löschen
            </Button>
          </>
        )}
      />

      <Sheet open={caption !== null} onClose={() => setCaption(null)} title="Bildunterschrift">
        {caption && (
          <>
            <input
              value={caption.text}
              onChange={(e) => setCaption({ ...caption, text: e.target.value })}
              maxLength={200}
              autoFocus
              aria-label="Bildunterschrift"
              placeholder="Was ist auf dem Foto zu sehen?"
              className="h-12 w-full rounded-xl bg-surface px-4 text-[17px] outline-none ring-accent focus:ring-2"
            />
            <Button size="lg" className="mt-3" onClick={async () => { await updatePhotoMeta(caption.id, { caption: caption.text.trim() }); setCaption(null); }}>
              Sichern
            </Button>
          </>
        )}
      </Sheet>

      <ConfirmSheet
        open={confirm?.type === 'photo'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (confirm?.type !== 'photo') return;
          await removeExperiencePhoto(experience.id, confirm.id);
          setLightbox(null);
        }}
        title="Foto löschen?"
        description="Das Foto wird endgültig von diesem Gerät entfernt."
        confirmLabel="Foto löschen"
        destructive
      />
      <ConfirmSheet
        open={confirm?.type === 'experience'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await deleteExperience(experience.id);
          void navigate('/erlebnisse', { replace: true });
        }}
        title={`„${experience.title}“ löschen?`}
        description="Das Erlebnis und seine Fotos werden endgültig entfernt. Die beteiligten Personen bleiben erhalten."
        confirmLabel="Erlebnis löschen"
        destructive
      />
    </>
  );
}
