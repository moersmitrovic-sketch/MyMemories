import type { LucideIcon } from 'lucide-react';
import { Card } from './Card';

interface ComingSoonProps {
  icon: LucideIcon;
  phase: number;
  title: string;
  features: string[];
}

/** Placeholder for modules that are scheduled for a later development phase. */
export function ComingSoon({ icon: Icon, phase, title, features }: ComingSoonProps) {
  return (
    <Card className="animate-fade-up overflow-hidden">
      <div className="flex items-center gap-4 border-b border-separator p-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/12 text-accent">
          <Icon className="h-6 w-6" strokeWidth={1.9} />
        </div>
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-wide text-accent">Phase {phase}</p>
          <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>
        </div>
      </div>
      <ul className="space-y-2.5 p-5">
        {features.map((feature) => (
          <li key={feature} className="flex gap-3 text-[15px] text-muted">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-subtle" />
            {feature}
          </li>
        ))}
      </ul>
    </Card>
  );
}
