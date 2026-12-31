import { prisma } from '@/lib/prisma';
import { countPendingInvites } from '@/lib/invites';

// ─────────────────────────────────────────────────────────────────────────────
// First-run setup status, computed from the facility's real records.
// A step counts as done only when the underlying record exists - never from
// a localStorage flag - so the wizard and the dashboard checklist always
// agree with what is actually in the app.
// ─────────────────────────────────────────────────────────────────────────────

export interface SetupStepStatus {
  id: 'facility-details' | 'invite-team' | 'first-policies' | 'first-drill-or-round';
  title: string;
  description: string;
  done: boolean;
  href: string;
  actionLabel: string;
  evidence: string;
}

export interface SetupStatus {
  steps: SetupStepStatus[];
  doneCount: number;
  totalSteps: number;
  complete: boolean;
  nextStep: SetupStepStatus | null;
}

export async function getSetupStatus(facilityId: string): Promise<SetupStatus> {
  const [facility, userCount, pendingInvites, policyCount, drillCount, roundCount] =
    await Promise.all([
      prisma.facility.findUnique({
        where: { id: facilityId },
        select: { name: true, address: true, city: true, phone: true, licenseNumber: true, bedCount: true },
      }),
      prisma.user.count({ where: { facilityId, isActive: true } }),
      countPendingInvites(facilityId),
      prisma.policy.count({ where: { facilityId } }),
      prisma.drill.count({ where: { facilityId } }),
      prisma.eocRound.count({ where: { facilityId } }),
    ]);

  const detailFields = facility
    ? [facility.address, facility.city, facility.phone, facility.licenseNumber, facility.bedCount]
    : [];
  const detailsPresent = detailFields.filter((v) => v !== null && v !== undefined && v !== '').length;

  const steps: SetupStepStatus[] = [
    {
      id: 'facility-details',
      title: 'Add your facility details',
      description: 'Name, address, phone, license number, and bed count, so reports and filings carry the right facility.',
      done: detailsPresent >= 3,
      href: '/settings/facility',
      actionLabel: 'Open facility settings',
      evidence: facility
        ? `${detailsPresent} of 5 detail fields are filled in`
        : 'Facility record not found',
    },
    {
      id: 'invite-team',
      title: 'Invite your team',
      description: 'Send invite links with roles, so compliance, risk, quality, and education each see the right work.',
      done: userCount > 1 || pendingInvites > 0,
      href: '/settings/users',
      actionLabel: 'Invite team members',
      evidence:
        userCount > 1
          ? `${userCount} active users on this facility`
          : pendingInvites > 0
            ? `${pendingInvites} invite${pendingInvites > 1 ? 's' : ''} pending`
            : 'Only one user so far, and no invites pending',
    },
    {
      id: 'first-policies',
      title: 'Add your first policies',
      description: 'Enter or upload the policies your surveyors will ask for first.',
      done: policyCount > 0,
      href: '/trackers/policies/new',
      actionLabel: 'Add a policy',
      evidence: policyCount > 0 ? `${policyCount} polic${policyCount > 1 ? 'ies' : 'y'} on file` : 'No policies on file yet',
    },
    {
      id: 'first-drill-or-round',
      title: 'Schedule your first drill or round',
      description: 'Put a fire drill on the calendar or run your first EOC or ligature round from a phone in the field.',
      done: drillCount > 0 || roundCount > 0,
      href: '/emergency/drills/new',
      actionLabel: 'Schedule a drill',
      evidence:
        drillCount > 0 || roundCount > 0
          ? `${drillCount} drill${drillCount === 1 ? '' : 's'} and ${roundCount} round${roundCount === 1 ? '' : 's'} recorded`
          : 'No drills or rounds recorded yet',
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  return {
    steps,
    doneCount,
    totalSteps: steps.length,
    complete: doneCount === steps.length,
    nextStep: steps.find((s) => !s.done) ?? null,
  };
}
