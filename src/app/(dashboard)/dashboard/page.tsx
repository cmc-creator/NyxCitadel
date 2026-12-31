import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, ClipboardList, FileText, AlertTriangle, 
  Flame, CheckSquare, BookOpen, ArrowRight, Sparkles 
} from 'lucide-react';

import { UnannouncedSurveyDossierModal } from '@/components/executive/UnannouncedSurveyDossierModal';
import { SetupChecklistCard } from '@/components/layout/SetupChecklistCard';
import { getSetupStatus } from '@/lib/setup-status';
import { formatDate } from '@/lib/utils';
import { ExecutiveBoardSummaryWidget } from '@/components/executive/ExecutiveBoardSummaryWidget';
import { SentinelEventCountdownWidget } from '@/components/executive/SentinelEventCountdownWidget';
import { ComplianceRoiWidget } from '@/components/executive/ComplianceRoiWidget';
import PrintButton from '@/components/ui/PrintButton';

export const metadata = { title: 'Dashboard | NyxCitadel' };

const QUICK_START = [
  {
    icon: AlertTriangle,
    title: 'Log Incidents',
    desc: 'Report safety incidents and track corrective actions',
    href: '/trackers/incidents',
    color: 'from-red-500 to-orange-500',
    badge: 'Daily',
  },
  {
    icon: ClipboardList,
    title: 'QOC/LOI Tracking',
    desc: 'Manage complaints and generate AI-powered responses',
    href: '/trackers/qoc',
    color: 'from-blue-500 to-cyan-500',
    badge: 'Urgent',
  },
  {
    icon: FileText,
    title: 'Policies',
    desc: 'Edit policies, track reviews, categorize by department',
    href: '/trackers/policies',
    color: 'from-purple-500 to-pink-500',
    badge: 'Review',
  },
  {
    icon: Flame,
    title: 'Fire Safety',
    desc: 'Track compliance score, drills, inspections',
    href: '/fire-safety',
    color: 'from-orange-500 to-red-500',
    badge: 'NFPA',
  },
  {
    icon: AlertTriangle,
    title: 'Risk Assessments',
    desc: 'Document risks with attachments and evidence',
    href: '/trackers/risk-assessments',
    color: 'from-amber-500 to-orange-500',
    badge: 'Evidence',
  },
  {
    icon: CheckSquare,
    title: 'Infection Control',
    desc: 'ICRA, HAI tracking, outbreaks, hand hygiene audits',
    href: '/infection-control',
    color: 'from-teal-500 to-green-500',
    badge: 'IC',
  },
];

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect('/login');

  const facilityId = session.user.facilityId;

  const [facility, contacts, policyCount, documentCount, surveyCount, drillCount, openCapCount, openLigatureCount] = facilityId
    ? await Promise.all([
        prisma.facility.findUnique({
          where: { id: facilityId },
          select: {
            name: true,
            licenseNumber: true,
            licenseExpiry: true,
            jcAhcId: true,
            medicareId: true,
            medicaidId: true,
            facilityType: true,
            bedCount: true,
            city: true,
            state: true,
          },
        }),
        prisma.user.findMany({
          where: { facilityId, isActive: true },
          select: { id: true, name: true, email: true, title: true, role: true, phone: true },
          orderBy: { createdAt: 'asc' },
          take: 6,
        }),
        prisma.policy.count({ where: { facilityId } }),
        prisma.document.count({ where: { facilityId, deletedAt: null } }),
        prisma.survey.count({ where: { facilityId } }),
        prisma.drill.count({ where: { facilityId } }),
        prisma.correctiveActionPlan.count({
          where: { facilityId, status: { in: ['OPEN', 'IN_PROGRESS', 'OVERDUE', 'EXTENDED'] } },
        }),
        prisma.ligatureRiskItem.count({
          where: { facilityId, status: { in: ['OPEN', 'IN_MITIGATION'] } },
        }),
      ])
    : [null, [], 0, 0, 0, 0, 0, 0];

  const setupStatus = facilityId ? await getSetupStatus(facilityId) : null;

  const sentinelIncident = facilityId
    ? await prisma.incidentReport.findFirst({
        where: { facilityId, adhsReportable: true, adhsReported: false },
        orderBy: { incidentDate: 'asc' },
        select: { id: true, irNumber: true, incidentType: true, incidentDate: true },
      })
    : null;

  const dossierFacility = facility
    ? {
        name: facility.name,
        licenseNumber: facility.licenseNumber,
        licenseExpiry: facility.licenseExpiry ? formatDate(facility.licenseExpiry) : null,
        jcAhcId: facility.jcAhcId,
        medicareId: facility.medicareId,
        medicaidId: facility.medicaidId,
        facilityType: facility.facilityType,
        bedCount: facility.bedCount,
        city: facility.city,
        state: facility.state,
      }
    : null;

  const dossierCounts = facility
    ? {
        policies: policyCount,
        documents: documentCount,
        surveys: surveyCount,
        drills: drillCount,
        openCaps: openCapCount,
        openLigatureItems: openLigatureCount,
      }
    : null;

  return (
    <div className="space-y-8 pb-16">
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 rounded-2xl p-6 md:p-8 border border-slate-700 shadow-2xl">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Welcome back, {session.user.name || 'there'}!</h1>
            <p className="text-slate-300 text-sm md:text-base">Executive Command Center for your facility (Acute Psychiatric).</p>
          </div>

          <div className="flex items-center gap-2">
            <PrintButton />
            <UnannouncedSurveyDossierModal facility={dossierFacility} contacts={contacts} counts={dossierCounts} />
          </div>
        </div>
      </div>

      {/* First-run setup checklist - only while setup is incomplete */}
      {setupStatus && <SetupChecklistCard status={setupStatus} />}

      {/* State Reporting 24h Countdown Widget */}
      <SentinelEventCountdownWidget
        incident={
          sentinelIncident
            ? {
                id: sentinelIncident.id,
                irNumber: sentinelIncident.irNumber,
                incidentType: sentinelIncident.incidentType,
                incidentDate: sentinelIncident.incidentDate.toISOString(),
              }
            : null
        }
      />

      {/* C-Suite Executive Board Summary Widget */}
      <ExecutiveBoardSummaryWidget />

      {/* Executive ROI & Fine Exposure Prevention Widget */}
      <ComplianceRoiWidget facilityName={facility?.name ?? undefined} />

      {/* Quick Start Grid */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-teal-500" />
          <h2 className="text-2xl font-bold text-foreground">Quick Start</h2>
          <span className="text-xs bg-teal-100 text-teal-700 px-2.5 py-0.5 rounded-full font-medium">Most Important</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {QUICK_START.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <div className={`group relative overflow-hidden rounded-xl border border-border bg-card hover:border-teal-500 transition-all hover:shadow-lg cursor-pointer h-full p-5 flex flex-col`}>
                  <div className={`absolute inset-0 bg-gradient-to-br ${item.color} opacity-0 group-hover:opacity-5 transition-opacity`} />
                  <div className="relative z-10">
                    <div className="flex items-start justify-between mb-3">
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${item.color} flex items-center justify-center`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 text-slate-600">{item.badge}</span>
                    </div>
                    <h3 className="text-lg font-bold text-foreground mb-1">{item.title}</h3>
                    <p className="text-sm text-muted-foreground mb-4 flex-1">{item.desc}</p>
                    <div className="flex items-center gap-1 text-teal-600 font-medium text-sm group-hover:gap-2 transition-all">
                      Go <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Help Section */}
      <div className="rounded-xl border border-border bg-card p-6 flex items-start gap-4">
        <BookOpen className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
        <div>
          <h3 className="font-semibold text-foreground mb-1">Need a tour?</h3>
          <p className="text-sm text-muted-foreground mb-3">Open the user guide for a guided tour of the app.</p>
          <Link href="/guide" className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-600 hover:text-teal-700 transition">
            Open the User Guide <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
