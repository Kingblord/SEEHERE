import { db } from "@/lib/firebase"
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore"

// Default system settings
const DEFAULT_SETTINGS = {
  crypto: {
    limits: {
      minExchangeAmount: 0.0001,
      maxExchangeAmount: 50000, // $50,000 default max
      minSendAmount: 0.0001,
      maxSendAmount: 10000,
    },
    fees: {
      exchangeFeePercentage: 0.005, // 0.5%
      sendFeePercentage: 0.0009, // 0.09%
      withdrawalFeePercentage: 0.01, // 1%
    },
  },
}

// Initialize system settings if they don't exist
export async function initializeSystemSettings() {
  try {
    const settingsRef = doc(db, "system", "settings")
    const settingsDoc = await getDoc(settingsRef)

    if (!settingsDoc.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_SETTINGS,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }
  } catch (error) {
    console.error("Error initializing system settings:", error)
  }
}

// Get system settings
export async function getSystemSettings() {
  try {
    const settingsRef = doc(db, "system", "settings")
    const settingsDoc = await getDoc(settingsRef)

    if (settingsDoc.exists()) {
      return settingsDoc.data()
    }

    // If settings don't exist, initialize and return defaults
    await initializeSystemSettings()
    return DEFAULT_SETTINGS
  } catch (error) {
    console.error("Error getting system settings:", error)
    return DEFAULT_SETTINGS
  }
}

// Update crypto settings
export async function updateCryptoSettings(settings: any) {
  try {
    const settingsRef = doc(db, "system", "settings")
    await updateDoc(settingsRef, {
      crypto: settings,
      updatedAt: serverTimestamp(),
    })
    return true
  } catch (error) {
    console.error("Error updating crypto settings:", error)
    return false
  }
}

// Get crypto settings with fallback to defaults
export async function getCryptoSettings() {
  try {
    const settings = await getSystemSettings()
    return settings.crypto || DEFAULT_SETTINGS.crypto
  } catch (error) {
    console.error("Error getting crypto settings:", error)
    return DEFAULT_SETTINGS.crypto
  }
}
