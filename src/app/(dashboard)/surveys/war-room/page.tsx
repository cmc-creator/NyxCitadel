import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Siren, FileText } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Survey War Room' };

function formatLabel(value: string) {
  return value.replace(/_/g, ' ');
}

export default async function SurveyWarRoomPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const facilityId = session.user.facilityId;

  const [facility, activeSurvey] = await Promise.all([
    prisma.facility.findUnique({
      where: { id: facilityId },
      select: { name: true },
    }),
    prisma.survey.findFirst({
      where: { facilityId, status: 'IN_PROGRESS' },
      orderBy: [{ conductedDate: 'desc' }, { updatedAt: 'desc' }],
    }),
  ]);

  return (
    <div className="max-w-7xl mx-auto space-y-8 py-2">
      <div className="border-b border-border pb-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/20 text-red-300 border border-red-500/30">
            Survey War Room
          </span>
        </div>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2">
          <Siren className="w-7 h-7 text-red-400" /> Survey War Room
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {facility?.name ?? 'Your facility'}
        </p>
      </div>

      {!activeSurvey ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center space-y-3 shadow-sm">
          <FileText className="w-8 h-8 text-muted-foreground mx-auto" />
          <h2 className="text-lg font-bold text-foreground">No survey in progress</h2>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            There is no survey recorded as in progress for this facility. When a survey is
            recorded with an in-progress status, its details will appear here.
          </p>
          <Link
            href="/surveys"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all shadow-md"
          >
            Open Surveys
          </Link>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {formatLabel(activeSurvey.regulatoryBody)} - {formatLabel(activeSurvey.surveyType)}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Status: {formatLabel(activeSurvey.status)}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Conducted Date</span>
              <span className="text-muted-foreground">{activeSurvey.conductedDate ? formatDate(activeSurvey.conductedDate) : 'Not recorded'}</span>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Surveyors</span>
              <span className="text-muted-foreground">{activeSurvey.surveyorNames || 'Not recorded'}</span>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Findings</span>
              <span className="text-muted-foreground">{activeSurvey.findingCount ?? 'Not recorded'}</span>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Response Deadline</span>
              <span className="text-muted-foreground">{activeSurvey.responseDeadline ? formatDate(activeSurvey.responseDeadline) : 'Not recorded'}</span>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Immediate Jeopardy</span>
              <span className="text-muted-foreground">{activeSurvey.immediateJeopardy ? 'Yes' : 'No'}</span>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Condition Level Finding</span>
              <span className="text-muted-foreground">{activeSurvey.conditionLevel ? 'Yes' : 'No'}</span>
            </div>
          </div>

          {activeSurvey.notes && (
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1 text-xs">
              <span className="font-bold text-foreground block uppercase text-[10px] tracking-wider">Notes</span>
              <p className="text-muted-foreground leading-relaxed">{activeSurvey.notes}</p>
            </div>
          )}

          <Link
            href="/surveys"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all shadow-md"
          >
            Open Surveys
          </Link>
        </div>
      )}
    </div>
  );
}
