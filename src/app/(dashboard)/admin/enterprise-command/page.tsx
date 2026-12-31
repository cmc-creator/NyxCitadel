import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { Building2, Globe, Layers } from 'lucide-react';
import { isSandboxFacility } from '@/lib/sandbox';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Enterprise Command' };

const OPEN_CAP_STATUSES = ['OPEN', 'IN_PROGRESS', 'OVERDUE', 'EXTENDED'] as const;

function formatLabel(value: string) {
  return value.replace(/_/g, ' ');
}

export default async function EnterpriseCommandPage() {
  const session = await auth();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  const isSuperAdmin = session.user.role === 'SUPER_ADMIN';

  const facilities = await prisma.facility.findMany({
    where: isSuperAdmin ? undefined : { id: session.user.facilityId },
    select: {
      id: true,
      name: true,
      city: true,
      state: true,
      facilityType: true,
      bedCount: true,
      isActive: true,
      subscriptionPlan: true,
      _count: {
        select: {
          users: true,
          incidentReports: true,
          trainingRecords: true,
          surveys: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const openCapCounts = facilities.length
    ? await prisma.correctiveActionPlan.groupBy({
        by: ['facilityId'],
        where: {
          facilityId: { in: facilities.map((f) => f.id) },
          status: { in: [...OPEN_CAP_STATUSES] },
        },
        _count: { _all: true },
      })
    : [];

  // Sandbox facilities hold sample data only. They are listed and labeled,
  // but never counted in the enterprise totals.
  const realFacilities = facilities.filter((f) => !isSandboxFacility(f));
  const realFacilityIds = new Set(realFacilities.map((f) => f.id));
  const openCapsByFacility = new Map(openCapCounts.map((row) => [row.facilityId, row._count._all]));
  const totalOpenCaps = openCapCounts
    .filter((row) => realFacilityIds.has(row.facilityId))
    .reduce((sum, row) => sum + row._count._all, 0);
  const totalUsers = realFacilities.reduce((sum, f) => sum + f._count.users, 0);
  const bedCounts = realFacilities.map((f) => f.bedCount).filter((n): n is number => n != null);
  const totalBeds = bedCounts.reduce((sum, n) => sum + n, 0);

  return (
    <div className="max-w-7xl mx-auto space-y-8 py-2">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Enterprise Governance Mode
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2">
            <Globe className="w-7 h-7 text-teal-400" /> Multi-Facility System Command Center
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Facility records and counts from the live database.
            {isSuperAdmin ? ' Showing all facilities.' : ' Showing your facility.'}
          </p>
        </div>
      </div>

      {/* Enterprise Key KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-card border border-teal-500/30 rounded-2xl p-5 space-y-1 shadow-sm">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-teal-400" /> Facilities
          </p>
          <p className="text-3xl font-black text-foreground">{realFacilities.length}</p>
          <p className="text-[10px] text-teal-400 font-medium">
            {bedCounts.length ? `${totalBeds} Licensed Beds Recorded` : 'Bed counts not recorded'}
          </p>
          <p className="text-[10px] text-muted-foreground">Sample sandboxes are not counted</p>
        </div>

        <div className="bg-card border border-teal-500/30 rounded-2xl p-5 space-y-1 shadow-sm">
          <p className="text-xs text-muted-foreground">Open CAPs</p>
          <p className="text-3xl font-black text-amber-400">{totalOpenCaps}</p>
          <p className="text-[10px] text-muted-foreground">Across the facilities shown</p>
        </div>

        <div className="bg-card border border-teal-500/30 rounded-2xl p-5 space-y-1 shadow-sm">
          <p className="text-xs text-muted-foreground">Users</p>
          <p className="text-3xl font-black text-foreground">{totalUsers}</p>
          <p className="text-[10px] text-muted-foreground">Across the facilities shown</p>
        </div>

        <div className="bg-card border border-teal-500/30 rounded-2xl p-5 space-y-1 shadow-sm">
          <p className="text-xs text-muted-foreground">Active Facilities</p>
          <p className="text-3xl font-black text-foreground">
            {realFacilities.filter((f) => f.isActive).length}
          </p>
          <p className="text-[10px] text-muted-foreground">Of {realFacilities.length} real facilities shown</p>
        </div>
      </div>

      {/* Facility Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <Layers className="w-5 h-5 text-teal-400" /> Facilities
        </h2>

        {facilities.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center shadow-sm">
            <p className="text-sm text-muted-foreground">No facilities found.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {facilities.map((fac) => (
              <div
                key={fac.id}
                className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-md"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-teal-500/10 text-teal-300 border border-teal-500/30">
                      {fac.bedCount != null ? `${fac.bedCount} Beds` : 'Beds Not Recorded'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-muted text-muted-foreground">
                      {fac.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-foreground">{fac.name}</h3>
                  {isSandboxFacility(fac) && (
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Sample sandbox - not counted in totals
                    </span>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {fac.city ? `${fac.city}, ${fac.state}` : 'Location not recorded'}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatLabel(fac.facilityType)}</p>
                </div>

                <div className="space-y-2 border-t border-border/60 pt-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Open CAPs:</span>
                    <span className="font-bold text-amber-400">{openCapsByFacility.get(fac.id) ?? 0}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Users:</span>
                    <span className="font-bold text-foreground">{fac._count.users}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Incident Reports:</span>
                    <span className="font-bold text-foreground">{fac._count.incidentReports}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Training Records:</span>
                    <span className="font-bold text-foreground">{fac._count.trainingRecords}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground">Surveys:</span>
                    <span className="font-bold text-foreground">{fac._count.surveys}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
