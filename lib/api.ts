import { db } from "@/lib/firebase"
import { collection, query, where, getDocs, orderBy, limit as firestoreLimit } from "firebase/firestore"

// Function to get dashboard data
export async function getDashboardData() {
  try {
    // Mock data for demonstration - in a real app, this would fetch from Firestore
    return {
      totalBalance: 24680.75,
      totalRevenue: 12500,
      newCustomers: 24,
      activeCampaigns: 3,
      websiteTraffic: 1250,
      recentSales: [
        { id: "1", product: "Premium Account", amount: 199, date: "Today" },
        { id: "2", product: "Savings Account", amount: 99, date: "Yesterday" },
        { id: "3", product: "Investment Plan", amount: 499, date: "Jul 12, 2023" },
        { id: "4", product: "Checking Account", amount: 49, date: "Jul 10, 2023" },
      ],
      revenueHistory: [
        { date: "Jan", revenue: 2000 },
        { date: "Feb", revenue: 3500 },
        { date: "Mar", revenue: 3000 },
        { date: "Apr", revenue: 5000 },
        { date: "May", revenue: 4500 },
        { date: "Jun", revenue: 6000 },
        { date: "Jul", revenue: 5500 },
      ],
    }
  } catch (error) {
    console.error("Error fetching dashboard data:", error)
    throw error
  }
}

// Function to get user transactions
export async function getUserTransactions(userId: string, maxResults = 5) {
  try {
    const transactionsRef = collection(db, "transactions")
    const q = query(transactionsRef, where("userId", "==", userId), orderBy("date", "desc"), firestoreLimit(maxResults))

    const querySnapshot = await getDocs(q)
    const transactions = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }))

    return transactions
  } catch (error) {
    console.error("Error fetching user transactions:", error)
    throw error
  }
}

// Function to get user accounts
export async function getUserAccounts(userId: string) {
  try {
    const accountsRef = collection(db, "accounts")
    const q = query(accountsRef, where("userId", "==", userId))

    const querySnapshot = await getDocs(q)
    const accounts = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }))

    return accounts
  } catch (error) {
    console.error("Error fetching user accounts:", error)
    throw error
  }
}
