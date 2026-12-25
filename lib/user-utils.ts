// CapitalBridge Bank - User name resolution utilities

/**
 * Resolve a user's display name from a Firestore user document snapshot.
 * Order: firstName + lastName → displayName → name → email prefix → fallback.
 */
export function getUserDisplayName(
  data: Record<string, any> | null | undefined,
  fallback = "Unknown"
): string {
  if (!data) return fallback

  const firstName = typeof data.firstName === "string" ? data.firstName.trim() : ""
  const lastName = typeof data.lastName === "string" ? data.lastName.trim() : ""
  const fullName = `${firstName} ${lastName}`.trim()
  if (fullName) return fullName

  const displayName = typeof data.displayName === "string" ? data.displayName.trim() : ""
  if (displayName) return displayName

  const name = typeof data.name === "string" ? data.name.trim() : ""
  if (name) return name

  const email = typeof data.email === "string" ? data.email.trim() : ""
  if (email) return email.split("@")[0] || fallback

  return fallback
}

/**
 * Build a display name + email map from a Firestore users snapshot.
 */
export function buildUserMap(
  usersSnapshot: { forEach: (cb: (doc: any) => void) => void },
  fallback = "Unknown"
): Record<string, { name: string; email: string }> {
  const map: Record<string, { name: string; email: string }> = {}
  usersSnapshot.forEach((doc) => {
    const data = doc.data()
    map[doc.id] = {
      name: getUserDisplayName(data, fallback),
      email: data?.email || "unknown",
    }
  })
  return map
}

/**
 * Last-resort display name for a record whose user document could not be found.
 * Falls back to a name embedded on the record, then the email prefix, then a
 * short customer reference derived from the id, so the UI never shows "Unknown".
 */
export function getFallbackDisplayName(options: {
  userId?: string | null
  email?: string | null
  name?: string | null
}): string {
  const { userId, email, name } = options

  const providedName = typeof name === "string" ? name.trim() : ""
  if (providedName) return providedName

  const providedEmail = typeof email === "string" ? email.trim() : ""
  if (providedEmail.includes("@")) {
    const prefix = providedEmail.split("@")[0]
    if (prefix) return prefix
  }

  const id = typeof userId === "string" ? userId.trim() : ""
  if (id) return `Customer ${id.slice(-6).toUpperCase()}`

  return "Customer"
}
