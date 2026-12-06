import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Plan enforcement, resolved from the plan persisted on the facility by
// the billing webhook (see api/billing/webhooks).
//
// Accounts: a facility with no parent is the root of a customer account
// and carries the subscription. Additional facilities in the same account
// point at their root with parentFacilityId, and every plan check for a
// child facility is judged by the root's plan, so one account is always
// governed by the single plan it bought.
//
// Shared rules, mirroring the original user cap:
// - No stored subscription id means trial state (including the demo
//   facility): Professional level, so trials are never blocked.
// - Starter with a live subscription: 5 users, 1 facility, core modules.
// - Professional: 20 users, 3 facilities, every module.
// - Enterprise, or a facility with a subscription but no recognized plan:
//   no caps and every module. A plan check must never guess a plan.

const PLAN_FIELDS = {
  subscriptionPlan: true,
  subscriptionStatus: true,
  stripeSubscriptionId: true,
  parentFacilityId: true,
} as const;

type FacilityPlanFields = {
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  stripeSubscriptionId: string | null;
  parentFacilityId: string | null;
};

// Follows parentFacilityId to the account root (one level by design; the
// hop cap only guards against a data loop). Returns null when the
// facility does not exist.
async function accountRootForFacility(facilityId: string): Promise<FacilityPlanFields | null> {
  let current = await prisma.facility.findUnique({
    where: { id: facilityId },
    select: PLAN_FIELDS,
  });
  let hops = 0;
  while (current?.parentFacilityId && hops < 5) {
    const parent = await prisma.facility.findUnique({
      where: { id: current.parentFacilityId },
      select: PLAN_FIELDS,
    });
    if (!parent) break;
    current = parent;
    hops += 1;
  }
  return current;
}

export type PlanTier = 'starter' | 'professional' | 'enterprise';

export function planTierForFacility(facility: FacilityPlanFields): PlanTier {
  if (!facility.stripeSubscriptionId) return 'professional';
  if (facility.subscriptionPlan === 'starter' && facility.subscriptionStatus !== 'canceled') return 'starter';
  if (facility.subscriptionPlan === 'professional') return 'professional';
  return 'enterprise';
}

// ─── User caps ───────────────────────────────────────────────────────────────

export function userCapForFacility(facility: {
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  stripeSubscriptionId: string | null;
}): number | null {
  if (!facility.stripeSubscriptionId) return 20;
  if (facility.subscriptionPlan === 'starter' && facility.subscriptionStatus !== 'canceled') return 5;
  if (facility.subscriptionPlan === 'professional') return 20;
  return null;
}

// Returns the cap when the facility is already at or over it, otherwise
// null. The block fires only at creation or reactivation time, so a
// facility that is over its cap keeps every existing account and sign-in;
// it just cannot add more until it drops below the cap or upgrades. The
// plan is read from the account root, the count from this facility.
export async function userCapReached(facilityId: string): Promise<number | null> {
  const root = await accountRootForFacility(facilityId);
  if (!root) return null;
  const cap = userCapForFacility(root);
  if (cap === null) return null;
  const count = await prisma.user.count({ where: { facilityId, isActive: true } });
  return count >= cap ? cap : null;
}

// ─── Facility caps ───────────────────────────────────────────────────────────

// Facility caps count the whole account: the root plus its active child
// facilities. Starter includes 1 facility, Professional up to 3, trial
// state is Professional level (3). Enterprise and unrecognized plans are
// uncapped, same as user caps.
export function facilityCapForFacility(facility: FacilityPlanFields): number | null {
  if (!facility.stripeSubscriptionId) return 3;
  if (facility.subscriptionPlan === 'starter' && facility.subscriptionStatus !== 'canceled') return 1;
  if (facility.subscriptionPlan === 'professional') return 3;
  return null;
}

// Returns the account's facility cap when it is already reached,
// otherwise null. Like the user cap, the block fires only at creation
// time: an account that ends up over its cap (for example after a
// downgrade) keeps every existing facility; it just cannot add more
// until it drops below the cap or upgrades.
export async function facilityCapReached(rootFacilityId: string): Promise<number | null> {
  const root = await prisma.facility.findUnique({
    where: { id: rootFacilityId },
    select: PLAN_FIELDS,
  });
  if (!root || root.parentFacilityId) return null;
  const cap = facilityCapForFacility(root);
  if (cap === null) return null;
  const count = await prisma.facility.count({
    where: {
      isActive: true,
      OR: [{ id: rootFacilityId }, { parentFacilityId: rootFacilityId }],
    },
  });
  return count >= cap ? cap : null;
}

// ─── Module gating ───────────────────────────────────────────────────────────

// Modules that are not part of Starter. They ship with Professional and
// Enterprise, per the plan comparison on the billing page: QAPI and
// performance improvement, the emergency preparedness suite, survey
// management and plans of correction, the Sentry AI assistant, and the
// executive and board dashboards. Everything else (calendar, policies,
// training, incidents and CAPs, basic reporting) is core and never gated.
export type PlanModule = 'qapi' | 'emergency' | 'surveys' | 'sentry' | 'board';

export const PLAN_MODULE_LABELS: Record<PlanModule, string> = {
  qapi: 'QAPI and performance improvement',
  emergency: 'the emergency preparedness suite',
  surveys: 'survey management and plans of correction',
  sentry: 'the Sentry AI assistant',
  board: 'executive and board dashboards',
};

const TIER_RANK: Record<PlanTier, number> = { starter: 0, professional: 1, enterprise: 2 };

// Every gated module starts at Professional today. The table keeps the
// minimum tier per module in one place if that ever splits.
const MODULE_MIN_TIER: Record<PlanModule, PlanTier> = {
  qapi: 'professional',
  emergency: 'professional',
  surveys: 'professional',
  sentry: 'professional',
  board: 'professional',
};

export async function moduleBlocked(facilityId: string | undefined | null, module: PlanModule): Promise<boolean> {
  if (!facilityId) return false;
  const root = await accountRootForFacility(facilityId);
  if (!root) return false;
  return TIER_RANK[planTierForFacility(root)] < TIER_RANK[MODULE_MIN_TIER[module]];
}

// Route guard for gated modules, mirroring the user-cap block in
// api/users: returns a 403 response when the facility's account plan
// does not include the module, otherwise null.
export async function moduleGate(
  facilityId: string | undefined | null,
  module: PlanModule,
): Promise<NextResponse | null> {
  if (!(await moduleBlocked(facilityId, module))) return null;
  return NextResponse.json(
    { error: `Plan limit: ${PLAN_MODULE_LABELS[module]} is included with Professional and Enterprise plans.` },
    { status: 403 },
  );
}
