"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AppModal } from "@/components/ui/app-shell"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Info,
  Search,
  Send,
  TrendingUp,
  TriangleAlert,
  Users,
  XCircle,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface NotificationRecord {
  id: string
  userId: string
  userName: string
  userEmail: string
  title: string
  message: string
  type: string
  date: Date | null
  read: boolean
}

export default function AdminNotificationsPage() {
  const [allNotifications, setAllNotifications] = useState<NotificationRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [readFilter, setReadFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const [createOpen, setCreateOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedNotification, setSelectedNotification] = useState<NotificationRecord | null>(null)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [newTitle, setNewTitle] = useState("")
  const [newMessage, setNewMessage] = useState("")
  const [newType, setNewType] = useState("info")
  const [sendToAll, setSendToAll] = useState(true)

  // User search for specific-user notification
  const [userSearchQuery, setUserSearchQuery] = useState("")
  const [selectedUserForNotif, setSelectedUserForNotif] = useState<{ id: string; name: string; email: string } | null>(null)
  const [allUsersList, setAllUsersList] = useState<{ id: string; name: string; email: string }[]>([])

  const [stats, setStats] = useState({
    totalCount: 0,
    unreadCount: 0,
    readCount: 0,
    infoCount: 0,
    warningCount: 0,
    successCount: 0,
    errorCount: 0,
  })

  const typeIcons: Record<string, any> = {
    info: Info,
    warning: TriangleAlert,
    success: Check,
    error: XCircle,
  }

  const typeColors: Record<string, string> = {
    info: "text-blue-400",
    warning: "text-amber-400",
    success: "text-emerald-400",
    error: "text-red-400",
  }

  const typeBgColors: Record<string, string> = {
    info: "bg-sky-500/10",
    warning: "bg-amber-500/10",
    success: "bg-emerald-500/10",
    error: "bg-red-500/10",
  }

  const typeBadgeClasses: Record<string, string> = {
    info: "bg-sky-500/20 text-sky-300 border-sky-500/40",
    warning: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    success: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    error: "bg-red-500/20 text-red-300 border-red-500/40",
  }

  const matchedUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase()
    if (!q) return allUsersList.slice(0, 6)
    return allUsersList
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.id.toLowerCase() === q,
      )
      .slice(0, 6)
  }, [userSearchQuery, allUsersList])

  useEffect(() => {
    let active = true

    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, notifSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("notifications"),
        ])

        const usersMap = new Map<string, { name: string; email: string }>()
        const usersList: { id: string; name: string; email: string }[] = []
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          const name = getUserDisplayName(data)
          const email = data?.email || ""
          usersMap.set(doc.id, { name, email })
          usersList.push({ id: doc.id, name, email })
        })
        setAllUsersList(usersList)

        const notifications: NotificationRecord[] = []
        notifSnap.forEach((doc: any) => {
          const data = doc.data()
          const user =
            usersMap.get(data.userId) ||
            { name: getFallbackDisplayName({ userId: data.userId, email: data.userEmail }), email: "" }

          notifications.push({
            id: doc.id,
            userId: data.userId,
                      userName: user.name,
                      userEmail: user.email || "",
            title: data.title || "No Title",
            message: data.message || "",
            type: data.type || "info",
            date: normalizeDate(data.date),
            read: data.read === true,
          })
        })

        if (!active) return

        const unread = notifications.filter((n) => !n.read)
        const read = notifications.filter((n) => n.read)

        setStats({
          totalCount: notifications.length,
          unreadCount: unread.length,
          readCount: read.length,
          infoCount: notifications.filter((n) => n.type === "info").length,
          warningCount: notifications.filter((n) => n.type === "warning").length,
          successCount: notifications.filter((n) => n.type === "success").length,
          errorCount: notifications.filter((n) => n.type === "error").length,
        })

        notifications.sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
        setAllNotifications(notifications)
      } catch (error) {
        console.error("Error fetching notifications:", error)
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchData()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [typeFilter, readFilter, searchQuery])

  function getTypeBadge(type: string) {
    const classes = typeBadgeClasses[type]
    if (classes) {
      return <Badge className={classes}>{type.charAt(0).toUpperCase() + type.slice(1)}</Badge>
    }
    return <Badge variant="secondary">{type}</Badge>
  }

  const filteredNotifications = useMemo(() => {
    let result = allNotifications

    if (typeFilter !== "all") {
      result = result.filter((n) => n.type === typeFilter)
    }
    if (readFilter === "unread") {
      result = result.filter((n) => !n.read)
    } else if (readFilter === "read") {
      result = result.filter((n) => n.read)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.message.toLowerCase().includes(q) ||
          n.userName.toLowerCase().includes(q) ||
          n.userEmail.toLowerCase().includes(q),
      )
    }
    return result
  }, [allNotifications, typeFilter, readFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredNotifications.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedNotifications = filteredNotifications.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  )

  function openDetail(notification: NotificationRecord) {
    setSelectedNotification(notification)
    setActionMessage(null)
    setDetailOpen(true)
  }

  function handleCreateClick() {
    setNewTitle("")
    setNewMessage("")
    setNewType("info")
    setSendToAll(true)
    setUserSearchQuery("")
    setSelectedUserForNotif(null)
    setActionMessage(null)
    setCreateOpen(true)
  }

  async function confirmCreate() {
    if (actionInProgress || !newTitle.trim() || !newMessage.trim()) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { addDoc, collection, getDocs, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      if (sendToAll) {
        // Send to all users
        const usersSnap = await getDocs(collection(db, "users"))
        const promises: Promise<any>[] = []
        usersSnap.forEach((userDoc: any) => {
          const data = userDoc.data() || {}
          promises.push(
            addDoc(collection(db, "notifications"), {
              userId: userDoc.id,
              userName: getUserDisplayName(data),
              userEmail: data?.email || "",
              title: newTitle.trim(),
              message: newMessage.trim(),
              type: newType,
              date: new Date(),
              read: false,
            }),
          )
        })
        await Promise.all(promises)
      } else {
        // Send to a specific user — resolved from the picker, never a raw ID
        if (!selectedUserForNotif) {
          setActionMessage({ type: "error", text: "Please select a recipient." })
          setActionInProgress(false)
          return
        }
        await addDoc(collection(db, "notifications"), {
          userId: selectedUserForNotif.id,
          userName: selectedUserForNotif.name,
          userEmail: selectedUserForNotif.email,
          title: newTitle.trim(),
          message: newMessage.trim(),
          type: newType,
          date: new Date(),
          read: false,
        })
      }

      setActionMessage({ type: "success", text: "Notification sent successfully." })
      setCreateOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error creating notification:", error)
      setActionMessage({ type: "error", text: "Failed to send notification." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
    try {
      const notifSnap = await safeGetDocs("notifications")
      const notifMap = new Map<string, any>()
      notifSnap.forEach((doc: any) => {
        notifMap.set(doc.id, { id: doc.id, ...doc.data() })
      })

      const updated = allNotifications.map((n) => {
        const fresh = notifMap.get(n.id)
        if (!fresh) return n
        return {
          ...n,
          title: fresh.title || n.title,
          message: fresh.message || n.message,
          type: fresh.type || n.type,
          date: normalizeDate(fresh.date),
          read: fresh.read === true,
        }
      })
      setAllNotifications(updated)

      const unread = updated.filter((n) => !n.read)
      const read = updated.filter((n) => n.read)

      setStats({
        totalCount: updated.length,
        unreadCount: unread.length,
        readCount: read.length,
        infoCount: updated.filter((n) => n.type === "info").length,
        warningCount: updated.filter((n) => n.type === "warning").length,
        successCount: updated.filter((n) => n.type === "success").length,
        errorCount: updated.filter((n) => n.type === "error").length,
      })
    } catch (error) {
      console.error("Error refreshing notifications:", error)
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Notifications</h1>
        <p className="mt-1 text-sm text-slate-400">
          View and send system notifications to users.
        </p>
      </div>

      {actionMessage && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            actionMessage.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/40 bg-red-500/10 text-red-300"
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-amber-400" /> Total Sent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalCount}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.readCount} read · {stats.unreadCount} unread
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Bell className="h-4 w-4 text-sky-400" /> Unread
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.unreadCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-sky-500 transition-all"
                style={{
                  width: `${stats.totalCount > 0 ? Math.round((stats.unreadCount / stats.totalCount) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">pending user attention</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-400" /> Read
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.readCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-emerald-500 transition-all"
                style={{
                  width: `${stats.totalCount > 0 ? Math.round((stats.readCount / stats.totalCount) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">acknowledged by users</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Info className="h-4 w-4 text-amber-400" /> Type Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalCount}</div>
            <p className="text-xs text-slate-500 mt-1">
              <span className="text-sky-400">●</span> {stats.infoCount} info
              <span className="text-amber-400"> ●</span> {stats.warningCount} warning
              <span className="text-emerald-400"> ●</span> {stats.successCount} success
              <span className="text-red-400"> ●</span> {stats.errorCount} error
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filters */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                type="text"
                placeholder="Search by title, message, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
              />
            </div>
            <Button
              onClick={handleCreateClick}
              className="bg-amber-600 hover:bg-amber-500 text-white"
            >
              <Send className="mr-2 h-4 w-4" />
              Send Notification
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Types" },
              { value: "info", label: "Info" },
              { value: "warning", label: "Warning" },
              { value: "success", label: "Success" },
              { value: "error", label: "Error" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setTypeFilter(tab.value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  typeFilter === tab.value
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Status" },
              { value: "unread", label: "Unread" },
              { value: "read", label: "Read" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setReadFilter(tab.value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  readFilter === tab.value
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Count summary */}
      <div className="text-sm text-slate-500">
        Showing {paginatedNotifications.length} of {filteredNotifications.length} notifications
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {paginatedNotifications.length === 0 ? (
          <div className="rounded-lg border border-slate-700/50 bg-slate-800/50 p-8 text-center text-sm text-slate-500">
            No notifications found.
          </div>
        ) : (
          paginatedNotifications.map((notification) => {
            const TypeIcon = typeIcons[notification.type] || Info
            return (
              <div
                key={notification.id}
                onClick={() => openDetail(notification)}
                className={`cursor-pointer rounded-lg border border-slate-700/50 bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 transition hover:border-amber-500/40 ${
                  !notification.read ? "border-l-4 border-l-sky-500/60" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full ${typeBgColors[notification.type] || "bg-amber-500/10"}`}>
                      <TypeIcon className={`h-5 w-5 ${typeColors[notification.type] || "text-amber-400"}`} />
                    </div>
                    <div>
                      <p className="font-medium text-slate-100 text-sm line-clamp-1">
                        {notification.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {getTypeBadge(notification.type)}
                        {!notification.read && (
                          <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">
                            Unread
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">{formatDate(notification.date)}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700/50 pt-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                                      <Users className="h-3 w-3" /> {notification.userName}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-700/50 hover:bg-transparent">
                <TableHead className="text-slate-400">Type</TableHead>
                <TableHead className="text-slate-400">Title</TableHead>
                <TableHead className="text-slate-400">Status</TableHead>
                <TableHead className="text-slate-400">User</TableHead>
                <TableHead className="text-slate-400">Date</TableHead>
                <TableHead className="text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedNotifications.length === 0 ? (
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                    No notifications found.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedNotifications.map((notification) => {
                  const TypeIcon = typeIcons[notification.type] || Info
                  return (
                    <TableRow
                      key={notification.id}
                      className={`border-slate-700/50 hover:bg-slate-800/40 ${!notification.read ? "bg-sky-950/5" : ""}`}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={`flex h-8 w-8 items-center justify-center rounded-full ${typeBgColors[notification.type] || "bg-amber-500/10"}`}>
                            <TypeIcon className={`h-4 w-4 ${typeColors[notification.type] || "text-amber-400"}`} />
                          </div>
                          <span className="text-xs text-slate-300 capitalize">
                            {notification.type}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-slate-200 line-clamp-1 max-w-[240px]">
                          {notification.title}
                        </p>
                      </TableCell>
                      <TableCell>
                        {!notification.read ? (
                          <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">Unread</Badge>
                        ) : (
                          <Badge className="bg-slate-600/40 text-slate-400 border-slate-500/40">Read</Badge>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[180px]">
                        <p className="text-sm text-slate-300 line-clamp-1">
                                                  {notification.userName}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-slate-400">
                        {formatDate(notification.date)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDetail(notification)}
                          title="View details"
                          className="text-slate-400 hover:text-amber-300"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {filteredNotifications.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Page {safePage} of {totalPages}</p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="border-slate-700 text-slate-400 hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage >= totalPages}
              className="border-slate-700 text-slate-400 hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <AppModal
        open={detailOpen}
        onOpenChange={(open) => { if (!open) { setDetailOpen(false); setActionMessage(null) } }}
        size="sm"
        className="bg-slate-900 border-slate-700"
        title={<span className="text-slate-100">Notification Details</span>}
        description={<span className="text-slate-400">View notification information.</span>}
      >
          {selectedNotification && (
            <div className="space-y-4">
              {/* Notification Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Notification Info
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Title</p>
                    <p className="mt-0.5 text-slate-200 font-medium">{selectedNotification.title}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Type</p>
                    <div className="mt-0.5">{getTypeBadge(selectedNotification.type)}</div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <div className="mt-0.5">
                      {selectedNotification.read ? (
                        <Badge className="bg-slate-600/40 text-slate-400 border-slate-500/40">Read</Badge>
                      ) : (
                        <Badge className="bg-sky-500/20 text-sky-300 border-sky-500/40">Unread</Badge>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date</p>
                    <p className="mt-0.5 text-slate-300">{formatDate(selectedNotification.date)}</p>
                  </div>
                </div>
              </div>

              {/* User Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Recipient
                </h3>
                <div className="grid grid-cols-1 gap-3 text-sm">
                  <div>
                                    <p className="text-xs text-slate-500">Name</p>
                                    <p className="mt-0.5 text-slate-300">{selectedNotification.userName}</p>
                  </div>
                  <div>
                                    <p className="text-xs text-slate-500">Email</p>
                                    <p className="mt-0.5 text-slate-300">{selectedNotification.userEmail || "Not provided"}</p>
                  </div>
                </div>
              </div>

              {/* Message */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Message
                </h3>
                <div className="whitespace-pre-wrap text-sm text-slate-300">
                  {selectedNotification.message || "—"}
                </div>
              </div>
            </div>
          )}
      </AppModal>

      {/* Create Notification Dialog */}
      <AppModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        size="sm"
        className="bg-slate-900 border-slate-700"
        title={<span className="text-slate-100">Send Notification</span>}
        description={<span className="text-slate-400">Create and send a notification to users.</span>}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCreateOpen(false)}
              className="border-slate-700 text-slate-400 hover:bg-slate-800"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmCreate}
              disabled={
                actionInProgress ||
                !newTitle.trim() ||
                !newMessage.trim() ||
                (!sendToAll && !selectedUserForNotif)
              }
              className="bg-amber-600 hover:bg-amber-500 text-white"
            >
              {actionInProgress ? "Sending..." : "Send Notification"}
            </Button>
          </>
        }
      >
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Title</p>
              <Input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Notification title..."
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Message</p>
              <Textarea
                rows={4}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Notification message..."
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Type</p>
              <div className="flex flex-wrap gap-2">
                {["info", "warning", "success", "error"].map((type) => (
                  <label
                    key={type}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition text-xs ${
                      newType === type
                        ? `bg-amber-500/10 border-amber-500/40`
                        : "border-slate-700/50 hover:border-slate-600"
                    }`}
                  >
                    <input
                      type="radio"
                      name="notifType"
                      value={type}
                      checked={newType === type}
                      onChange={() => setNewType(type)}
                      className="sr-only"
                    />
                    <span className={typeColors[type] || "text-slate-300"}>{type.charAt(0).toUpperCase() + type.slice(1)}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Recipient</p>
              <div className="flex flex-wrap gap-2">
                <label
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition text-xs ${
                    sendToAll
                      ? "bg-amber-500/10 border-amber-500/40"
                      : "border-slate-700/50 hover:border-slate-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="recipientType"
                    value="all"
                    checked={sendToAll}
                    onChange={() => setSendToAll(true)}
                    className="sr-only"
                  />
                  <span className="text-slate-300">All Users</span>
                </label>
                <label
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition text-xs ${
                    !sendToAll
                      ? "bg-amber-500/10 border-amber-500/40"
                      : "border-slate-700/50 hover:border-slate-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="recipientType"
                    value="specific"
                    checked={!sendToAll}
                    onChange={() => setSendToAll(false)}
                    className="sr-only"
                  />
                  <span className="text-slate-300">Specific User</span>
                </label>
              </div>
              {!sendToAll && (
                <div className="mt-2 space-y-2">
                  {selectedUserForNotif ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-100">
                          {selectedUserForNotif.name}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          {selectedUserForNotif.email || "No email on file"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedUserForNotif(null)
                          setUserSearchQuery("")
                        }}
                        className="shrink-0 text-slate-400 hover:text-slate-200"
                      >
                        Change
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <Input
                          type="text"
                          value={userSearchQuery}
                          onChange={(e) => setUserSearchQuery(e.target.value)}
                          placeholder="Search user by name or email..."
                          className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
                        />
                      </div>
                      <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-700/50 divide-y divide-slate-800">
                        {matchedUsers.length === 0 ? (
                          <p className="px-3 py-3 text-xs text-slate-500">No matching users found.</p>
                        ) : (
                          matchedUsers.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setSelectedUserForNotif(u)
                                setUserSearchQuery("")
                              }}
                              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition hover:bg-slate-800/60"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm text-slate-200">{u.name}</p>
                                <p className="truncate text-xs text-slate-500">
                                  {u.email || "No email on file"}
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-slate-600" />
                            </button>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
      </AppModal>
    </div>
  )
}