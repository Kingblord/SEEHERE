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
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  HeadphonesIcon,
  MessageSquare,
  Search,
  TrendingUp,
  Users,
} from "lucide-react"
import { safeGetDocs } from "@/lib/safe-doc"
import { formatDate, normalizeDate } from "@/lib/admin-helpers"
import { getUserDisplayName, getFallbackDisplayName } from "@/lib/user-utils"

const ITEMS_PER_PAGE = 10

interface TicketRecord {
  id: string
  userId: string
  userName: string
  userEmail: string
  subject: string
  category: string
  message: string
  attachments?: string[]
  status: string
  createdAt: Date | null
  updatedAt: Date | null
}

export default function AdminSupportPage() {
  const [allTickets, setAllTickets] = useState<TicketRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedTicket, setSelectedTicket] = useState<TicketRecord | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [statusUpdateOpen, setStatusUpdateOpen] = useState(false)
  const [replyOpen, setReplyOpen] = useState(false)
  const [actionInProgress, setActionInProgress] = useState(false)
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [newStatus, setNewStatus] = useState("")
  const [replyMessage, setReplyMessage] = useState("")

  const [stats, setStats] = useState({
    totalCount: 0,
    openCount: 0,
    inProgressCount: 0,
    resolvedCount: 0,
    closedCount: 0,
  })

  const categoryLabels: Record<string, string> = {
    account: "Account Issues",
    transfer: "Transfer Problems",
    login: "Login & Security",
    app: "App & Website",
    crypto: "Cryptocurrency",
    other: "Other",
  }

  useEffect(() => {
    let active = true

    async function fetchData() {
      setLoading(true)
      try {
        const [usersSnap, ticketsSnap] = await Promise.all([
          safeGetDocs("users"),
          safeGetDocs("supportTickets"),
        ])

        const usersMap = new Map<string, { name: string; email: string }>()
        usersSnap.forEach((doc: any) => {
          const data = doc.data()
          usersMap.set(doc.id, { name: getUserDisplayName(data), email: data?.email || "" })
        })

        const tickets: TicketRecord[] = []
        ticketsSnap.forEach((doc: any) => {
          const data = doc.data()
          const user =           usersMap.get(data.userId) ||
          { name: getFallbackDisplayName({ userId: data.userId, email: data.userEmail }), email: data.userEmail || "" }

          tickets.push({
            id: doc.id,
            userId: data.userId,
                      userName: user.name,
                      userEmail: user.email || data.userEmail || "",
            subject: data.subject || "No Subject",
            category: data.category || "other",
            message: data.message || "",
            attachments: Array.isArray(data.attachments) ? data.attachments : [],
            status: data.status || "open",
            createdAt: normalizeDate(data.createdAt),
            updatedAt: normalizeDate(data.updatedAt),
          })
        })

        if (!active) return

        const openTickets = tickets.filter((t) => t.status === "open")
        const inProgressTickets = tickets.filter((t) => t.status === "in_progress")
        const resolvedTickets = tickets.filter((t) => t.status === "resolved")
        const closedTickets = tickets.filter((t) => t.status === "closed")

        setStats({
          totalCount: tickets.length,
          openCount: openTickets.length,
          inProgressCount: inProgressTickets.length,
          resolvedCount: resolvedTickets.length,
          closedCount: closedTickets.length,
        })

        tickets.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
        setAllTickets(tickets)
      } catch (error) {
        console.error("Error fetching support tickets:", error)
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
  }, [statusFilter, categoryFilter, searchQuery])

  function getCategoryLabel(category: string) {
    return categoryLabels[category] || category
  }

  function getStatusBadge(status: string) {
    if (status === "open")
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
          <AlertCircle className="mr-1 h-3 w-3" /> Open
        </Badge>
      )
    if (status === "in_progress")
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40">
          <Clock className="mr-1 h-3 w-3" /> In Progress
        </Badge>
      )
    if (status === "resolved")
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
          <Check className="mr-1 h-3 w-3" /> Resolved
        </Badge>
      )
    if (status === "closed")
      return (
        <Badge className="bg-slate-600/40 text-slate-400 border-slate-500/40">
          <Check className="mr-1 h-3 w-3" /> Closed
        </Badge>
      )
    return <Badge variant="secondary">{status}</Badge>
  }

  const filteredTickets = useMemo(() => {
    let result = allTickets

    if (statusFilter !== "all") {
      result = result.filter((t) => t.status === statusFilter)
    }
    if (categoryFilter !== "all") {
      result = result.filter((t) => t.category === categoryFilter)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (t) =>
          t.subject.toLowerCase().includes(q) ||
          t.userEmail.toLowerCase().includes(q) ||
          t.message.toLowerCase().includes(q),
      )
    }
    return result
  }, [allTickets, statusFilter, categoryFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTickets = filteredTickets.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  )

  function openDetail(ticket: TicketRecord) {
    setSelectedTicket(ticket)
    setActionMessage(null)
    setDetailOpen(true)
  }

  function handleStatusUpdateClick() {
    if (!selectedTicket) return
    setNewStatus(selectedTicket.status)
    setActionMessage(null)
    setStatusUpdateOpen(true)
  }

  async function confirmStatusUpdate() {
    if (!selectedTicket || actionInProgress || !newStatus) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { updateDoc, doc } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      await updateDoc(doc(db, "supportTickets", selectedTicket.id), {
        status: newStatus,
        updatedAt: new Date(),
      })

      setSelectedTicket({ ...selectedTicket, status: newStatus })
      setActionMessage({ type: "success", text: "Ticket status updated successfully." })
      setStatusUpdateOpen(false)
      await refreshData()
    } catch (error) {
      console.error("Error updating ticket status:", error)
      setActionMessage({ type: "error", text: "Failed to update ticket status." })
    } finally {
      setActionInProgress(false)
    }
  }

  function handleReplyClick() {
    if (!selectedTicket) return
    setReplyMessage("")
    setActionMessage(null)
    setReplyOpen(true)
  }

  async function confirmReply() {
    if (!selectedTicket || actionInProgress || !replyMessage.trim()) return
    setActionInProgress(true)
    setActionMessage(null)
    try {
      const { addDoc, collection } = await import("firebase/firestore")
      const { db } = await import("@/lib/firebase")

      await addDoc(collection(db, "supportMessages"), {
        userId: selectedTicket.userId,
        text: replyMessage.trim(),
        sender: "agent",
        timestamp: new Date(),
      })

      setActionMessage({ type: "success", text: "Reply sent successfully." })
      setReplyOpen(false)
    } catch (error) {
      console.error("Error sending reply:", error)
      setActionMessage({ type: "error", text: "Failed to send reply." })
    } finally {
      setActionInProgress(false)
    }
  }

  async function refreshData() {
    try {
      const ticketsSnap = await safeGetDocs("supportTickets")
      const ticketMap = new Map<string, any>()
      ticketsSnap.forEach((doc: any) => {
        ticketMap.set(doc.id, { id: doc.id, ...doc.data() })
      })

      const updated = allTickets.map((t) => {
        const fresh = ticketMap.get(t.id)
        if (!fresh) return t
        return {
          ...t,
          status: fresh.status || t.status,
          updatedAt: normalizeDate(fresh.updatedAt),
        }
      })
      setAllTickets(updated)

      const open = updated.filter((t) => t.status === "open")
      const inProgress = updated.filter((t) => t.status === "in_progress")
      const resolved = updated.filter((t) => t.status === "resolved")
      const closed = updated.filter((t) => t.status === "closed")

      setStats({
        totalCount: updated.length,
        openCount: open.length,
        inProgressCount: inProgress.length,
        resolvedCount: resolved.length,
        closedCount: closed.length,
      })
    } catch (error) {
      console.error("Error refreshing tickets:", error)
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
        <h1 className="text-2xl font-bold text-slate-100 md:text-3xl">Support Tickets</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage and respond to customer support tickets.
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
              <TrendingUp className="h-4 w-4 text-amber-400" /> Total Tickets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.totalCount}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.resolvedCount} resolved · {stats.openCount} open
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400" /> Open
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.openCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-red-500 transition-all"
                style={{
                  width: `${stats.totalCount > 0 ? Math.round((stats.openCount / stats.totalCount) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">awaiting first response</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" /> In Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.inProgressCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-amber-500 transition-all"
                style={{
                  width: `${stats.totalCount > 0 ? Math.round((stats.inProgressCount / stats.totalCount) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">being handled</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-400" /> Resolved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl md:text-3xl font-bold text-slate-100">{stats.resolvedCount}</div>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="bg-emerald-500 transition-all"
                style={{
                  width: `${stats.totalCount > 0 ? Math.round((stats.resolvedCount / stats.totalCount) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">{stats.closedCount} closed</p>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filters */}
      <Card className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              type="text"
              placeholder="Search by subject, email, or message..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900/80 border-slate-700/70 pl-9 text-slate-200 placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All Status" },
              { value: "open", label: "Open" },
              { value: "in_progress", label: "In Progress" },
              { value: "resolved", label: "Resolved" },
              { value: "closed", label: "Closed" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  statusFilter === tab.value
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
              { value: "all", label: "All Categories" },
              { value: "account", label: "Account Issues" },
              { value: "transfer", label: "Transfer Problems" },
              { value: "login", label: "Login & Security" },
              { value: "app", label: "App & Website" },
              { value: "crypto", label: "Cryptocurrency" },
              { value: "other", label: "Other" },
            ].map((tab) => (
              <Button
                key={tab.value}
                variant="ghost"
                size="sm"
                onClick={() => setCategoryFilter(tab.value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  categoryFilter === tab.value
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
        Showing {paginatedTickets.length} of {filteredTickets.length} tickets
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {paginatedTickets.length === 0 ? (
          <div className="rounded-lg border border-slate-700/50 bg-slate-800/50 p-8 text-center text-sm text-slate-500">
            No tickets found.
          </div>
        ) : (
          paginatedTickets.map((ticket) => (
            <div
              key={ticket.id}
              onClick={() => openDetail(ticket)}
              className="cursor-pointer rounded-lg border border-slate-700/50 bg-gradient-to-br from-slate-800/90 to-slate-900/90 p-4 transition hover:border-amber-500/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/10">
                    <MessageSquare className="h-5 w-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-100 text-sm line-clamp-1">
                      {ticket.subject}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {getStatusBadge(ticket.status)}
                      <Badge
                        variant="secondary"
                        className="bg-slate-700/50 text-slate-300 border-slate-600/50"
                      >
                        {getCategoryLabel(ticket.category)}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">{formatDate(ticket.createdAt)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700/50 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3" /> {ticket.userEmail}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block bg-gradient-to-br from-slate-800/90 to-slate-900/90 border-slate-700/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-700/50 hover:bg-transparent">
                <TableHead className="text-slate-400">Subject</TableHead>
                <TableHead className="text-slate-400">Category</TableHead>
                <TableHead className="text-slate-400">Status</TableHead>
                <TableHead className="text-slate-400">User</TableHead>
                <TableHead className="text-slate-400">Date</TableHead>
                <TableHead className="text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedTickets.length === 0 ? (
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                    No tickets found.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedTickets.map((ticket) => (
                  <TableRow key={ticket.id} className="border-slate-700/50 hover:bg-slate-800/40">
                    <TableCell>
                      <p className="text-sm text-slate-200 line-clamp-1 max-w-[240px]">
                        {ticket.subject}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className="bg-slate-700/50 text-slate-300 border-slate-600/50"
                      >
                        {getCategoryLabel(ticket.category)}
                      </Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(ticket.status)}</TableCell>
                    <TableCell className="max-w-[180px]">
                      <p className="text-sm text-slate-300 line-clamp-1">{ticket.userEmail}</p>
                    </TableCell>
                    <TableCell className="text-sm text-slate-400">
                      {formatDate(ticket.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openDetail(ticket)}
                        title="View details"
                        className="text-slate-400 hover:text-amber-300"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {filteredTickets.length > 0 && (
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
        size="md"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={<span className="text-lg font-semibold">Ticket Details</span>}
        description={
          <span className="text-slate-400">View and manage support ticket information.</span>
        }
      >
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

          {selectedTicket && (
            <div className="space-y-4">
              {/* Ticket Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Ticket Info
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Subject</p>
                    <p className="mt-0.5 text-slate-200 font-medium">{selectedTicket.subject}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <div className="mt-0.5">{getStatusBadge(selectedTicket.status)}</div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Category</p>
                    <p className="mt-0.5 text-slate-300">{getCategoryLabel(selectedTicket.category)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date</p>
                    <p className="mt-0.5 text-slate-300">{formatDate(selectedTicket.createdAt)}</p>
                  </div>
                </div>
              </div>

              {/* User Info */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  User
                </h3>
                <div className="grid grid-cols-1 gap-3 text-sm">
                  <div>
                                      <p className="text-xs text-slate-500">Name</p>
                                      <p className="mt-0.5 text-slate-300">{selectedTicket.userName}</p>
                  </div>
                  <div>
                                      <p className="text-xs text-slate-500">Email</p>
                                      <p className="mt-0.5 text-slate-300">{selectedTicket.userEmail}</p>
                  </div>
                </div>
              </div>

              {/* Message */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Message
                </h3>
                <div className="whitespace-pre-wrap text-sm text-slate-300">
                  {selectedTicket.message || "—"}
                </div>
                {selectedTicket.attachments && selectedTicket.attachments.length > 0 ? (
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-700/50 pt-3">
                    {selectedTicket.attachments.map((url, index) => (
                      <a
                        key={`${url}-${index}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative aspect-square overflow-hidden rounded-lg border border-slate-700/50 bg-slate-900"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Attachment ${index + 1}`}
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  onClick={handleStatusUpdateClick}
                  disabled={actionInProgress}
                  className="flex-1 bg-amber-600 hover:bg-amber-500 text-white"
                >
                  <Clock className="mr-2 h-4 w-4" />
                  Update Status
                </Button>
                <Button
                  onClick={handleReplyClick}
                  disabled={actionInProgress}
                  variant="outline"
                  className="flex-1 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 hover:text-emerald-200"
                >
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Reply
                </Button>
              </div>
            </div>
          )}
      </AppModal>

      {/* Status Update Dialog */}
      <AppModal
        open={statusUpdateOpen}
        onOpenChange={setStatusUpdateOpen}
        size="xs"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={<span className="text-lg font-semibold">Update Status</span>}
        description={
          <span className="text-slate-400">Change the status of this support ticket.</span>
        }

        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setStatusUpdateOpen(false)}
              className="border-slate-700 text-slate-400 hover:bg-slate-800"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmStatusUpdate}
              disabled={actionInProgress || !newStatus || newStatus === selectedTicket?.status}
              className="bg-amber-600 hover:bg-amber-500 text-white"
            >
              {actionInProgress ? "Updating..." : "Update Status"}
            </Button>
          </>
        }
      >
          <div className="space-y-3">
            {[
              { value: "open", label: "Open" },
              { value: "in_progress", label: "In Progress" },
              { value: "resolved", label: "Resolved" },
              { value: "closed", label: "Closed" },
            ].map((option) => (
              <label
                key={option.value}
                className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition ${
                  newStatus === option.value
                    ? "border-amber-500/40 bg-amber-500/10"
                    : "border-slate-700/50 hover:border-slate-600"
                }`}
              >
                <input
                  type="radio"
                  name="ticketStatus"
                  value={option.value}
                  checked={newStatus === option.value}
                  onChange={() => setNewStatus(option.value)}
                  className="sr-only"
                />
                <div
                  className={`h-4 w-4 rounded-full border-2 ${
                    newStatus === option.value ? "border-amber-400 bg-amber-400/30" : "border-slate-500"
                  }`}
                >
                  {newStatus === option.value && (
                    <div className="h-2 w-2 rounded-full bg-amber-400 m-0.5" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-slate-200 text-sm">{option.label}</p>
                </div>
              </label>
            ))}
          </div>
      </AppModal>

      {/* Reply Dialog */}
      <AppModal
        open={replyOpen}
        onOpenChange={setReplyOpen}
        size="sm"
        className="border-slate-700 bg-slate-900 text-slate-100"
        title={<span className="text-lg font-semibold">Reply to Ticket</span>}
        description={
          <span className="text-slate-400">Send a reply to the customer regarding their support ticket.</span>
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setReplyOpen(false)}
              className="border-slate-700 text-slate-400 hover:bg-slate-800"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmReply}
              disabled={actionInProgress || !replyMessage.trim()}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {actionInProgress ? "Sending..." : "Send Reply"}
            </Button>
          </>
        }
      >
          <div className="space-y-3">
            {selectedTicket && (
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-3">
                <p className="text-xs text-slate-500">Original Subject</p>
                <p className="text-sm text-slate-300 mt-1">{selectedTicket.subject}</p>
              </div>
            )}
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Reply Message</p>
              <Textarea
                rows={5}
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Type your reply..."
                className="bg-slate-900/80 border-slate-700/70 text-slate-200 placeholder:text-slate-500"
              />
            </div>
          </div>
      </AppModal>
    </div>
  )
}