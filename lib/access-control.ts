// CapitalBridge Bank - Feature gating
// Traditional banking (moving money, cards, credit) is unlocked only once the
// user has passed KYC and set a transaction PIN.

import { hasPin } from "@/lib/pin"

export type KycStatus = "unverified" | "pending" | "approved" | "rejected" | "skipped"

export interface BankingBlocker {
  code: "kyc" | "pin" | "frozen"
  title: string
  description: string
  actionLabel: string
  href: string
}

export interface BankingReadiness {
  kycStatus: KycStatus
  kycApproved: boolean
  pinSet: boolean
  frozen: boolean
  canBank: boolean
  blockers: BankingBlocker[]
}

export const KYC_LABELS: Record<KycStatus, string> = {
  unverified: "Not started",
  pending: "Under review",
  approved: "Verified",
  rejected: "Rejected",
  skipped: "Skipped",
}

export function getKycStatus(userData: Record<string, unknown> | null | undefined): KycStatus {
  const raw = userData?.kycStatus
  if (typeof raw !== "string") return "unverified"
  const value = raw.toLowerCase()
  if (value === "pending" || value === "approved" || value === "rejected" || value === "skipped") {
    return value
  }
  if (value === "verified" || value === "complete" || value === "completed") return "approved"
  return "unverified"
}

export function getBankingReadiness(
  userData: Record<string, unknown> | null | undefined,
): BankingReadiness {
  const kycStatus = getKycStatus(userData)
  const kycApproved = kycStatus === "approved"
  const pinSet = hasPin(userData)
    const frozen = userData?.isFrozen === true || userData?.isBlocked === true

    const blockers: BankingBlocker[] = []
    if (frozen) {
      blockers.push({
        code: "frozen",
        title: "Account frozen",
        description:
          "Your account has been frozen by our operations team. All transfers and banking actions are suspended until it is unfrozen.",
        actionLabel: "Contact support",
        href: "/dashboard/support",
      })
    }
    if (!pinSet) {
    blockers.push({
      code: "pin",
      title: "Set your transaction PIN",
      description:
        "Your 4-digit PIN authorises transfers and card requests. Set it once and reuse it for every banking action.",
      actionLabel: "Set PIN",
      href: "/dashboard/settings",
    })
  }
  if (!kycApproved) {
    blockers.push({
      code: "kyc",
      title: kycStatus === "pending" ? "Verification in review" : "Complete identity verification",
      description:
        kycStatus === "pending"
          ? "Your documents are with our compliance team. Transfers unlock as soon as you are approved."
          : kycStatus === "rejected"
            ? "Your last submission was rejected. Please resubmit your documents to unlock transfers."
            : "Regulation requires a verified identity before you can move money. It usually takes a few minutes.",
      actionLabel: kycStatus === "pending" ? "View status" : "Verify identity",
      href: "/dashboard/verification",
    })
  }

  return {
    kycStatus,
    kycApproved,
    pinSet,
      frozen,
      canBank: kycApproved && pinSet && !frozen,
      blockers,
    }
  }
