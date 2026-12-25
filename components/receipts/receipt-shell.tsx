"use client"

/**
 * ReceiptShell — the single reusable receipt surface for the whole product.
 *
 * Design goals:
 *  • One clean, modern layout every feature can drop in (transfers, funding,
 *    crypto, cards, loans, receipts archive, user-side transaction history).
 *  • Pixel-identical PNG export. The captured surface uses explicit hex inline
 *    styles instead of theme tokens, so the downloaded image looks the same in
 *    light mode, dark mode and on any device.
 *  • Actions baked in: Download PNG, Copy details, Share, Print.
 */

import * as React from "react"
import { Check, Copy, Download, Loader2, Printer, Share2 } from "lucide-react"
import html2canvas from "html2canvas"

import { cn } from "@/lib/utils"
import { AppModal } from "@/components/ui/app-shell"
import { bankInfo } from "@/lib/bank-info"
import { maskAccountNumber } from "@/lib/account-utils"
import { useToast } from "@/hooks/use-toast"

const LOGO_SRC = "/images/capitalbridgelogo.png"

/* -------------------------------------------------------------------------- */
/*  Public types                                                              */
/* -------------------------------------------------------------------------- */

export type ReceiptStatus =
  | "completed"
  | "successful"
  | "pending"
  | "processing"
  | "failed"
  | "declined"
  | "cancelled"
  | "refunded"
  | (string & {})

export interface ReceiptParty {
  /** Panel caption, e.g. "From", "To", "Sender", "Recipient". */
  label: string
  name: string
  /** Secondary lines: account number, bank name, IBAN… */
  meta?: string[]
  tone?: "neutral" | "incoming" | "outgoing"
}

export interface ReceiptDetail {
  label: string
  value: string
  mono?: boolean
  tone?: "default" | "muted" | "success" | "danger" | "warning"
}

export interface ReceiptShellProps {
  /** Header title, defaults to "Payment Receipt". */
  title?: string
  /** Small line under the title. */
  subtitle?: string
  /** Unique reference shown in the details block. */
  receiptNumber?: string
  status?: ReceiptStatus
  /** Override the auto-generated status label. */
  statusLabel?: string
  amount: number | string
  currency?: string
  /** Caption under the amount, e.g. "Amount received". */
  amountLabel?: string
  description?: string
  /** Pre-formatted date string. */
  date?: string
  parties?: ReceiptParty[]
  details?: ReceiptDetail[]
  footerNote?: string
  /** Hide the bank masthead (for non-bank white-label use). */
  showBrand?: boolean
  brandName?: string
  /** Render the action bar under the receipt. */
  showActions?: boolean
  /** Downloaded file name, without extension. */
  fileName?: string
  className?: string
}

/* -------------------------------------------------------------------------- */
/*  Design tokens (explicit so PNG export is deterministic)                    */
/* -------------------------------------------------------------------------- */

const INK = "#0F172A"
const BODY = "#334155"
const MUTED = "#64748B"
const FAINT = "#94A3B8"
const LINE = "#E7ECF3"
const SOFT = "#F8FAFC"
const BRAND = "#0F172A"
const GOLD = "#F5B301"

const MONO_STACK =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace'
const SANS_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

interface StatusStyle {
  label: string
  bg: string
  fg: string
  border: string
  dot: string
}

