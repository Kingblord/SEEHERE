"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Loader2, Upload, X, FileText, ImageIcon, AlertCircle } from "lucide-react"
import {
  ACCEPT_UPLOAD_ATTR,
  MAX_UPLOAD_BYTES,
  uploadFile,
  UploadError,
  isCloudinaryConfigured,
  type UploadOptions,
} from "@/lib/cloudinary"

export interface ImageUploadProps {
  /** Current value (single) */
  value?: string | null
  /** Called with the uploaded public URL (required when `multiple` is false/omitted) */
  onChange?: (url: string) => void
  /** Current values (multiple) */
  values?: string[]
  onValuesChange?: (urls: string[]) => void
  multiple?: boolean
  folder?: string
  tags?: string[]
  label?: string
  hint?: string
  disabled?: boolean
  className?: string
  compact?: boolean
  /** Restrict to images only (no PDF) */
  imagesOnly?: boolean
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const isPdf = (url: string) => url.toLowerCase().includes(".pdf") || url.startsWith("data:application/pdf")

export function ImageUpload({
  value,
  onChange,
  values,
  onValuesChange,
  multiple = false,
  folder,
  tags,
  label,
  hint,
  disabled = false,
  className,
  compact = false,
  imagesOnly = false,
}: ImageUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [error, setError] = React.useState<string | null>(null)
  const [dragging, setDragging] = React.useState(false)

  const list = multiple ? values || [] : value ? [value] : []
  const accept = imagesOnly ? "image/*" : ACCEPT_UPLOAD_ATTR
  const maxMb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return
    setError(null)
    setUploading(true)
    setProgress(0)

    const options: UploadOptions = { folder, tags }
    const uploaded: string[] = []

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const result = await uploadFile(file, {
          ...options,
          onProgress: (percent) => {
            const base = (i / files.length) * 100
            setProgress(Math.round(base + percent / files.length))
          },
        })
        uploaded.push(result.url)
      }

      if (multiple) {
        onValuesChange?.([...list, ...uploaded])
      } else if (uploaded[0]) {
              onChange?.(uploaded[0])
      }
    } catch (err) {
      const message =
        err instanceof UploadError ? err.message : "Upload failed. Please check your connection and try again."
      setError(message)
    } finally {
      setUploading(false)
      setProgress(0)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const removeAt = (index: number) => {
    if (disabled) return
    if (multiple) {
      onValuesChange?.(list.filter((_, i) => i !== index))
    } else {
          onChange?.("")
    }
  }

  const openPicker = () => {
    if (!disabled && !uploading) inputRef.current?.click()
  }

  return (
    <div className={cn("w-full", className)}>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label className="text-sm font-medium leading-none">{label}</label>
          {multiple ? <span className="text-[11px] text-muted-foreground">{list.length} attached</span> : null}
        </div>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
      />

      {list.length > 0 ? (
        <div className={cn("grid gap-2", multiple ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1")}>
          {list.map((url, index) => (
            <div
              key={`${url.slice(-24)}-${index}`}
              className="group relative overflow-hidden rounded-xl border bg-muted/30"
            >
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn("flex items-center justify-center", compact ? "h-24" : "h-32")}
              >
                {isPdf(url) ? (
                  <div className="flex flex-col items-center gap-1 text-muted-foreground">
                    <FileText className="h-7 w-7" />
                    <span className="text-[10px] font-medium">PDF</span>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={url} alt={`Attachment ${index + 1}`} className="h-full w-full object-cover" />
                )}
              </a>
              {!disabled ? (
                <button
                  type="button"
                  onClick={() => removeAt(index)}
                  aria-label="Remove attachment"
                  className="absolute right-1.5 top-1.5 rounded-full bg-black/65 p-1 text-white opacity-90 backdrop-blur transition hover:bg-black/85"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ))}

          {multiple ? (
            <button
              type="button"
              onClick={openPicker}
              disabled={disabled || uploading}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-muted-foreground transition hover:border-primary/60 hover:text-primary disabled:opacity-60",
                compact ? "h-24" : "h-32",
              )}
            >
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
              <span className="text-[11px] font-medium">{uploading ? `${progress}%` : "Add"}</span>
            </button>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            handleFiles(e.dataTransfer.files)
          }}
          disabled={disabled || uploading}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 text-center transition",
            compact ? "py-5" : "py-8",
            dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/60 hover:bg-muted/40",
            (disabled || uploading) && "opacity-70",
          )}
        >
          {uploading ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="text-xs font-medium text-muted-foreground">Uploading… {progress}%</span>
            </>
          ) : (
            <>
              <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                <ImageIcon className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium">
                Tap to upload <span className="text-muted-foreground">or drag &amp; drop</span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {imagesOnly ? "PNG, JPG, WEBP" : "PNG, JPG, WEBP or PDF"} · max {maxMb}MB
              </span>
            </>
          )}
        </button>
      )}

      {uploading && list.length > 0 ? (
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
        </div>
      ) : null}

      {error ? (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-destructive">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          {hint}
          {!isCloudinaryConfigured() ? " (stored inline until Cloudinary is configured)" : ""}
        </p>
      ) : null}
    </div>
  )
}

/**
 * Small helper for forms that need a labelled single attachment.
 */
export function ImageUploadField({
  label,
  value,
  onChange,
  folder,
  hint,
  disabled,
  imagesOnly,
  className,
}: {
  label: string
  value?: string | null
  onChange: (url: string) => void
  folder?: string
  hint?: string
  disabled?: boolean
  imagesOnly?: boolean
  className?: string
}) {
  return (
    <ImageUpload
      label={label}
      value={value}
      onChange={onChange}
      folder={folder}
      hint={hint}
      disabled={disabled}
      imagesOnly={imagesOnly}
      compact
      className={className}
    />
  )
}
