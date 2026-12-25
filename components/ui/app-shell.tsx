"use client"

/**
 * Unified overlay shell for CapitalBridge Bank.
 *
 * Every modal, popup, dropdown, option list and confirm dialog in the product
 * should be built from this one module so spacing, radius, shadow, animation
 * and mobile behaviour stay under a single point of control.
 */

import * as React from "react"
import { cn } from "@/lib/utils"
import { Check, ChevronDown, Loader2, X } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"

/* -------------------------------------------------------------------------- */
/*  Shared tokens                                                             */
/* -------------------------------------------------------------------------- */

const SHELL_SURFACE =
  "border-border/70 shadow-2xl shadow-black/10 backdrop-blur-xl"

export const shellSizes = {
  xs: "sm:max-w-sm",
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  full: "sm:max-w-[min(96vw,72rem)]",
} as const

export type ShellSize = keyof typeof shellSizes

/* -------------------------------------------------------------------------- */
/*  AppModal - the single modal primitive                                     */
/* -------------------------------------------------------------------------- */

export interface AppModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  size?: ShellSize
  /** Hide the default close button */
  hideClose?: boolean
  /** Remove inner padding (use for edge-to-edge content such as receipts) */
  bare?: boolean
  /** Prevent closing by clicking the backdrop / pressing escape */
  persistent?: boolean
  className?: string
  bodyClassName?: string
  headerClassName?: string
}

