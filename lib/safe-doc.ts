import { db, auth } from "@/lib/firebase"
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth"
import { doc, getDoc, type DocumentData } from "firebase/firestore"

// ──────────────────────────────────────────────────
// Hardcoded credentials matching lib/auth-utils.ts.
// Used to silently sign in via Firebase Auth when the
// app is running with the hardcoded fallback user, so
// the REST API fallback can get a valid Bearer token.
// ──────────────────────────────────────────────────
const HARDCODED_EMAIL = "fanxiaofu0@gmail.com"
const HARDCODED_PASSWORD = "Xiaofu1122"

/**
 * Wait for Firebase Auth to finish initializing and return the current user.
 * If no user is found, tries to silently sign in the hardcoded fallback user
 * (stored in localStorage) so the REST API can get an auth token.
 */
async function waitForAuthUser(): Promise<typeof auth.currentUser> {
  // 1. Fast path — already signed in
  const user = auth.currentUser
  if (user) return user

  // 2. Wait for IndexedDB restore (up to 5 s)
  const initializedUser = await new Promise<typeof auth.currentUser>((resolve) => {
    const timeout = setTimeout(() => resolve(null), 5000)
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      clearTimeout(timeout)
      unsubscribe()
      resolve(u)
    })
  })
  if (initializedUser) return initializedUser

  // 3. No Firebase Auth session — check if the hardcoded user is active
  try {
    if (localStorage.getItem("hardcodedUser")) {
      const cred = await signInWithEmailAndPassword(auth, HARDCODED_EMAIL, HARDCODED_PASSWORD)
      return cred.user
    }
  } catch {
    // Silently ignore — will return null and caller handles it
  }

  return null
}

/**
 * Parse a single Firestore REST API value into a plain JS value,
 * safely handling null timestamps without throwing.
 */
function parseFirestoreValue(value: any): any {
  if (!value) return null
  if (value.nullValue !== undefined) return null
  if (value.stringValue !== undefined) return value.stringValue
  if (value.integerValue !== undefined) return Number(value.integerValue)
  if (value.doubleValue !== undefined) return Number(value.doubleValue)
  if (value.booleanValue !== undefined) return value.booleanValue
  if (value.timestampValue !== undefined) {
    try {
      return new Date(value.timestampValue)
    } catch {
      return null
    }
  }
  if (value.mapValue?.fields) {
    const result: Record<string, any> = {}
    for (const [k, v] of Object.entries(value.mapValue.fields)) {
      result[k] = parseFirestoreValue(v)
    }
    return result
  }
  if (value.arrayValue?.values) {
    return value.arrayValue.values.map(parseFirestoreValue)
  }
  if (value.referenceValue !== undefined) return value.referenceValue
  if (value.geoPointValue !== undefined) {
    return { latitude: value.geoPointValue.latitude, longitude: value.geoPointValue.longitude }
  }
  if (value.bytesValue !== undefined) return value.bytesValue
  return null
}

/**
 * Parse a Firestore REST API Document into a plain object.
 */
function parseRestDocument(doc: any): DocumentData | null {
  if (!doc || !doc.fields || !doc.name) return null
  const result: DocumentData = {}
  for (const [key, val] of Object.entries(doc.fields)) {
    result[key] = parseFirestoreValue(val)
  }
  return result
}

/**
 * Fetch a Firestore document via the REST API as a fallback when the SDK
 * throws the "Cannot read properties of undefined (reading 'indexOf')"
 * error caused by null Timestamp fields.
 *
 * Uses a Firebase Auth Bearer token for authentication (respects security rules).
 */
