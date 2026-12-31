import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ClipboardCheck, ArrowRight, Info } from 'lucide-react';
import { getRecordsReadiness } from '@/lib/readiness-records';

export const metadata = { title: 'Survey Readiness | NyxCitadel' };
export const dynamic = 'force-dynamic';

export default async function SurveyReadinessPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const readiness = await getRecordsReadiness(session.user.facilityId);

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2 px-1">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <ClipboardCheck className="w-6 h-6 text-amber-400" /> Survey Readiness
        </h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Every number here is a count of this facility&apos;s own records. A category with no
          records is not scored - it says so, instead of borrowing a baseline or a comparison.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        {readiness.overallPct === null ? (
          <>
            <div className="text-lg font-bold">Not enough records to measure yet</div>
            <p className="text-sm text-muted-foreground mt-1">
              None of the categories below have records yet, so there is no overall figure.
              Add policies, drills, rounds, action plans, or training records and readiness
              will be measured from them.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
              <span className="text-5xl font-extrabold">{readiness.overallPct}%</span>
              <span className="text-sm text-muted-foreground pb-1.5">
                average across the {readiness.scoredCategories} categor{readiness.scoredCategories === 1 ? 'y' : 'ies'} with records
              </span>
            </div>
            <div className="h-3 rounded-full bg-muted mt-4 overflow-hidden">
              <div className="h-full bg-amber-500 rounded-full" style={{ width: `${readiness.overallPct}%` }} />
            </div>
          </>
        )}
      </div>

      <div className="space-y-3">
        {readiness.categories.map((cat) => (
          <div key={cat.id} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-bold break-words">{cat.label}</h2>
                <p className="text-sm text-muted-foreground mt-1">{cat.detail}</p>
              </div>
              <div className="text-right flex-shrink-0">
                {cat.pct === null ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                    <Info className="w-3.5 h-3.5" /> No records yet
                  </span>
                ) : (
                  <span className="text-2xl font-extrabold">{cat.pct}%</span>
                )}
              </div>
            </div>
            {cat.pct !== null && (
              <div className="h-2 rounded-full bg-muted mt-3 overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: `${cat.pct}%` }} />
              </div>
            )}
            <Link
              href={cat.href}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-400 hover:text-amber-300 mt-3"
            >
              Open the records <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Measured {new Date(readiness.computedAt).toLocaleString('en-US')} from this facility&apos;s
        records only. Categories without records are left out of the overall figure rather than
        scored as zero or as perfect.
      </p>
    </div>
  );
}
