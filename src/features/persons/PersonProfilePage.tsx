import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Download, Trash2, UserRound } from 'lucide-react';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { deletePerson } from '@/db/repositories/persons';
import { buildPersonExport, loadPersonProfile } from '@/services/persons';
import { fileNamePart, saveFile } from '@/services/fileExport';
import { personDisplayName } from '@/domain/types';
import { toIsoDate } from '@/lib/format';
import { ProfileHero } from './profile/ProfileHero';
import { isProfileTab, ProfileTabs, type ProfileTabId } from './profile/ProfileTabs';
import {
  ExperiencesSection,
  MasterDataSection,
  NotesSection,
  OverviewSection,
  PhotosSection,
  ProjectsSection,
  StatisticsSection,
} from './profile/sections';

export function PersonProfilePage() {
  const { personId = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const profile = useLiveQuery(() => loadPersonProfile(personId), [personId]);
  const [confirm, setConfirm] = useState<'delete' | 'export' | null>(null);

  const param = searchParams.get('bereich');
  const tab: ProfileTabId = isProfileTab(param) ? param : 'uebersicht';
  const setTab = (next: ProfileTabId) =>
    setSearchParams(next === 'uebersicht' ? {} : { bereich: next }, { replace: true, preventScrollReset: true });

  if (profile === null) {
    return (
      <>
        <NavBar backLabel="Personen" backTo="/personen" />
        <EmptyState className="pt-16" icon={UserRound} title="Person nicht gefunden" description="Sie wurde möglicherweise gelöscht." />
      </>
    );
  }

  const editLink = `/personen/${personId}/bearbeiten`;

  return (
    <>
      <NavBar
        backLabel="Personen"
        backTo="/personen"
        title={profile ? personDisplayName(profile.person) : undefined}
        right={profile && <NavTextButton onClick={() => navigate(editLink)}>Bearbeiten</NavTextButton>}
      />
      {!profile ? (
        <div className="mx-auto mt-6 h-32 w-32 animate-pulse rounded-full bg-fill" />
      ) : (
        <div className="animate-fade-in">
          <ProfileHero person={profile.person} />
          <ProfileTabs
            value={tab}
            onChange={setTab}
            counts={{ erlebnisse: profile.experiences.length, fotos: profile.photos.length, projekte: profile.stats.projectCount }}
          />

          <div role="tabpanel" key={tab} className="animate-fade-in">
            {tab === 'uebersicht' && <OverviewSection profile={profile} onShowTab={setTab} />}
            {tab === 'stammdaten' && <MasterDataSection profile={profile} />}
            {tab === 'erlebnisse' && <ExperiencesSection profile={profile} />}
            {tab === 'fotos' && <PhotosSection profile={profile} />}
            {tab === 'projekte' && <ProjectsSection profile={profile} onManage={() => navigate(editLink)} />}
            {tab === 'notizen' && <NotesSection profile={profile} />}
            {tab === 'statistiken' && <StatisticsSection profile={profile} />}
          </div>

          <ListGroup className="mt-10" footer="Der Export enthält alle Angaben, Projektnotizen, gemeinsamen Erlebnisse und Fotos dieser Person.">
            <ListRow icon={Download} iconClassName="bg-accent" label="Daten exportieren" onClick={() => setConfirm('export')} />
            <ListRow icon={Trash2} iconClassName="bg-danger" label="Person löschen" destructive onClick={() => setConfirm('delete')} />
          </ListGroup>

          <ConfirmSheet
            open={confirm === 'export'}
            onClose={() => setConfirm(null)}
            onConfirm={async () => {
              const data = await buildPersonExport(personId);
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              await saveFile(blob, `mymemories-${fileNamePart(personDisplayName(profile.person))}-${toIsoDate(new Date())}.json`);
            }}
            title="Daten exportieren?"
            description="Die Exportdatei (JSON) ist nicht verschlüsselt. Bewahre sie sicher auf und gib sie nur an die betroffene Person weiter."
            confirmLabel="Exportieren"
          />
          <ConfirmSheet
            open={confirm === 'delete'}
            onClose={() => setConfirm(null)}
            onConfirm={async () => {
              await deletePerson(personId);
              void navigate('/personen', { replace: true });
            }}
            title={`${personDisplayName(profile.person)} löschen?`}
            description="Alle Angaben, Fotos, Projektzuordnungen und Verknüpfungen zu Erlebnissen werden endgültig entfernt. Die Erlebnisse selbst bleiben erhalten."
            confirmLabel="Endgültig löschen"
            destructive
          />
        </div>
      )}
    </>
  );
}