function resolveStatus(status?: ReceiptStatus, override?: string): StatusStyle {
  const key = (status || "completed").toLowerCase()
  const map: Record<string, Omit<StatusStyle, "label">> = {
    completed: { bg: "#ECFDF5", fg: "#047857", border: "#A7F3D0", dot: "#10B981" },
    successful: { bg: "#ECFDF5", fg: "#047857", border: "#A7F3D0", dot: "#10B981" },
    pending: { bg: "#FFFBEB", fg: "#B45309", border: "#FDE68A", dot: "#F59E0B" },
    processing: { bg: "#EFF6FF", fg: "#1D4ED8", border: "#BFDBFE", dot: "#3B82F6" },
    failed: { bg: "#FEF2F2", fg: "#B91C1C", border: "#FECACA", dot: "#EF4444" },
    declined: { bg: "#FEF2F2", fg: "#B91C1C", border: "#FECACA", dot: "#EF4444" },
    cancelled: { bg: "#F1F5F9", fg: "#475569", border: "#E2E8F0", dot: "#94A3B8" },
    refunded: { bg: "#F5F3FF", fg: "#6D28D9", border: "#DDD6FE", dot: "#8B5CF6" },
  }
  const palette = map[key] || map.pending
  const label =
    override ||
    (key === "completed" || key === "successful" ? "Successful" : key.charAt(0).toUpperCase() + key.slice(1))
  return { label, ...palette }
}

function formatAmountValue(amount: number | string, currency: string): string {
  const numeric = typeof amount === "number" ? amount : Number(String(amount).replace(/[^0-9.-]/g, ""))
  if (!Number.isFinite(numeric) || Number.isNaN(numeric)) return String(amount)
  const zeroDecimal = ["JPY", "KRW", "VND", "CLP", "ISK"].includes(currency.toUpperCase())
  return numeric.toLocaleString("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: zeroDecimal ? 0 : 2,
    maximumFractionDigits: zeroDecimal ? 0 : 2,
  })
}

const DETAIL_TONE: Record<string, string> = {
  default: INK,
  muted: MUTED,
  success: "#047857",
  danger: "#B91C1C",
  warning: "#B45309",
}

const PARTY_TONE: Record<
  NonNullable<ReceiptParty["tone"]>,
  { bg: string; border: string; label: string; name: string; meta: string }
> = {
  neutral: { bg: SOFT, border: LINE, label: FAINT, name: INK, meta: MUTED },
  incoming: { bg: "#ECFDF5", border: "#BBF7D0", label: "#059669", name: "#064E3B", meta: "#047857" },
  outgoing: { bg: "#EFF6FF", border: "#BFDBFE", label: "#2563EB", name: "#1E3A8A", meta: "#1D4ED8" },
}

/* -------------------------------------------------------------------------- */
/*  ReceiptShell                                                              */
/* -------------------------------------------------------------------------- */

