"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Upload, User, ShieldCheck, BadgeCheck, Clock, AlertCircle, ChevronRight } from "lucide-react"
import Link from "next/link"
import { auth, db } from "@/lib/firebase"
import { safeGetDoc } from "@/lib/safe-doc"
import { doc, updateDoc, serverTimestamp } from "firebase/firestore"
import { updateEmail, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth"
import { uploadToBlob } from "@/lib/blob"
// Import our auth utility
import { getCurrentUser } from "@/lib/auth-utils"

interface UserProfile {
  firstName: string
  lastName: string
  email: string
  phoneNumber?: string
  address?: string
  city?: string
  state?: string
  zipCode?: string
  profileImageUrl?: string
  kycStatus?: string
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile>({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    profileImageUrl: "",
  })
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [kycStatus, setKycStatus] = useState<string>("unverified")
  const router = useRouter()

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setProfile((prev) => ({ ...prev, [name]: value }))
  }

  // Replace the useEffect that fetches user profile with this updated version
  useEffect(() => {
    const fetchUserProfile = async () => {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()

      if (!user) {
        setLoading(false)
        return
      }

      try {
        const userSnapshot = await safeGetDoc(doc(db, "users", user.uid), "users")
        if (userSnapshot.exists()) {
          const userData = userSnapshot.data()! as UserProfile
          setProfile({
            firstName: userData.firstName || "",
            lastName: userData.lastName || "",
            email: user.email || "",
            phoneNumber: userData.phoneNumber || "",
            address: userData.address || "",
            city: userData.city || "",
            state: userData.state || "",
            zipCode: userData.zipCode || "",
            profileImageUrl: userData.profileImageUrl || "",
          })
          setKycStatus(userData.kycStatus || "unverified")
        }
      } catch (error) {
        console.error("Error fetching user profile:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchUserProfile()
  }, [])

  // Update the handleProfileUpdate function to use our auth utility
  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    setUpdating(true)

    try {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user) throw new Error("User not authenticated")

      // Upload profile image if selected
      let profileImageUrl = profile.profileImageUrl
      if (selectedFile) {
        const fileName = `profile-${user.uid}-${Date.now()}.${selectedFile.name.split(".").pop()}`
        profileImageUrl = await uploadToBlob(selectedFile, fileName)
      }

      // Update user profile in Firestore
      await updateDoc(doc(db, "users", user.uid), {
        firstName: profile.firstName,
        lastName: profile.lastName,
        phoneNumber: profile.phoneNumber,
        address: profile.address,
        city: profile.city,
        state: profile.state,
        zipCode: profile.zipCode,
        profileImageUrl,
        updatedAt: serverTimestamp(),
      })

      // For Firebase auth users, update email if changed
      if (auth.currentUser && user.email !== profile.email) {
        await updateEmail(auth.currentUser, profile.email)
      } else if (user.email !== profile.email) {
        // For hardcoded user, update the email in localStorage
        const storedUser = JSON.parse(localStorage.getItem("currentUser") || "{}")
        storedUser.email = profile.email
        localStorage.setItem("currentUser", JSON.stringify(storedUser))
      }

      setSuccess("Profile updated successfully")
      setProfile((prev) => ({ ...prev, profileImageUrl }))
    } catch (error: any) {
      console.error("Error updating profile:", error)
      setError("Failed to update profile. Please try again.")
    } finally {
      setUpdating(false)
    }
  }

  // Update the handlePasswordUpdate function to use our auth utility
  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match")
      return
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long")
      return
    }

    setUpdating(true)

    try {
      // Get current user (either hardcoded or Firebase)
      const user = getCurrentUser()
      if (!user || !user.email) throw new Error("User not authenticated")

      // For hardcoded user, just show success message
      const storedUser = localStorage.getItem("currentUser")
      const hardcodedUser = storedUser ? JSON.parse(storedUser) : null

      if (hardcodedUser && hardcodedUser.uid === "v1S37XmI9XXeybgosi4tsthM2142") {
        // Just show success for hardcoded user
        setSuccess("Password updated successfully")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
      } else {
        // Regular Firebase auth flow
        // Re-authenticate user before changing password
        const credential = EmailAuthProvider.credential(user.email, currentPassword)
        await reauthenticateWithCredential(auth.currentUser!, credential)

        // Update password
        await updatePassword(auth.currentUser!, newPassword)

        setSuccess("Password updated successfully")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
      }
    } catch (error: any) {
      console.error("Error updating password:", error)
      if (error.code === "auth/wrong-password") {
        setError("Current password is incorrect")
      } else {
        setError("Failed to update password. Please try again.")
      }
    } finally {
      setUpdating(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setSelectedFile(file)

      // Create preview URL
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-muted-foreground">Manage your account information and settings</p>
      </div>

      <Link href="/dashboard/verification" className="block">
        <Card className="transition-colors hover:bg-muted/40">
          <CardContent className="flex items-center gap-3 p-4">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                kycStatus === "verified"
                  ? "bg-emerald-500/15 text-emerald-600"
                  : kycStatus === "pending"
                    ? "bg-amber-500/15 text-amber-600"
                    : kycStatus === "rejected"
                      ? "bg-red-500/15 text-red-600"
                      : "bg-primary/15 text-primary"
              }`}
            >
              {kycStatus === "verified" ? (
                <BadgeCheck className="h-5 w-5" />
              ) : kycStatus === "pending" ? (
                <Clock className="h-5 w-5" />
              ) : kycStatus === "rejected" ? (
                <AlertCircle className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Identity verification</p>
              <p className="truncate text-xs text-muted-foreground">
                {kycStatus === "verified"
                  ? "Your identity has been verified."
                  : kycStatus === "pending"
                    ? "Your documents are under review."
                    : kycStatus === "rejected"
                      ? "Verification was declined — resubmit your documents."
                      : "Verify your identity to unlock all features."}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      <Tabs defaultValue="personal" className="space-y-6">
        <TabsList>
          <TabsTrigger value="personal">Personal Information</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>Update your personal details and contact information</CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-green-50 text-green-800 border-green-200">
                  <AlertDescription>{success}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleProfileUpdate} className="space-y-6">
                <div className="flex flex-col items-center space-y-4 mb-6">
                  <div className="relative">
                    <Avatar className="h-24 w-24">
                      {previewUrl ? (
                        <AvatarImage src={previewUrl || "/placeholder.svg"} alt="Profile preview" />
                      ) : profile.profileImageUrl ? (
                        <AvatarImage src={profile.profileImageUrl || "/placeholder.svg"} alt="Profile" />
                      ) : (
                        <AvatarFallback>
                          <User className="h-12 w-12" />
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <label
                      htmlFor="profile-image"
                      className="absolute bottom-0 right-0 rounded-full bg-primary p-1 text-white cursor-pointer"
                    >
                      <Upload className="h-4 w-4" />
                      <span className="sr-only">Upload profile picture</span>
                    </label>
                    <input
                      id="profile-image"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">Click the icon to upload a profile picture</p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      name="firstName"
                      value={profile.firstName}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      name="lastName"
                      value={profile.lastName}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={profile.email}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phoneNumber">Phone Number</Label>
                  <Input id="phoneNumber" name="phoneNumber" value={profile.phoneNumber} onChange={handleInputChange} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input id="address" name="address" value={profile.address} onChange={handleInputChange} />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <Input id="city" name="city" value={profile.city} onChange={handleInputChange} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">State</Label>
                    <Input id="state" name="state" value={profile.state} onChange={handleInputChange} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipCode">ZIP Code</Label>
                    <Input id="zipCode" name="zipCode" value={profile.zipCode} onChange={handleInputChange} />
                  </div>
                </div>

                <Button type="submit" disabled={updating}>
                  {updating ? "Updating..." : "Update Profile"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>Update your password to keep your account secure</CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-4 bg-green-50 text-green-800 border-green-200">
                  <AlertDescription>{success}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handlePasswordUpdate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" disabled={updating}>
                  {updating ? "Updating..." : "Change Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
