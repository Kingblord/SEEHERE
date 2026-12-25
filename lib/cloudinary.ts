// CapitalBridge Bank - Cloudinary unsigned upload helper
//
// Uses Cloudinary's unsigned upload endpoint so no server route is required:
//   https://api.cloudinary.com/v1_1/<cloud_name>/image/upload
//
// Configure via .env.local:
//   NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=<your-cloud>
//   NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=<your-unsigned-preset>
//
// When Cloudinary is not configured we gracefully fall back to an inline
// base64 data URL so KYC documents and support attachments still work.

export const CLOUDINARY_CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || ""
export const CLOUDINARY_UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || ""

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024 // 8 MB

export const ACCEPTED_UPLOAD_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
]

export const ACCEPT_UPLOAD_ATTR = ".png,.jpg,.jpeg,.webp,.gif,.pdf"

export function isCloudinaryConfigured(): boolean {
  return Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET)
}

export interface UploadResult {
  url: string
  publicId?: string
  provider: "cloudinary" | "inline"
  bytes: number
  format: string
}

export class UploadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "UploadError"
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ""))
    reader.onerror = () => reject(new UploadError("Could not read the selected file."))
    reader.readAsDataURL(file)
  })
}

function validate(file: File): string {
  if (!file) throw new UploadError("No file selected.")
  if (file.size === 0) throw new UploadError("The selected file is empty.")
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (MAX_UPLOAD_BYTES / (1024 * 1024)).toFixed(0)
    throw new UploadError(`File is too large. Maximum size is ${mb}MB.`)
  }
  const type = (file.type || "").toLowerCase()
  if (type && !ACCEPTED_UPLOAD_TYPES.includes(type)) {
    throw new UploadError("Unsupported file type. Use PNG, JPG, WEBP, GIF or PDF.")
  }
  return type || "application/octet-stream"
}

function cloudinaryEndpoint(): string {
  return `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`
}

export interface UploadOptions {
  /** Cloudinary folder, e.g. "kyc" or "support-tickets". */
  folder?: string
  /** Optional tags applied to the asset. */
  tags?: string[]
  /** Receives progress from 0 to 100. */
  onProgress?: (percent: number) => void
}

/**
 * Upload a file and resolve its public URL.
 * Falls back to an inline data URL when Cloudinary is not configured.
 */
export function uploadFile(file: File, options: UploadOptions = {}): Promise<UploadResult> {
  const { folder, tags, onProgress } = options
  const format = validate(file)

  const inline = async (): Promise<UploadResult> => {
    onProgress?.(35)
    const url = await readFileAsDataUrl(file)
    onProgress?.(100)
    return { url, provider: "inline", bytes: file.size, format }
  }

  if (!isCloudinaryConfigured()) return inline()

  const form = new FormData()
  form.append("file", file)
  form.append("upload_preset", CLOUDINARY_UPLOAD_PRESET)
  if (folder) form.append("folder", folder)
  if (tags && tags.length) form.append("tags", tags.join(","))

  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("POST", cloudinaryEndpoint())
    xhr.timeout = 60_000

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    }

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const payload = JSON.parse(xhr.responseText || "{}")
          if (!payload.secure_url && !payload.url) {
            throw new Error("missing url")
          }
          onProgress?.(100)
          resolve({
            url: payload.secure_url || payload.url,
            publicId: payload.public_id,
            provider: "cloudinary",
            bytes: payload.bytes ?? file.size,
            format: payload.format ?? format,
          })
        } catch {
          // Cloudinary responded but we could not parse a URL - keep going inline.
          resolve(await inline())
        }
      } else {
        // A misconfigured preset should not block the operator.
        resolve(await inline())
      }
    }

    xhr.onerror = () => reject(new UploadError("Network error while uploading. Please try again."))
    xhr.ontimeout = () => reject(new UploadError("The upload timed out. Please try again."))
    xhr.send(form)
  })
}

/**
 * Convenience wrapper for image-only surfaces (KYC documents, screenshots).
 */
export function uploadImage(file: File, options: UploadOptions = {}): Promise<UploadResult> {
  return uploadFile(file, options)
}
