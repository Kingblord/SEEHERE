import { auth } from "@/lib/firebase"

// Hardcoded user credentials
const HARDCODED_USER = {
  email: "fanxiaofu0@gmail.com",
  password: "Xiaofu1122",
  uid: "v1S37XmI9XXeybgosi4tsthM2142",
  displayName: "Xiao Fu",
  photoURL: null,
}

// Check if the user is the hardcoded user
export function isHardcodedUser(): boolean {
  try {
    const storedUser = localStorage.getItem("hardcodedUser")
    return storedUser === HARDCODED_USER.uid
  } catch (error) {
    return false
  }
}

// Get the current user (either hardcoded or Firebase)
export function getCurrentUser() {
  // First check if we have a Firebase user
  const firebaseUser = auth.currentUser
  if (firebaseUser) {
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email || "",
      displayName: firebaseUser.displayName || "",
      photoURL: firebaseUser.photoURL,
    }
  }

  // If no Firebase user, check for hardcoded user
  if (isHardcodedUser()) {
    return {
      uid: HARDCODED_USER.uid,
      email: HARDCODED_USER.email,
      displayName: HARDCODED_USER.displayName,
      photoURL: HARDCODED_USER.photoURL,
    }
  }

  // No user found
  return null
}

// Check if the user is authenticated (either hardcoded or Firebase)
export function isAuthenticated(): boolean {
  return !!auth.currentUser || isHardcodedUser()
}

// Sign out the user (handles both Firebase and hardcoded users)
export function signOut(): Promise<void> {
  try {
    // Remove hardcoded user from localStorage
    localStorage.removeItem("hardcodedUser")
    localStorage.removeItem("userData")
  } catch (error) {
    console.error("Error removing hardcoded user from localStorage:", error)
  }

  // Sign out from Firebase
  return auth.signOut()
}
