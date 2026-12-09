import { cookies } from "next/headers";
import crypto from "crypto";
import { db } from "@/db";
import { agencies, tenants } from "@/db/schema";
import { ensureBootstrapped } from "@/db/bootstrap";
import { and, eq, sql } from "drizzle-orm";
import { SUBSCRIPTION_PLANS, type PlanKey } from "./types";

export const SESSION_COOKIE_NAME = "anr_agency_session";
export const LOGGED_OUT_COOKIE_NAME = "anr_logged_out";

function getSecret(): string {
  const base =
    process.env.SESSION_SECRET ||
    process.env.DATABASE_URL ||
    "ambua-nest-realty-default-secret";
  return crypto.createHash("sha256").update(base).digest("hex");
}

export function signSessionToken(agencyId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ agencyId, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );
    return typeof parsed?.agencyId === "string" ? parsed.agencyId : null;
  } catch {
    return null;
  }
}

export type AgencyRow = typeof agencies.$inferSelect;

export interface EffectiveBilling {
  effectiveStatus: "trial" | "active" | "grace" | "expired";
  daysRemaining: number;
  isWriteLocked: boolean;
  maxUnits: number;
  planLabel: string;
}

export function computeEffectiveBilling(agency: AgencyRow): EffectiveBilling {
  const planKey = (
    agency.plan in SUBSCRIPTION_PLANS ? agency.plan : "starter"
  ) as PlanKey;
  const planMeta = SUBSCRIPTION_PLANS[planKey];

  if (agency.isPrimary) {
    return {
      effectiveStatus: "active",
      daysRemaining: 365,
      isWriteLocked: false,
      maxUnits: 999999,
      planLabel: "Platform Owner • Pro",
    };
  }

  const now = Date.now();
  const graceWindowMs = 3 * 24 * 60 * 60 * 1000;

  if (agency.status === "expired") {
    return {
      effectiveStatus: "expired",
      daysRemaining: 0,
      isWriteLocked: true,
      maxUnits: planMeta.maxUnits,
      planLabel: planMeta.name,
    };
  }

  const endTs =
    agency.status === "active" && agency.currentPeriodEnd
      ? new Date(agency.currentPeriodEnd).getTime()
      : new Date(agency.trialEndsAt).getTime();

  const diffMs = endTs - now;
  const daysRemaining = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));

  if (diffMs > 0) {
    return {
      effectiveStatus: agency.status === "active" ? "active" : "trial",
      daysRemaining,
      isWriteLocked: false,
      maxUnits: planMeta.maxUnits,
      planLabel: planMeta.name,
    };
  }

  if (diffMs + graceWindowMs > 0) {
    return {
      effectiveStatus: "grace",
      daysRemaining: 0,
      isWriteLocked: false,
      maxUnits: planMeta.maxUnits,
      planLabel: planMeta.name,
    };
  }

  return {
    effectiveStatus: "expired",
    daysRemaining: 0,
    isWriteLocked: true,
    maxUnits: planMeta.maxUnits,
    planLabel: planMeta.name,
  };
}

export async function resolveAuthenticatedAgency(): Promise<{
  agency: AgencyRow | null;
  loggedOut: boolean;
}> {
  await ensureBootstrapped();
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const loggedOut = cookieStore.get(LOGGED_OUT_COOKIE_NAME)?.value === "1";

  if (sessionCookie) {
    const agencyId = verifySessionToken(sessionCookie);
    if (agencyId) {
      const rows = await db
        .select()
        .from(agencies)
        .where(eq(agencies.id, agencyId))
        .limit(1);
      if (rows[0]) {
        return { agency: rows[0], loggedOut: false };
      }
    }
  }

  if (loggedOut) {
    return { agency: null, loggedOut: true };
  }

  // Password-free direct access for primary Ambua Nest Realty workspace
  const primary = await db
    .select()
    .from(agencies)
    .where(eq(agencies.isPrimary, true))
    .limit(1);

  return { agency: primary[0] ?? null, loggedOut: false };
}

export async function checkUnitCapacity(
  agency: AgencyRow
): Promise<{ allowed: boolean; activeUnits: number; maxUnits: number }> {
  const billing = computeEffectiveBilling(agency);
  const res = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tenants)
    .where(and(eq(tenants.agencyId, agency.id), eq(tenants.status, "active")));
  const activeUnits = res[0]?.count ?? 0;
  return {
    allowed: activeUnits < billing.maxUnits,
    activeUnits,
    maxUnits: billing.maxUnits,
  };
}

export function serializeAgencyPublic(agency: AgencyRow) {
  const billing = computeEffectiveBilling(agency);
  return {
    id: agency.id,
    slug: agency.slug,
    name: agency.name,
    tagline: agency.tagline,
    location: agency.location,
    managerName: agency.managerName,
    phone: agency.phone,
    email: agency.email,
    plan: agency.plan,
    status: agency.status,
    trialEndsAt: agency.trialEndsAt.toISOString(),
    currentPeriodEnd: agency.currentPeriodEnd
      ? agency.currentPeriodEnd.toISOString()
      : null,
    monthlyFee: agency.monthlyFee,
    isPrimary: agency.isPrimary,
    logoData: agency.logoData,
    stampData: agency.stampData,
    paybillBusinessNo: agency.paybillBusinessNo,
    paybillAccountNo: agency.paybillAccountNo,
    paybillAccountName: agency.paybillAccountName,
    commissionPct: agency.commissionPct,
    payoutBank: agency.payoutBank,
    payoutPaybill: agency.payoutPaybill,
    payoutAccount: agency.payoutAccount,
    payoutAccountName: agency.payoutAccountName,
    smsWebhookKey: agency.smsWebhookKey,
    whatsappGatewayUrl: agency.whatsappGatewayUrl,
    whatsappGatewayKey: agency.whatsappGatewayKey,
    adminPin: agency.adminPin,
    landlordPin: agency.landlordPin,
    createdAt: agency.createdAt.toISOString(),
    billing,
  };
}
