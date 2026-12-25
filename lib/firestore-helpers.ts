import { db } from "@/lib/firebase"
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  type DocumentData,
  type QueryConstraint,
} from "firebase/firestore"

// Generic document operations
export async function getDocument(
  collectionName: string,
  docId: string
): Promise<(DocumentData & { id: string }) | null> {
  try {
    const docRef = doc(db, collectionName, docId)
    const docSnap = await getDoc(docRef)

    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as DocumentData & { id: string }
    } else {
      return null
    }
  } catch (error) {
    console.error(`Error getting document from ${collectionName}:`, error)
    throw error
  }
}

export async function setDocument(collectionName: string, docId: string, data: DocumentData) {
  try {
    const docRef = doc(db, collectionName, docId)
    await setDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    })
    return docId
  } catch (error) {
    console.error(`Error setting document in ${collectionName}:`, error)
    throw error
  }
}

export async function updateDocument(collectionName: string, docId: string, data: Partial<DocumentData>) {
  try {
    const docRef = doc(db, collectionName, docId)
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    })
    return docId
  } catch (error) {
    console.error(`Error updating document in ${collectionName}:`, error)
    throw error
  }
}

export async function deleteDocument(collectionName: string, docId: string) {
  try {
    const docRef = doc(db, collectionName, docId)
    await deleteDoc(docRef)
    return true
  } catch (error) {
    console.error(`Error deleting document from ${collectionName}:`, error)
    throw error
  }
}

export async function addDocument(collectionName: string, data: DocumentData) {
  try {
    const collectionRef = collection(db, collectionName)
    const docRef = await addDoc(collectionRef, {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return docRef.id
  } catch (error) {
    console.error(`Error adding document to ${collectionName}:`, error)
    throw error
  }
}

export async function getDocuments(collectionName: string, constraints: QueryConstraint[] = []) {
  try {
    const collectionRef = collection(db, collectionName)
    const q = query(collectionRef, ...constraints)
    const querySnapshot = await getDocs(q)

    const documents: DocumentData[] = []
    querySnapshot.forEach((doc) => {
      documents.push({ id: doc.id, ...doc.data() })
    })

    return documents
  } catch (error) {
    console.error(`Error getting documents from ${collectionName}:`, error)
    throw error
  }
}

// User-specific operations
export async function getUserData(userId: string) {
  return await getDocument("users", userId)
}

export async function createUserProfile(userId: string, userData: DocumentData) {
  return await setDocument("users", userId, userData)
}

export async function updateUserProfile(userId: string, userData: Partial<DocumentData>) {
  return await updateDocument("users", userId, userData)
}

// Account operations
export async function getUserAccounts(userId: string) {
  return await getDocuments("accounts", [where("userId", "==", userId), orderBy("createdAt", "desc")])
}

export async function createAccount(accountData: DocumentData) {
  return await addDocument("accounts", accountData)
}

export async function updateAccountBalance(accountId: string, newBalance: number) {
  return await updateDocument("accounts", accountId, { balance: newBalance })
}

// Transaction operations
export async function getUserTransactions(userId: string, limitCount = 50) {
  return await getDocuments("transactions", [where("userId", "==", userId), orderBy("date", "desc"), limit(limitCount)])
}

export async function getAccountTransactions(accountId: string, limitCount = 50) {
  return await getDocuments("transactions", [
    where("accountId", "==", accountId),
    orderBy("date", "desc"),
    limit(limitCount),
  ])
}

export async function createTransaction(transactionData: DocumentData) {
  return await addDocument("transactions", transactionData)
}

// Crypto wallet operations
export async function getCryptoWallet(userId: string) {
  return await getDocument("cryptoWallets", userId)
}

export async function createCryptoWallet(userId: string, walletData: DocumentData) {
  return await setDocument("cryptoWallets", userId, walletData)
}

export async function updateCryptoWallet(userId: string, walletData: Partial<DocumentData>) {
  return await updateDocument("cryptoWallets", userId, walletData)
}

// Crypto transaction operations
export async function getCryptoTransactions(userId: string, limitCount = 50) {
  return await getDocuments("cryptoTransactions", [
    where("userId", "==", userId),
    orderBy("timestamp", "desc"),
    limit(limitCount),
  ])
}

export async function createCryptoTransaction(transactionData: DocumentData) {
  return await addDocument("cryptoTransactions", transactionData)
}

// Support ticket operations
export async function getUserSupportTickets(userId: string) {
  return await getDocuments("supportTickets", [where("userId", "==", userId), orderBy("createdAt", "desc")])
}

export async function createSupportTicket(ticketData: DocumentData) {
  return await addDocument("supportTickets", ticketData)
}

export async function updateSupportTicket(ticketId: string, ticketData: Partial<DocumentData>) {
  return await updateDocument("supportTickets", ticketId, ticketData)
}

// Admin operations
export async function getAllUsers(limitCount = 100) {
  return await getDocuments("users", [orderBy("createdAt", "desc"), limit(limitCount)])
}

export async function getAllAccounts(limitCount = 100) {
  return await getDocuments("accounts", [orderBy("createdAt", "desc"), limit(limitCount)])
}

export async function getAllTransactions(limitCount = 100) {
  return await getDocuments("transactions", [orderBy("date", "desc"), limit(limitCount)])
}

export async function getAllSupportTickets(limitCount = 100) {
  return await getDocuments("supportTickets", [orderBy("createdAt", "desc"), limit(limitCount)])
}

// System settings operations
export async function getSystemSettings() {
  return await getDocument("system", "settings")
}

export async function updateSystemSettings(settings: Partial<DocumentData>) {
  return await updateDocument("system", "settings", settings)
}