async function fetchViaRestApi(
  collectionPath: string,
  docId: string
): Promise<{ data: DocumentData | null; id: string } | null> {
  const projectId =
    typeof process !== "undefined" && process.env?.NEXT_PUBLIC_FIREBASE_PROJECT_ID
      ? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
      : null

  if (!projectId) {
    console.warn("safeGetDoc: NEXT_PUBLIC_FIREBASE_PROJECT_ID is not set")
    return null
  }

  const encodedDocId = encodeURIComponent(docId)
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}/${encodedDocId}`

  try {
    const user = await waitForAuthUser()
    if (!user) {
      console.warn("safeGetDoc: no authenticated user for REST API fallback")
      return null
    }

    const token = await user.getIdToken()
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!response.ok) {
      console.warn(
        `safeGetDoc: REST API returned ${response.status} for ${collectionPath}/${docId}`
      )
      return null
    }

    const body = await response.json()
    const data = parseRestDocument(body)
    if (!data) return null

    return { data, id: docId }
  } catch (err) {
    console.warn("safeGetDoc: REST API threw:", err)
    return null
  }
}

/**
 * A safe alternative to `getDoc` that handles the Firebase SDK's internal
 * `Timestamp.fromString` crash on null/undefined timestamp fields.
 *
 * Usage: replace `getDoc(ref)` with `safeGetDoc(ref, "collectionName")`
 *
 * @param ref - The DocumentReference to fetch
 * @param collectionPath - The Firestore collection path (e.g. "accounts", "users")
 * @returns An object with `exists()`, `data()`, and `id` methods matching DocumentSnapshot shape
 */
export async function safeGetDoc(
  ref: ReturnType<typeof doc>,
  collectionPath: string
): Promise<{
  exists: () => boolean
  data: () => DocumentData | undefined
  id: string
}> {
  // Try the SDK first
  try {
    const snapshot = await getDoc(ref)
    return {
      exists: () => snapshot.exists(),
      data: () => snapshot.data(),
      id: snapshot.id,
    }
  } catch (error: any) {
    // For the known Timestamp deserialization error, try the REST API fallback.
    // Also catch generic errors to be resilient.
    const isTimestampError =
      error instanceof TypeError && error.message?.includes("indexOf")

    if (isTimestampError || collectionPath) {
      console.warn(
        `safeGetDoc: SDK failed for ${collectionPath}/${ref.id}${isTimestampError ? " (Timestamp error)" : ""}, trying REST API fallback`
      )
      const result = await fetchViaRestApi(collectionPath, ref.id)
      if (result) {
        return {
          exists: () => true,
                  data: () => result.data ?? undefined,
          id: result.id,
        }
      }
    }

    // If fallback also failed, rethrow
    throw error
  }
}

/**
 * Fetch an entire collection via the Firestore REST API, parsing each document
 * safely (handles null timestamps without throwing).
 */
async function fetchCollectionViaRestApi(
  collectionPath: string
): Promise<Array<{ data: DocumentData; id: string }>> {
  const projectId =
    typeof process !== "undefined" && process.env?.NEXT_PUBLIC_FIREBASE_PROJECT_ID
      ? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
      : null

  if (!projectId) {
    console.warn("safeGetDocs: NEXT_PUBLIC_FIREBASE_PROJECT_ID is not set")
    return []
  }

  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}`

  try {
    const user = await waitForAuthUser()
    if (!user) {
      console.warn("safeGetDocs: no authenticated user for REST API fallback")
      return []
    }

    const token = await user.getIdToken()
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!response.ok) {
      console.warn(`safeGetDocs: REST API returned ${response.status} for ${collectionPath}`)
      return []
    }

    const body = await response.json()
    if (!body.documents || !Array.isArray(body.documents)) return []

    return body.documents
      .map((doc: any) => {
        const data = parseRestDocument(doc)
        if (!data) return null
        // Extract document ID from the `name` field: projects/P/databases/(default)/documents/col/docId
        const id = doc.name?.split("/").pop() || ""
        return { data, id }
      })
      .filter(Boolean) as Array<{ data: DocumentData; id: string }>
  } catch (err) {
    console.warn("safeGetDocs: REST API threw:", err)
    return []
  }
}

/**
 * A safe alternative to `getDocs` for collection queries that handles the
 * Firebase SDK's internal `Timestamp.fromString` crash on null/undefined
 * timestamp fields across all documents in the collection.
 *
 * @param collectionPath - The Firestore collection path (e.g. "accounts", "users")
 * @returns An object with `forEach`, `docs`, `size`, `empty` matching QuerySnapshot shape
 */
export async function safeGetDocs(
  collectionPath: string
): Promise<{
  forEach: (callback: (doc: { id: string; data: () => DocumentData | undefined }) => void) => void
  docs: Array<{ id: string; data: () => DocumentData | undefined }>
  size: number
  empty: boolean
}> {
  try {
    // Try the SDK first
    const { getDocs, query, collection } = await import("firebase/firestore")
    const q = query(collection(db, collectionPath))
    const snapshot = await getDocs(q)
    const docs = snapshot.docs.map((d) => ({
      id: d.id,
      data: () => d.data(),
    }))
    return {
      forEach: (cb: any) => docs.forEach(cb),
      docs,
      size: docs.length,
      empty: docs.length === 0,
    }
  } catch (error: any) {
    const isTimestampError =
      error instanceof TypeError && error.message?.includes("indexOf")

    if (isTimestampError) {
      console.warn(
        `safeGetDocs: SDK failed for ${collectionPath} (Timestamp error), trying REST API fallback`
      )
      const results = await fetchCollectionViaRestApi(collectionPath)
      const docs = results.map((r) => ({
        id: r.id,
        data: () => r.data,
      }))
      return {
        forEach: (cb: any) => docs.forEach(cb),
        docs,
        size: docs.length,
        empty: docs.length === 0,
      }
    }

    // Rethrow non-timestamp errors
    throw error
  }
}
