import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Building2, FileText } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Facility Map' };

function formatLabel(value: string) {
  return value.replace(/_/g, ' ');
}

export default async function HospitalFloorplanPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const facilityId = session.user.facilityId;

  const [facility, floorPlans, ligatureItems] = await Promise.all([
    prisma.facility.findUnique({
      where: { id: facilityId },
      select: { name: true, bedCount: true, facilityType: true },
    }),
    prisma.facilityFloorPlan.findMany({
      where: { facilityId, isActive: true },
      orderBy: [{ floor: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.ligatureRiskItem.findMany({
      where: { facilityId },
      orderBy: { identifiedDate: 'desc' },
      take: 100,
    }),
  ]);

  return (
    <div className="max-w-6xl mx-auto space-y-8 py-2">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-teal-600" />
            Hospital Unit & Ligature Risk Heatmap
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {facility?.name ?? 'Your facility'}
            {facility?.bedCount != null ? ` · ${facility.bedCount} Beds` : ''}
            {facility ? ` · ${formatLabel(facility.facilityType)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/eoc"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition"
          >
            ← Environment of Care
          </Link>
        </div>
      </div>

      {/* Floor Plans */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">Floor Plans</h2>
        {floorPlans.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <p className="text-sm text-muted-foreground">No floor plans have been uploaded for this facility.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {floorPlans.map((plan) => (
              <div key={plan.id} className="bg-card border border-border rounded-2xl p-5 space-y-2 shadow-sm">
                <h3 className="text-sm font-bold text-foreground">{plan.name}</h3>
                <p className="text-xs text-muted-foreground">Floor {plan.floor}</p>
                {plan.notes && <p className="text-xs text-muted-foreground leading-relaxed">{plan.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ligature Risk Locations */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">Ligature Risk Locations</h2>
        {ligatureItems.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <p className="text-sm text-muted-foreground">No ligature risk locations have been recorded for this facility.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ligatureItems.map((item) => (
              <div key={item.id} className="bg-card border border-border rounded-2xl p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground text-sm">{item.location}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-teal-500/10 text-teal-600 border border-teal-500/30">
                    {formatLabel(item.riskLevel)} Risk
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.itemNumber}
                  {item.unit ? ` · ${item.unit}` : ''}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.itemDescription}</p>
                <div className="space-y-1.5 text-xs border-t border-border/60 pt-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <span className="font-bold text-foreground">{formatLabel(item.status)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Identified:</span>
                    <span className="font-bold text-foreground">{formatDate(item.identifiedDate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Identified By:</span>
                    <span className="font-bold text-foreground">{item.identifiedBy}</span>
                  </div>
                  {item.targetDate && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Target Date:</span>
                      <span className="font-bold text-foreground">{formatDate(item.targetDate)}</span>
                    </div>
                  )}
                </div>
                {item.mitigationPlan && (
                  <p className="text-xs text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
                    {item.mitigationPlan}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <Link
          href="/eoc"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-md"
        >
          <FileText className="w-4 h-4" /> Open Environment of Care
        </Link>
      </div>
    </div>
  );
}
