import Link from 'next/link';
import { ArrowRight, CheckCircle2, ListChecks } from 'lucide-react';
import type { SetupStatus } from '@/lib/setup-status';

// Dashboard setup checklist. Renders only while setup is incomplete, and
// points at the single next step so an empty facility never just sits
// blank. All state comes from the facility's real records.
export function SetupChecklistCard({ status }: { status: SetupStatus }) {
  if (status.complete || !status.nextStep) return null;
  const next = status.nextStep;

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-amber-400" /> Finish setting up your facility
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {status.doneCount} of {status.totalSteps} steps done. Next: <strong className="text-foreground">{next.title}</strong> - {next.evidence.toLowerCase()}.
          </p>
        </div>
        <Link
          href={next.href}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-amber-500 text-black text-sm font-bold hover:bg-amber-400 transition-colors flex-shrink-0"
        >
          {next.actionLabel} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="h-2 rounded-full bg-muted mt-4 overflow-hidden">
        <div
          className="h-full bg-amber-500 rounded-full"
          style={{ width: `${Math.round((status.doneCount / status.totalSteps) * 100)}%` }}
        />
      </div>

      <ul className="mt-4 space-y-2">
        {status.steps.map((step) => (
          <li key={step.id} className="flex items-center gap-2.5 text-sm">
            {step.done ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ) : (
              <span className="w-4 h-4 rounded-full border border-border flex-shrink-0" />
            )}
            <span className={step.done ? 'text-muted-foreground line-through' : ''}>{step.title}</span>
            <span className="text-xs text-muted-foreground">- {step.evidence}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
