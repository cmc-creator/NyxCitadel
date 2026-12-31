import { prisma } from '@/lib/prisma';
import { subDays } from 'date-fns';

// ─────────────────────────────────────────────────────────────────────────────
// Survey readiness from real records only.
//
// Every number on the readiness view is a count of the facility's own
// records. A category with no records is reported as "No records yet" and
// is NOT scored - it never borrows points, baselines, or peer comparisons.
// The overall figure is the plain average of the categories that have
// records, and it is absent (null) until at least one category has data.
// ─────────────────────────────────────────────────────────────────────────────

export interface ReadinessCategory {
  id: string;
  label: string;
  hasRecords: boolean;
  /** Percent computed from this facility's records, or null when unscored. */
  pct: number | null;
  detail: string;
  href: string;
}

export interface RecordsReadiness {
  categories: ReadinessCategory[];
  /** Average of scored categories only; null when nothing can be scored. */
  overallPct: number | null;
  scoredCategories: number;
  computedAt: string;
}

export async function getRecordsReadiness(facilityId: string): Promise<RecordsReadiness> {
  const now = new Date();
  const yearAgo = subDays(now, 365);

  const [
    activePolicies,
    overduePolicies,
    drillsCompletedYear,
    drillsTotal,
    roundsCompleted,
    roundsTotal,
    openDeficiencies,
    totalDeficiencies,
    openCaps,
    overdueCaps,
    totalCaps,
    requiredTraining,
    currentTraining,
  ] = await Promise.all([
    prisma.policy.count({ where: { facilityId, status: 'ACTIVE' } }),
    prisma.policy.count({
      where: { facilityId, status: 'ACTIVE', nextReviewDate: { lt: now } },
    }),
    prisma.drill.count({
      where: { facilityId, status: 'COMPLETED', conductedDate: { gte: yearAgo } },
    }),
    prisma.drill.count({ where: { facilityId } }),
    prisma.eocRound.count({
      where: { facilityId, status: { in: ['COMPLETED', 'REVIEWED', 'APPROVED'] } },
    }),
    prisma.eocRound.count({ where: { facilityId } }),
    prisma.eocDeficiency.count({
      where: { facilityId, status: { in: ['OPEN', 'IN_PROGRESS'] } },
    }),
    prisma.eocDeficiency.count({ where: { facilityId } }),
    prisma.correctiveActionPlan.count({
      where: { facilityId, status: { notIn: ['COMPLETED', 'VERIFIED'] } },
    }),
    prisma.correctiveActionPlan.count({
      where: {
        facilityId,
        status: { notIn: ['COMPLETED', 'VERIFIED'] },
        targetDate: { lt: now },
      },
    }),
    prisma.correctiveActionPlan.count({ where: { facilityId } }),
    prisma.trainingRecord.count({
      where: { facilityId, isRequired: true, status: { not: 'EXEMPT' } },
    }),
    prisma.trainingRecord.count({
      where: {
        facilityId,
        isRequired: true,
        status: 'COMPLETED',
        OR: [{ expiryDate: null }, { expiryDate: { gte: now } }],
      },
    }),
  ]);

  const categories: ReadinessCategory[] = [
    {
      id: 'policies',
      label: 'Policies current',
      hasRecords: activePolicies > 0,
      pct: activePolicies > 0
        ? Math.round(((activePolicies - overduePolicies) / activePolicies) * 100)
        : null,
      detail: activePolicies > 0
        ? `${activePolicies - overduePolicies} of ${activePolicies} active policies are within their review date. ${overduePolicies} overdue.`
        : 'No active policies on record. Add policies before this category can be measured.',
      href: '/trackers/policies',
    },
    {
      id: 'drills',
      label: 'Drills done, last 12 months',
      hasRecords: drillsTotal > 0,
      pct: drillsTotal > 0
        ? Math.round((drillsCompletedYear / Math.max(drillsTotal, 1)) * 100)
        : null,
      detail: drillsTotal > 0
        ? `${drillsCompletedYear} drill${drillsCompletedYear === 1 ? '' : 's'} completed in the last 12 months, out of ${drillsTotal} recorded.`
        : 'No drills on record. Run and log a drill before this category can be measured.',
      href: '/emergency/drills',
    },
    {
      id: 'rounds',
      label: 'Rounds completed, deficiencies closed',
      hasRecords: roundsTotal > 0 || totalDeficiencies > 0,
      pct:
        totalDeficiencies > 0
          ? Math.round(((totalDeficiencies - openDeficiencies) / totalDeficiencies) * 100)
          : roundsTotal > 0
            ? Math.round((roundsCompleted / roundsTotal) * 100)
            : null,
      detail:
        totalDeficiencies > 0
          ? `${roundsCompleted} of ${roundsTotal} rounds completed. ${totalDeficiencies - openDeficiencies} of ${totalDeficiencies} deficiencies closed, ${openDeficiencies} still open.`
          : roundsTotal > 0
            ? `${roundsCompleted} of ${roundsTotal} rounds completed, with no deficiencies recorded.`
            : 'No EOC rounds on record. Run a round before this category can be measured.',
      href: '/eoc/rounds',
    },
    {
      id: 'caps',
      label: 'Corrective action plans on track',
      hasRecords: totalCaps > 0,
      pct: openCaps > 0
        ? Math.round(((openCaps - overdueCaps) / openCaps) * 100)
        : totalCaps > 0
          ? 100
          : null,
      detail:
        openCaps > 0
          ? `${openCaps} open corrective action plan${openCaps === 1 ? '' : 's'}, ${overdueCaps} past the target date.`
          : totalCaps > 0
            ? `All ${totalCaps} corrective action plan${totalCaps === 1 ? '' : 's'} on record are completed or verified. None open.`
            : 'No corrective action plans on record. This category is measured once a plan exists.',
      href: '/trackers/caps',
    },
    {
      id: 'training',
      label: 'Required training current',
      hasRecords: requiredTraining > 0,
      pct: requiredTraining > 0
        ? Math.round((currentTraining / requiredTraining) * 100)
        : null,
      detail: requiredTraining > 0
        ? `${currentTraining} of ${requiredTraining} required training records are completed and unexpired.`
        : 'No required training records on file. Add training records before this category can be measured.',
      href: '/education',
    },
  ];

  const scored = categories.filter((c) => c.pct !== null);
  const overallPct = scored.length > 0
    ? Math.round(scored.reduce((sum, c) => sum + (c.pct ?? 0), 0) / scored.length)
    : null;

  return {
    categories,
    overallPct,
    scoredCategories: scored.length,
    computedAt: now.toISOString(),
  };
}
