import type { LucideIcon } from 'lucide-react';
import { BackHeader } from '@/components/ui/BackHeader';
import { ComingSoon } from '@/components/ui/ComingSoon';

interface PlannedPageProps {
  icon: LucideIcon;
  phase: number;
  title: string;
  features: string[];
  backLabel?: string;
  fallback?: string;
}

/** Route placeholder for screens that are implemented in a later phase. */
export function PlannedPage({ icon, phase, title, features, backLabel, fallback }: PlannedPageProps) {
  return (
    <>
      <BackHeader backLabel={backLabel} fallback={fallback} />
      <h1 className="pb-5 pt-1 text-[28px] font-bold tracking-tight">{title}</h1>
      <ComingSoon icon={icon} phase={phase} title="In Planung" features={features} />
    </>
  );
}