export function ReceiptShell({
  title = "Payment Receipt",
  subtitle,
  receiptNumber,
  status,
  statusLabel,
  amount,
  currency = "USD",
  amountLabel,
  description,
  date,
  parties = [],
  details = [],
  footerNote,
  showBrand = true,
  brandName,
  showActions = true,
  fileName = "receipt",
  className,
}: ReceiptShellProps) {
  const surfaceRef = React.useRef<HTMLDivElement>(null)
  const [busy, setBusy] = React.useState<null | "image" | "copy" | "share" | "print">(null)
  const [copied, setCopied] = React.useState(false)
  const { toast } = useToast()

  const statusStyle = resolveStatus(status, statusLabel)
  const amountText = formatAmountValue(amount, currency)
  const issuedOn = date || new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
  const reference = receiptNumber || `RC-${Date.now().toString(36).toUpperCase()}`
  const masthead = brandName || bankInfo.name

  const captureCanvas = React.useCallback(async () => {
    const node = surfaceRef.current
    if (!node) throw new Error("Receipt surface not ready")
    return html2canvas(node, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      windowWidth: node.scrollWidth,
      windowHeight: node.scrollHeight,
    })
  }, [])

  const handleDownload = React.useCallback(async () => {
    try {
      setBusy("image")
      const canvas = await captureCanvas()
      const link = document.createElement("a")
      link.download = `${fileName}.png`
      link.href = canvas.toDataURL("image/png", 1)
      link.rel = "noopener"
      link.style.display = "none"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      toast({ title: "Receipt downloaded", description: `${fileName}.png saved as an image.` })
    } catch (error) {
      console.error("[receipt] download failed", error)
      toast({
        title: "Could not create image",
        description: "Please try again, or use Print and save as PDF.",
        variant: "destructive",
      })
    } finally {
      setBusy(null)
    }
  }, [captureCanvas, fileName, toast])

  const plainText = React.useMemo(() => {
    const lines: string[] = []
    lines.push(masthead)
    lines.push(title)
    lines.push("")
    lines.push(`Amount: ${amountText}`)
    if (description) lines.push(`Description: ${description}`)
    lines.push(`Reference: ${reference}`)
    lines.push(`Date: ${issuedOn}`)
    lines.push(`Status: ${statusStyle.label}`)
    if (details.length) {
      lines.push("")
      details.forEach((detail) => lines.push(`${detail.label}: ${detail.value}`))
    }
    if (parties.length) {
      lines.push("")
      parties.forEach((party) => {
        lines.push(`${party.label}: ${party.name}`)
        ;(party.meta || []).forEach((line) => lines.push(`  ${line}`))
      })
    }
    return lines.join("\n")
  }, [amountText, description, details, issuedOn, masthead, parties, reference, statusStyle.label, title])

  const handleCopy = React.useCallback(async () => {
    try {
      setBusy("copy")
      await navigator.clipboard.writeText(plainText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
      toast({ title: "Details copied", description: "Receipt details are on your clipboard." })
    } catch {
      toast({ title: "Copy failed", description: "Your browser blocked clipboard access.", variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }, [plainText, toast])

  const handleShare = React.useCallback(async () => {
    try {
      setBusy("share")
      const canvas = await captureCanvas()
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png", 1))
      if (!blob) throw new Error("Could not render image")

      const file = new File([blob], `${fileName}.png`, { type: "image/png" })
      const canShareFiles = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })

      if (canShareFiles && navigator.share) {
        await navigator.share({ files: [file], title: `${title} — ${amountText}`, text: plainText })
        return
      }
      if (navigator.share) {
        await navigator.share({ title: `${title} — ${amountText}`, text: plainText })
        return
      }
      await navigator.clipboard.writeText(plainText)
      toast({ title: "Sharing unavailable", description: "Receipt details copied instead." })
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return
      console.error("[receipt] share failed", error)
      toast({ title: "Could not share", description: "Try downloading the image instead.", variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }, [amountText, captureCanvas, fileName, plainText, title, toast])

  const handlePrint = React.useCallback(async () => {
    try {
      setBusy("print")
      const canvas = await captureCanvas()
      const dataUrl = canvas.toDataURL("image/png", 1)
      const frame = window.open("", "_blank", "width=720,height=1024")
      if (!frame) {
        toast({ title: "Pop-up blocked", description: "Allow pop-ups to print the receipt.", variant: "destructive" })
        return
      }
      frame.document.write(
        `<!doctype html><html><head><title>${title}</title><style>
          @page { margin: 16px; }
          html,body { margin:0; padding:0; background:#fff; }
          img { width:100%; height:auto; display:block; }
        </style></head><body><img src="${dataUrl}" alt="${title}" /></body></html>`,
      )
      frame.document.close()
      frame.focus()
      window.setTimeout(() => frame.print(), 350)
    } catch (error) {
      console.error("[receipt] print failed", error)
      toast({ title: "Could not print", description: "Try downloading the image instead.", variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }, [captureCanvas, title, toast])

  return (
    <div className={cn("w-full", className)}>
      {/* ---------------- captured surface ---------------- */}
      <div
        ref={surfaceRef}
        style={{
          position: "relative",
          backgroundColor: "#FFFFFF",
          border: `1px solid ${LINE}`,
          borderRadius: 20,
          overflow: "hidden",
          fontFamily: SANS_STACK,
          color: BODY,
          boxShadow: "0 12px 32px -18px rgba(15, 23, 42, 0.28)",
        }}
      >
        {/* tiled brand watermark */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url(${LOGO_SRC})`,
            backgroundRepeat: "repeat",
            backgroundSize: "52px 52px",
            opacity: 0.05,
            pointerEvents: "none",
          }}
        />

        <div
          style={{
            position: "relative",
            height: 5,
            background: `linear-gradient(90deg, ${BRAND} 0%, #1E293B 45%, ${GOLD} 100%)`,
          }}
        />

        <div style={{ position: "relative", padding: "22px 22px 20px" }}>
          {/* masthead */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: "#FFFFFF",
                border: `1px solid ${LINE}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={LOGO_SRC}
                alt=""
                width={40}
                height={40}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: INK, letterSpacing: -0.2 }}>
                {showBrand ? masthead : title}
              </div>
              <div style={{ fontSize: 11, color: MUTED, marginTop: 1 }}>
                {showBrand ? title : subtitle || "Receipt"}
              </div>
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: statusStyle.bg,
                border: `1px solid ${statusStyle.border}`,
                color: statusStyle.fg,
                borderRadius: 999,
                padding: "5px 10px",
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: 0.3,
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: 999, background: statusStyle.dot }} />
              {statusStyle.label}
            </div>
          </div>

          {/* amount */}
          <div style={{ textAlign: "center", padding: "24px 0 6px" }}>
            <div
              style={{
                fontSize: 34,
                lineHeight: 1.1,
                fontWeight: 800,
                letterSpacing: -1.1,
                color: INK,
                wordBreak: "break-word",
              }}
            >
              {amountText}
            </div>
            {amountLabel ? (
              <div
                style={{
                  fontSize: 10.5,
                  color: FAINT,
                  marginTop: 8,
                  textTransform: "uppercase",
                  letterSpacing: 1.1,
                  fontWeight: 600,
                }}
              >
                {amountLabel}
              </div>
            ) : null}
            {description ? (
              <div style={{ fontSize: 12.5, color: MUTED, marginTop: 10, lineHeight: 1.45 }}>{description}</div>
            ) : null}
          </div>

          {/* details */}
          {details.length > 0 ? (
            <div style={{ marginTop: 18, borderTop: `1px dashed ${LINE}`, paddingTop: 14 }}>
              {details.map((detail, index) => (
                <div
                  key={`${detail.label}-${index}`}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 16,
                    padding: "5px 0",
                  }}
                >
                  <span style={{ fontSize: 11.5, color: FAINT, flexShrink: 0 }}>{detail.label}</span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: DETAIL_TONE[detail.tone || "default"] || INK,
                      fontFamily: detail.mono ? MONO_STACK : SANS_STACK,
                      textAlign: "right",
                      wordBreak: "break-word",
                    }}
                  >
                    {detail.value}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {/* parties */}
          {parties.length > 0 ? (
            <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
              {parties.map((party, index) => {
                const tone = PARTY_TONE[party.tone || "neutral"]
                return (
                  <div
                    key={`${party.label}-${index}`}
                    style={{
                      background: tone.bg,
                      border: `1px solid ${tone.border}`,
                      borderRadius: 12,
                      padding: "10px 12px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        letterSpacing: 1,
                        textTransform: "uppercase",
                        color: tone.label,
                        marginBottom: 4,
                      }}
                    >
                      {party.label}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: tone.name, lineHeight: 1.3 }}>
                      {party.name}
                    </div>
                    {(party.meta || []).map((line, metaIndex) => (
                      <div
                        key={metaIndex}
                        style={{
                          fontSize: 10.5,
                          color: tone.meta,
                          marginTop: 3,
                          fontFamily: MONO_STACK,
                          wordBreak: "break-all",
                        }}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          ) : null}

          {/* footer */}
          <div style={{ marginTop: 18, borderTop: `1px dashed ${LINE}`, paddingTop: 12, textAlign: "center" }}>
            <div style={{ fontSize: 10, color: FAINT, lineHeight: 1.6 }}>
              {footerNote || "This receipt was generated electronically and is valid without a signature."}
            </div>
            <div style={{ fontSize: 10, color: FAINT, marginTop: 6, lineHeight: 1.6, fontWeight: 600 }}>
              {bankInfo.name} · {bankInfo.registration.chamberOfCommerce} · SWIFT {bankInfo.swift.bic}
            </div>
            <div style={{ fontSize: 9.5, color: "#B6C2D2", marginTop: 3, lineHeight: 1.5 }}>
              {reference} · Issued {issuedOn}
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- actions ---------------- */}
      {showActions ? (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ActionButton
            primary
            icon={
              busy === "image" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />
            }
            label="Download"
            onClick={handleDownload}
            disabled={busy !== null}
          />
          <ActionButton
            icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            label={copied ? "Copied" : "Copy"}
            onClick={handleCopy}
            disabled={busy !== null}
          />
          <ActionButton
            icon={
              busy === "share" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />
            }
            label="Share"
            onClick={handleShare}
            disabled={busy !== null}
          />
          <ActionButton
            icon={
              busy === "print" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />
            }
            label="Print"
            onClick={handlePrint}
            disabled={busy !== null}
          />
        </div>
      ) : null}
    </div>
  )
}

function ActionButton({
  icon,
  label,
  onClick,
  disabled,
  primary,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  primary?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition",
        primary
          ? "border-transparent bg-slate-900 text-white hover:bg-slate-800"
          : "border-border bg-background text-foreground hover:bg-muted",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      {icon}
      {label}
    </button>
  )
}

/* -------------------------------------------------------------------------- */
/*  ReceiptModal — drop-in modal wrapper                                      */
/* -------------------------------------------------------------------------- */

export interface ReceiptModalProps extends ReceiptShellProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Extra content rendered below the receipt (e.g. admin actions). */
  children?: React.ReactNode
}

export function ReceiptModal({ open, onOpenChange, children, ...receiptProps }: ReceiptModalProps) {
  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="xs"
      bare
      title={receiptProps.title || "Receipt"}
      bodyClassName="px-3 pb-4 pt-1"
    >
      <ReceiptShell {...receiptProps} />
      {children ? <div className="mt-3">{children}</div> : null}
    </AppModal>
  )
}

/* -------------------------------------------------------------------------- */
/*  Helper: build receipt props from a Firestore transaction                  */
/* -------------------------------------------------------------------------- */

export interface ReceiptTransactionInput {
  id?: string
  type?: string
  amount?: number
  currency?: string
  description?: string
  status?: string
  date?: unknown
  createdAt?: unknown
  senderName?: string
  senderAccountNumber?: string
  fromAccountNumber?: string
  accountNumber?: string
  recipientName?: string
  recipientAccount?: string
  reference?: string
  userName?: string
  userEmail?: string
  fundedByAdmin?: boolean
  adminFunding?: boolean
}

function toDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  if (typeof value === "object" && value !== null && "toDate" in value) {
    try {
      return (value as { toDate: () => Date }).toDate()
    } catch {
      return null
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  return null
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Receipts never display email addresses — fall back to a neutral label instead. */
function withoutEmail(value: string | undefined, fallback: string): string {
  const trimmed = (value || "").trim()
  if (!trimmed || EMAIL_PATTERN.test(trimmed)) return fallback
  return trimmed
}

/** Legacy rows sometimes stored an email in the account fields — never surface it. */
function sanitizeAccount(value: string | undefined | null): string {
  const trimmed = (value || "").trim()
  if (!trimmed || EMAIL_PATTERN.test(trimmed)) return ""
  return trimmed
}

/**
 * Deterministic 27-digit transaction identifier.
 * Seeded so the same receipt always renders the same ID across re-renders and exports.
 */
export function buildTransactionId27(seed: string): string {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }
  if (hash === 0) hash = 0x9e3779b9
  let digits = ""
  while (digits.length < 27) {
    hash = (hash * 1664525 + 1013904223) >>> 0
    digits += String(hash % 10)
  }
  return digits.slice(0, 27)
}

/** Stable, account-shaped masked sender (e.g. `412****837`) for deposits with no known origin. */
export function buildMaskedAccountNumber(seed: string): string {
  return maskAccountNumber(buildTransactionId27(`${seed}:sender-account`).slice(0, 10))
}

export function buildReceiptFromTransaction(
  tx: ReceiptTransactionInput,
  options?: { recipientFallback?: string; source?: string },
): ReceiptShellProps {
  const type = (tx.type || "").toLowerCase()
  const isIncoming = type === "deposit" || type === "credit"
  const resolvedDate = toDate(tx.date) || toDate(tx.createdAt)
  const amountValue = typeof tx.amount === "number" ? tx.amount : Number(tx.amount || 0)
  const currency = (tx.currency || "USD").toUpperCase()

  const seed = tx.id || tx.reference || `${type}-${amountValue}-${currency}-${resolvedDate?.getTime() || 0}`
  const transactionId27 = buildTransactionId27(seed)

  const customerName = withoutEmail(tx.userName, options?.recipientFallback || "Account holder")
  // The customer's own account differs by direction: on an incoming credit it is the
  // credited account, on an outgoing debit it is the debited (sender) account.
  const customerAccount = sanitizeAccount(
    isIncoming
      ? tx.accountNumber || tx.recipientAccount || ""
      : tx.senderAccountNumber || tx.fromAccountNumber || tx.accountNumber || "",
  )

  const senderName = withoutEmail(tx.senderName, isIncoming ? "External sender" : customerName)
  const outgoingRecipientFallback = type === "fee" ? "CapitalBridge Bank" : "External recipient"
  const recipientName = withoutEmail(tx.recipientName, isIncoming ? customerName : outgoingRecipientFallback)

  const senderAccountRaw = sanitizeAccount(tx.senderAccountNumber || tx.fromAccountNumber || "")
  const recipientAccount = sanitizeAccount(tx.recipientAccount || "")
  // Admin-funded deposits have no external origin, so we always surface a generated
  // masked account number in the same 123****890 shape rather than an email.
  const senderAccountMasked =
    tx.fundedByAdmin || tx.adminFunding
      ? buildMaskedAccountNumber(seed)
      : senderAccountRaw
        ? maskAccountNumber(senderAccountRaw)
        : isIncoming
          ? buildMaskedAccountNumber(seed)
          : ""

  const details: ReceiptDetail[] = [
    { label: "Category", value: type || "transaction" },
    { label: "Account", value: customerAccount || "—", mono: true },
    { label: "Customer", value: customerName },
    { label: "Transaction ID", value: transactionId27, mono: true },
  ]
  if (options?.source) details.push({ label: "Channel", value: options.source })

  // Internal credits (admin funding, settlement adjustments) originate from the bank
  // itself, so the bank is named as the sender instead of a phantom external party.
  const fundedByBank = Boolean(tx.fundedByAdmin || tx.adminFunding)
  const fromMeta: string[] = []
  if (senderAccountMasked) fromMeta.push(senderAccountMasked)
  if (fundedByBank && senderName && senderName !== "External sender") {
    fromMeta.push(`Sender: ${senderName}`)
  }

  const fromParty: ReceiptParty = isIncoming
    ? {
        label: "From",
        name: fundedByBank ? "CapitalBridge Bank" : senderName,
        meta: fromMeta,
        tone: "outgoing",
      }
    : { label: "From", name: customerName, meta: customerAccount ? [customerAccount] : [], tone: "outgoing" }
  const toParty: ReceiptParty = isIncoming
    ? { label: "To", name: customerName, meta: customerAccount ? [customerAccount] : [], tone: "incoming" }
    : { label: "To", name: recipientName, meta: recipientAccount ? [recipientAccount] : [], tone: "incoming" }

  return {
    title: "Transaction Receipt",
    status: tx.status,
    amount: amountValue,
    currency,
    amountLabel: isIncoming ? "Amount received" : "Amount debited",
    description: tx.description,
    date: resolvedDate
      ? resolvedDate.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
      : undefined,
    receiptNumber: transactionId27,
    details,
    parties: [fromParty, toParty],
  }
}
