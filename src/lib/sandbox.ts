import { prisma } from '@/lib/prisma';

// ─────────────────────────────────────────────────────────────────────────────
// Prospect sandbox facilities
//
// A sandbox is a real Facility row that exists only to hold sample content for
// prospects. It is marked three ways so it can never be mistaken for a real
// facility or leak into real reporting:
//   1. subscriptionPlan === 'sandbox' (the marker every check uses)
//   2. The facility name itself starts with "Sample"
//   3. Every seeded record title starts with "Sample - "
// Sandbox content is created ONLY through the admin-gated
// /api/admin/sandbox route. There is no public or unauthenticated path.
// ─────────────────────────────────────────────────────────────────────────────

export const SANDBOX_PLAN = 'sandbox';
export const SANDBOX_NAME = 'Sample Facility (Sandbox)';

export function isSandboxFacility(facility: {
  subscriptionPlan?: string | null;
}): boolean {
  return facility.subscriptionPlan === SANDBOX_PLAN;
}

/** The account root a user belongs to (their facility, or its parent). */
export async function accountRootIdFor(userFacilityId: string): Promise<string> {
  const facility = await prisma.facility.findUnique({
    where: { id: userFacilityId },
    select: { id: true, parentFacilityId: true },
  });
  return facility?.parentFacilityId ?? facility?.id ?? userFacilityId;
}

export async function listSandboxesForAccount(rootId: string, ownFacilityId: string) {
  return prisma.facility.findMany({
    where: {
      subscriptionPlan: SANDBOX_PLAN,
      OR: [{ parentFacilityId: rootId }, { parentFacilityId: ownFacilityId }, { id: ownFacilityId, subscriptionPlan: SANDBOX_PLAN }],
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, createdAt: true, city: true, state: true },
  });
}