export function AppModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
  hideClose = false,
  bare = false,
  persistent = false,
  className,
  bodyClassName,
  headerClassName,
}: AppModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onPointerDownOutside={(e) => persistent && e.preventDefault()}
        onEscapeKeyDown={(e) => persistent && e.preventDefault()}
        onInteractOutside={(e) => persistent && e.preventDefault()}
        className={cn(
          // Mobile-first: anchored to the bottom like a sheet, centred on desktop.
          "fixed inset-x-0 bottom-0 top-auto z-50 flex max-h-[92dvh] w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-2xl border p-0 sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl",
          SHELL_SURFACE,
          shellSizes[size],
          className,
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/25 sm:hidden" />

        {title || description ? (
          <DialogHeader
            className={cn(
              "flex-row items-start justify-between gap-3 space-y-0 px-5 pb-3 pt-3 text-left sm:pt-5",
              headerClassName,
            )}
          >
            <div className="min-w-0 space-y-1">
              {title ? <DialogTitle className="text-base leading-tight sm:text-lg">{title}</DialogTitle> : null}
              {description ? (
                <DialogDescription className="text-xs leading-snug sm:text-sm">{description}</DialogDescription>
              ) : null}
            </div>
            {!hideClose ? (
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close"
                className="-mr-1 shrink-0 rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </DialogHeader>
        ) : null}

        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain",
            !bare && "px-5 pb-4",
            bodyClassName,
          )}
        >
          {children}
        </div>

        {footer ? (
          <DialogFooter
            className={cn(
              "gap-2 border-t bg-muted/30 px-5 py-3 sm:justify-end",
              "flex-col-reverse sm:flex-row",
            )}
          >
            {footer}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

/* -------------------------------------------------------------------------- */
/*  AppSheet - side / bottom drawer                                           */
/* -------------------------------------------------------------------------- */

export interface AppSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  side?: "top" | "right" | "bottom" | "left"
  className?: string
  bodyClassName?: string
}

export function AppSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  side = "right",
  className,
  bodyClassName,
}: AppSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className={cn("flex w-full flex-col gap-0 p-0 sm:max-w-md", className)}>
        {title || description ? (
          <SheetHeader className="space-y-1 border-b px-5 py-4 text-left">
            {title ? <SheetTitle className="text-base sm:text-lg">{title}</SheetTitle> : null}
            {description ? <SheetDescription className="text-xs sm:text-sm">{description}</SheetDescription> : null}
          </SheetHeader>
        ) : null}
        <div className={cn("min-h-0 flex-1 overflow-y-auto px-5 py-4", bodyClassName)}>{children}</div>
        {footer ? <SheetFooter className="border-t px-5 py-3">{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  )
}

/* -------------------------------------------------------------------------- */
/*  AppConfirm - destructive / confirm prompt                                 */
/* -------------------------------------------------------------------------- */

export interface AppConfirmProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void | Promise<void>
  destructive?: boolean
  loading?: boolean
  icon?: React.ReactNode
  size?: ShellSize
  className?: string
}

export function AppConfirm({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  destructive = false,
  loading = false,
  icon,
  size = "xs",
  className,
}: AppConfirmProps) {
  const [busy, setBusy] = React.useState(false)
  const pending = loading || busy

  const handleConfirm = async () => {
    try {
      setBusy(true)
      await onConfirm()
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size={size}
      className={className}
      title={
        <span className="flex items-center gap-2">
          {icon}
          {title}
        </span>
      }
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending} className="w-full sm:w-auto">
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={pending}
            className="w-full sm:w-auto"
          >
            {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  AppDropdown                                                              */
/* -------------------------------------------------------------------------- */

export interface AppDropdownProps {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: "start" | "center" | "end"
  side?: "top" | "right" | "bottom" | "left"
  className?: string
  contentClassName?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function AppDropdown({
  trigger,
  children,
  align = "end",
  side = "bottom",
  className,
  contentClassName,
  open,
  onOpenChange,
}: AppDropdownProps) {
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild className={className}>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        sideOffset={6}
        className={cn("min-w-[11rem] rounded-xl p-1.5", SHELL_SURFACE, contentClassName)}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface AppDropdownItemProps {
  children: React.ReactNode
  onSelect?: (event: Event) => void
  icon?: React.ReactNode
  destructive?: boolean
  disabled?: boolean
  className?: string
}

export function AppDropdownItem({
  children,
  onSelect,
  icon,
  destructive = false,
  disabled = false,
  className,
}: AppDropdownItemProps) {
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      disabled={disabled}
      className={cn(
        "cursor-pointer gap-2 rounded-lg px-2.5 py-2 text-sm",
        destructive && "text-destructive focus:bg-destructive/10 focus:text-destructive",
        className,
      )}
    >
      {icon ? <span className="shrink-0 text-muted-foreground">{icon}</span> : null}
      {children}
    </DropdownMenuItem>
  )
}

export const AppDropdownLabel = DropdownMenuLabel
export const AppDropdownSeparator = DropdownMenuSeparator

/* -------------------------------------------------------------------------- */
/*  AppSelect - one option-list for the whole app                            */
/* -------------------------------------------------------------------------- */

export interface AppSelectOption {
  value: string
  label: string
  icon?: React.ReactNode
  description?: string
  disabled?: boolean
}

export interface AppSelectProps {
  value?: string
  onValueChange: (value: string) => void
  options: AppSelectOption[]
  placeholder?: string
  className?: string
  triggerClassName?: string
  triggerId?: string
  disabled?: boolean
  emptyLabel?: string
}

export function AppSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  className,
  triggerClassName,
  triggerId,
  disabled = false,
  emptyLabel = "No options available",
}: AppSelectProps) {
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={triggerId} className={cn("w-full rounded-xl", triggerClassName)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className={cn("rounded-xl", SHELL_SURFACE, className)}>
        {options.length === 0 ? (
          <div className="px-2 py-3 text-center text-xs text-muted-foreground">{emptyLabel}</div>
        ) : (
          options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className="cursor-pointer rounded-lg"
            >
              <span className="flex items-center gap-2">
                {option.icon}
                <span className="flex flex-col">
                  <span>{option.label}</span>
                  {option.description ? (
                    <span className="text-[11px] text-muted-foreground">{option.description}</span>
                  ) : null}
                </span>
              </span>
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  )
}

export interface AppOptionListProps {
  value: string
  onValueChange: (value: string) => void
  options: AppSelectOption[]
  className?: string
}

/** Compact segmented "option list" used for inline filters. */
export function AppOptionList({
  value,
  onValueChange,
  options,
  className,
}: AppOptionListProps) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            disabled={option.disabled}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground",
              option.disabled && "cursor-not-allowed opacity-50",
            )}
          >
            {active ? <Check className="h-3 w-3" /> : option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  AppPopover                                                               */
/* -------------------------------------------------------------------------- */

export function AppPopover({
  trigger,
  children,
  align = "end",
  className,
}: {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: "start" | "center" | "end"
  className?: string
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} sideOffset={6} className={cn("rounded-xl p-3", SHELL_SURFACE, className)}>
        {children}
      </PopoverContent>
    </Popover>
  )
}

/** A trigger button styled consistently for dropdowns and popovers. */
export function AppTriggerButton({
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { children?: React.ReactNode }) {
  return (
    <Button variant="outline" size="sm" className={cn("gap-1.5 rounded-xl", className)} {...props}>
      {children}
      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
    </Button>
  )
}
