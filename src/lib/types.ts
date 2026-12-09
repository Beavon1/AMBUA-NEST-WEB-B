export const UNIT_TYPES = [
  "Single Room",
  "One Bedroom",
  "Bed Sitter",
  "Shop",
] as const;

export type UnitType = (typeof UNIT_TYPES)[number];

export const WATER_TYPES = ["Prepaid", "Postpaid"] as const;
export const POWER_TYPES = ["Prepaid", "Postpaid"] as const;

export const TILL_NUMBER = "9597373";
export const TILL_NAME = "Beavon Atambo";
export const PLATFORM_TRIAL_DAYS = 30;

export const SUBSCRIPTION_PLANS = {
  starter: {
    id: "starter",
    name: "Starter",
    maxUnits: 30,
    monthlyFee: 1500,
    label: "Starter (Up to 30 units)",
  },
  growth: {
    id: "growth",
    name: "Growth",
    maxUnits: 100,
    monthlyFee: 3500,
    label: "Growth (Up to 100 units)",
  },
  pro: {
    id: "pro",
    name: "Pro",
    maxUnits: 999999,
    monthlyFee: 7500,
    label: "Pro (Unlimited units)",
  },
} as const;

export type PlanKey = keyof typeof SUBSCRIPTION_PLANS;

export interface AgencyRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  location: string;
  managerName: string;
  phone: string;
  email: string;
  plan: string;
  status: string;
  trialEndsAt: string;
  currentPeriodEnd: string | null;
  monthlyFee: number;
  isPrimary: boolean;
  logoData: string;
  stampData: string;
  paybillBusinessNo: string;
  paybillAccountNo: string;
  paybillAccountName: string;
  commissionPct: number;
  payoutBank: string;
  payoutPaybill: string;
  payoutAccount: string;
  payoutAccountName: string;
  smsWebhookKey: string;
  whatsappGatewayUrl: string;
  whatsappGatewayKey: string;
  adminPin: string;
  landlordPin: string;
  createdAt: string;
}

export interface PlotRecord {
  id: string;
  agencyId: string;
  slug: string;
  name: string;
  location: string;
  totalUnits: number;
  landlordName: string;
  landlordIdNo: string;
  landlordPhone: string;
  caretakerName: string;
  caretakerPhone: string;
  caretakerPin: string;
  caretakerRoomAvailable: boolean;
  caretakerRoomNotes: string;
  paybillBusinessNo: string;
  paybillAccountNo: string;
  paybillAccountName: string;
  commissionPct: number;
  payoutBank: string;
  payoutPaybill: string;
  payoutAccount: string;
  payoutAccountName: string;
  createdAt: string;
}

export interface VacantUnitRecord {
  id: string;
  agencyId: string;
  plotId: string;
  plotName: string;
  unitNumber: string;
  unitType: string;
  monthlyRent: number;
  waterType: string;
  powerType: string;
  caretakerRoomAvailable: boolean;
  status: string;
  notes: string;
  createdAt: string;
}

export interface TenantRecord {
  id: string;
  agencyId: string;
  plotId: string;
  plotName: string;
  unitNumber: string;
  unitType: string;
  fullName: string;
  nationalId: string;
  phone: string;
  rentAmount: number;
  depositAmount: number;
  rentDueDay: number;
  moveInDate: string;
  status: string;
  waterType: string;
  waterMeterNo: string;
  waterBill: number;
  powerType: string;
  powerMeterNo: string;
  electricityBill: number;
  penaltyAmount: number;
  penaltyNotes: string;
  caretakerRoomAvailable: boolean;
  caretakerRoomNotes: string;
  vacateStatus: string;
  vacateDate: string;
  vacateCutoff: string;
  vacateChannel: string;
  vacateLoggedBy: string;
  vacateLoggedAt: string | null;
  vacateNotes: string;
  landlordNoticeReceived: boolean;
  landlordNoticeReceivedAt: string | null;
  landlordNoticeReceivedBy: string;
  onboardedBy: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  agencyId: string;
  tenantId: string | null;
  plotId: string | null;
  plotName: string;
  houseNo: string;
  tenantName: string;
  phone: string;
  amount: number;
  forMonth: string;
  channel: string;
  txnCode: string;
  receiptCode: string;
  paidAt: string;
  rawSms: string;
  notes: string;
  status: string;
  submittedByRole: string;
  approvedAt: string | null;
  reviewNote: string;
  landlordSmsVerified: boolean;
  landlordSmsVerifiedAt: string | null;
  createdAt: string;
}

export interface AgreementRecord {
  id: string;
  agencyId: string;
  refCode: string;
  plotId: string;
  tenantId: string | null;
  plotName: string;
  unitNumber: string;
  unitType: string;
  location: string;
  agreementDate: string;
  startDate: string;
  monthlyRent: number;
  depositAmount: number;
  waterType: string;
  powerType: string;
  paybillDetails: string;
  landlordName: string;
  landlordIdNo: string;
  landlordPhone: string;
  tenantName: string;
  tenantNationalId: string;
  tenantPhone: string;
  agentName: string;
  caretakerName: string;
  signingMode: string;
  status: string;
  tenantAgreed: boolean;
  tenantSignatureData: string;
  tenantSignedAt: string | null;
  caretakerPresent: boolean;
  caretakerApproved: boolean;
  caretakerApprovedAt: string | null;
  agentApproved: boolean;
  agentApprovedAt: string | null;
  landlordApproved: boolean;
  landlordApprovedAt: string | null;
  offlineScanData: string;
  offlineScanName: string;
  createdAt: string;
}

export interface AgreementPhotoRecord {
  id: string;
  agencyId: string;
  agreementId: string | null;
  tenantId: string | null;
  plotId: string | null;
  unitLabel: string;
  stage: string;
  imageData: string;
  caption: string;
  uploaderRole: string;
  originalFileDate: string;
  sha256Hash: string;
  lockedByTenant: boolean;
  tenantApprovedAt: string | null;
  tenantApprovedBy: string;
  tenantApprovedId: string;
  uploadedAt: string;
}

export interface NotificationRecord {
  id: string;
  agencyId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}