export async function sandboxCounts(facilityId: string) {
  const [policies, calendarEvents, drills, eocRounds, deficiencies, caps, trainingRecords, users] =
    await Promise.all([
      prisma.policy.count({ where: { facilityId } }),
      prisma.calendarEvent.count({ where: { facilityId } }),
      prisma.drill.count({ where: { facilityId } }),
      prisma.eocRound.count({ where: { facilityId } }),
      prisma.eocDeficiency.count({ where: { facilityId } }),
      prisma.correctiveActionPlan.count({ where: { facilityId } }),
      prisma.trainingRecord.count({ where: { facilityId } }),
      prisma.user.count({ where: { facilityId } }),
    ]);
  return { policies, calendarEvents, drills, eocRounds, deficiencies, caps, trainingRecords, users };
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Seed a small, clearly labeled sample dataset into a sandbox facility.
 * Every title carries the "Sample - " prefix. Nothing here touches any
 * other facility.
 */
export async function seedSandboxContent(facilityId: string) {
  const now = Date.now();

  await prisma.policy.createMany({
    data: [
      {
        facilityId,
        policyNumber: 'SAMPLE-POL-001',
        title: 'Sample - Ligature Risk Assessment and Mitigation',
        category: 'ENVIRONMENT_OF_CARE',
        department: 'Plant Operations',
        effectiveDate: new Date(now - 90 * DAY),
        nextReviewDate: new Date(now + 275 * DAY),
        lastReviewedDate: new Date(now - 90 * DAY),
        status: 'ACTIVE',
        owner: 'Sample Owner',
        summary: 'Sample policy created in the sandbox so prospects can see how policies are tracked. Not a real facility policy.',
      },
      {
        facilityId,
        policyNumber: 'SAMPLE-POL-002',
        title: 'Sample - Patient Grievance Process',
        category: 'PATIENT_RIGHTS',
        department: 'Quality / QAPI',
        effectiveDate: new Date(now - 200 * DAY),
        nextReviewDate: new Date(now - 10 * DAY),
        lastReviewedDate: new Date(now - 200 * DAY),
        status: 'ACTIVE',
        owner: 'Sample Owner',
        summary: 'Sample policy with a review date in the past, so the sandbox shows what an overdue review looks like.',
      },
      {
        facilityId,
        policyNumber: 'SAMPLE-POL-003',
        title: 'Sample - Emergency Operations Plan Overview',
        category: 'EMERGENCY_MANAGEMENT',
        department: 'Emergency Management',
        effectiveDate: new Date(now - 30 * DAY),
        nextReviewDate: new Date(now + 335 * DAY),
        status: 'UNDER_REVIEW',
        owner: 'Sample Owner',
        summary: 'Sample policy in review status, for demonstration only.',
      },
    ],
  });

  await prisma.calendarEvent.createMany({
    data: [
      {
        facilityId,
        title: 'Sample - Fire Evacuation Drill',
        category: 'FUNCTIONAL_DRILL',
        dueDate: new Date(now + 14 * DAY),
        status: 'UPCOMING',
        priority: 'HIGH',
        notes: 'Sample calendar event in the sandbox.',
      },
      {
        facilityId,
        title: 'Sample - EOC Committee Meeting',
        category: 'EM_COMMITTEE_MEETING',
        dueDate: new Date(now + 30 * DAY),
        status: 'UPCOMING',
        priority: 'MEDIUM',
        notes: 'Sample calendar event in the sandbox.',
      },
    ],
  });

  await prisma.drill.create({
    data: {
      facilityId,
      drillName: 'Sample - Fire Evacuation Drill, Unit 1',
      drillType: 'FIRE_EVACUATION',
      scheduledDate: new Date(now - 21 * DAY),
      conductedDate: new Date(now - 21 * DAY),
      location: 'Sample Unit 1',
      scenario: 'Sample scenario for demonstration only.',
      participantCount: 18,
      observer: 'Sample Observer',
      status: 'COMPLETED',
      strengths: 'Sample after-action notes: staff mustered quickly.',
      improvements: 'Sample after-action notes: one exit route briefing ran long.',
    },
  });

  const round = await prisma.eocRound.create({
    data: {
      facilityId,
      roundNumber: `EOC-ROUND-${new Date().getFullYear()}-SAMPLE`,
      roundType: 'LIGATURE_RISK',
      conductedDate: new Date(now - 7 * DAY),
      conductedBy: 'Sample Inspector',
      participantIds: [],
      areasInspected: ['Sample Unit 1', 'Sample Room 104'],
      totalItems: 10,
      openItems: 1,
      status: 'COMPLETED',
      summary: 'Sample round created in the sandbox for demonstration only.',
    },
  });

  await prisma.eocDeficiency.create({
    data: {
      facilityId,
      defNumber: `DEF-${new Date().getFullYear()}-SAMPLE`,
      roundId: round.id,
      location: 'Sample Room 104',
      unit: 'Sample Unit 1',
      description: 'Sample deficiency: gap noted around a sprinkler bezel ring. Demonstration record only.',
      category: 'LIGATURE_RISK',
      severity: 'MEDIUM',
      status: 'OPEN',
      assignedTo: 'Sample Owner',
      dueDate: new Date(now + 23 * DAY),
      notes: 'Sample deficiency created in the sandbox.',
    },
  });

  await prisma.correctiveActionPlan.create({
    data: {
      facilityId,
      capNumber: `CAP-SAMPLE-${new Date().getFullYear()}-001`,
      title: 'Sample - Corrective Action Plan for Sprinkler Bezel Gap',
      source: 'INTERNAL_AUDIT',
      description: 'Sample corrective action plan linked to the sample deficiency, for demonstration only.',
      correctionPlan: 'Sample plan: reseat the bezel ring and re-inspect the room.',
      targetDate: new Date(now + 23 * DAY),
      status: 'OPEN',
      priority: 'HIGH',
    },
  });

  await prisma.trainingRecord.createMany({
    data: [
      {
        facilityId,
        staffName: 'Sample Staff Member',
        department: 'Nursing',
        trainingName: 'Sample - Annual Fire Safety Training',
        category: 'FIRE_SAFETY',
        completedDate: new Date(now - 60 * DAY),
        expiryDate: new Date(now + 305 * DAY),
        isRequired: true,
        status: 'COMPLETED',
      },
      {
        facilityId,
        staffName: 'Sample Staff Member',
        department: 'Nursing',
        trainingName: 'Sample - Suicide Risk Screening Refresher',
        category: 'SUICIDE_RISK',
        completedDate: null,
        expiryDate: new Date(now - 5 * DAY),
        isRequired: true,
        status: 'OVERDUE',
      },
    ],
  });
}

/**
 * Delete a sandbox facility and the content scoped to it, in
 * foreign-key-safe order. Only ever called with a facility that passed
 * isSandboxFacility, from the admin-gated route.
 */
export async function deleteSandboxFacility(facilityId: string) {
  // User-keyed rows for any sandbox users first.
  const sandboxUserIds = (
    await prisma.user.findMany({ where: { facilityId }, select: { id: true } })
  ).map((u) => u.id);

  if (sandboxUserIds.length > 0) {
    await prisma.account.deleteMany({ where: { userId: { in: sandboxUserIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: sandboxUserIds } } });
    await prisma.deviceToken.deleteMany({ where: { userId: { in: sandboxUserIds } } });
    await prisma.notification.deleteMany({ where: { userId: { in: sandboxUserIds } } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: sandboxUserIds } } });
  }

  // Child rows that hang off sandbox parents.
  await prisma.drillAction.deleteMany({ where: { facilityId } });
  await prisma.drillKillTask.deleteMany({ where: { drill: { facilityId } } });
  await prisma.drillMusterEntry.deleteMany({ where: { facilityId } }).catch(() => undefined);
  await prisma.hvaHazard.deleteMany({ where: { assessment: { facilityId } } });
  await prisma.pocFinding.deleteMany({ where: { poc: { facilityId } } });
  await prisma.policyAcknowledgment.deleteMany({ where: { facilityId } });
  await prisma.policyStandardMapping.deleteMany({ where: { facilityId } });
  await prisma.capAuditEntry.deleteMany({ where: { facilityId } });
  await prisma.surveyFinding.deleteMany({ where: { facilityId } }).catch(() => undefined);

  // Facility-scoped rows.
  await prisma.attachment.deleteMany({ where: { facilityId } });
  await prisma.notification.deleteMany({ where: { facilityId } });
  await prisma.calendarEvent.deleteMany({ where: { facilityId } });
  await prisma.complianceItem.deleteMany({ where: { facilityId } });
  await prisma.trackerItem.deleteMany({ where: { facilityId } });
  await prisma.trainingRecord.deleteMany({ where: { facilityId } });
  await prisma.eocDeficiency.deleteMany({ where: { facilityId } });
  await prisma.eocRound.deleteMany({ where: { facilityId } });
  await prisma.ligatureRiskItem.deleteMany({ where: { facilityId } });
  await prisma.equipmentPm.deleteMany({ where: { facilityId } });
  await prisma.facilityFloorPlan.deleteMany({ where: { facilityId } });
  await prisma.drill.deleteMany({ where: { facilityId } });
  await prisma.incident.deleteMany({ where: { facilityId } });
  await prisma.incidentReport.deleteMany({ where: { facilityId } });
  await prisma.survey.deleteMany({ where: { facilityId } });
  await prisma.mockSurvey.deleteMany({ where: { facilityId } }).catch(() => undefined);
  await prisma.correctiveActionPlan.deleteMany({ where: { facilityId } });
  await prisma.planOfCorrection.deleteMany({ where: { facilityId } });
  await prisma.policy.deleteMany({ where: { facilityId } });
  await prisma.document.deleteMany({ where: { facilityId } });
  await prisma.hvaAssessment.deleteMany({ where: { facilityId } });
  await prisma.emergencyPlan.deleteMany({ where: { facilityId } });
  await prisma.riskAssessment.deleteMany({ where: { facilityId } }).catch(() => undefined);
  await prisma.qapiMetric.deleteMany({ where: { facilityId } });
  await prisma.qapiProject.deleteMany({ where: { facilityId } });
  await prisma.grievanceRecord.deleteMany({ where: { facilityId } });
  await prisma.rootCauseAnalysis.deleteMany({ where: { facilityId } });
  await prisma.qocComplaint.deleteMany({ where: { facilityId } });
  await prisma.boardReport.deleteMany({ where: { facilityId } });

  await prisma.user.deleteMany({ where: { facilityId } });
  await prisma.facility.delete({ where: { id: facilityId } });
}
