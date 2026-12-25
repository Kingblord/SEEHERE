# CapitalBridge Bank — Current State Documentation

> **Generated**: Comprehensive system audit of the CapitalBridge Bank (previously "Alpha Bank") Next.js banking application.
> **Total Files**: ~167
> **Last Updated**: This document

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [Dual CSS Architecture](#3-dual-css-architecture)
4. [Design System & Brand Identity](#4-design-system--brand-identity)
5. [Authentication System](#5-authentication-system)
6. [Routing Structure](#6-routing-structure)
7. [Firebase Data Model](#7-firebase-data-model)
8. [Public Pages](#8-public-pages)
9. [Dashboard (User Area)](#9-dashboard-user-area)
10. [Admin Panel](#10-admin-panel)
11. [Crypto Feature](#11-crypto-feature)
12. [Notification System](#12-notification-system)
13. [Email System](#13-email-system)
14. [Live Chat / Support](#14-live-chat--support)
15. [Component Library (shadcn/ui)](#15-component-library-shadcnui)
16. [Custom Components](#16-custom-components)
17. [API Routes](#17-api-routes)
18. [Known Issues & Technical Debt](#18-known-issues--technical-debt)

---

## 1. Project Overview

**CapitalBridge Bank** is a full-featured online banking application built with Next.js. It provides both a public-facing website (marketing pages, login, registration) and a private dashboard for users to manage accounts, transfers, transactions, crypto wallets, and support tickets. An admin panel provides full system management.

The application uses a **masculine / military-themed brand identity** ("CapitalBridge Bank Dominates Finance") with an amber/gold color scheme and dark slate backgrounds. Originally called "Alpha Bank," remnants of this name still exist in some components.

---

## 2. Tech Stack

| Category | Technology | Version |
|---|---|---|
| **Framework** | Next.js | 16.2.0 |
| **React** | React | 19 |
| **Package Manager** | pnpm | 12.3.4 |
| **CSS Framework** | Tailwind CSS | 3.4.17 |
| **UI Library** | shadcn/ui | 4.11.0 (New York style) |
| **UI Primitives** | 29× @radix-ui/react-* packages | Latest |
| **Authentication** | Firebase Auth (email/password) | Latest |
| **Database** | Cloud Firestore | Latest |
| **Storage** | Firebase Storage + Vercel Blob | Latest |
| **Forms** | react-hook-form + zod | Latest |
| **Charts** | recharts | 2.15.4 |
| **Icons** | lucide-react | 0.454.0 |
| **Theme** | next-themes | 0.4.6 |
| **Carousel** | embla-carousel-react | 8.5.1 |
| **Date Pickers** | react-day-picker | 9.8.0 |
| **Email** | nodemailer | Latest |
| **Live Chat** | Smartsupp | — |
| **Toast/Sonner** | sonner | 1.7.4 |
| **OTP Input** | input-otp | 1.4.1 |
| **Canvas/Images** | html2canvas | Latest |

---

## 3. Dual CSS Architecture

The project has **two separate CSS files** with overlapping but different design tokens:

### 3a. Primary: `app/globals.css` (400 lines — ACTIVE/MOST USED)

**Color Tokens (HSL):**
- `--primary: 43 96% 56%` — Amber/gold
- `--ring: 43 96% 56%` — Amber focus ring
- `--radius: 0.75rem` — Large rounded corners
- Backgrounds: Slate-based (222.2 84% range)
- Chart colors include amber shades (chart-4: 43 74% 66%)

**Custom Classes:**
- `.glass` / `.glass-card` — backdrop-blur-xl with semi-transparent backgrounds
- `.enhanced-card` — Gradient white-to-slate with subtle border/shadow
- `.gradient-primary` — amber-400 → yellow-500 → amber-600
- `.gradient-secondary` — slate-600 → slate-700 → slate-800
- `.gradient-success` — emerald-400 → green-500 → emerald-600
- `.gradient-danger` — red-400 → red-500 → red-600
- `.btn-primary` — Amber gradient button with hover:scale-105 and glow shadow
- `.btn-secondary` — Slate gradient button
- `.nav-item` — Rounded-xl nav links with amber gradient active state + left border indicator
- `.form-input` — Glass-styled inputs with amber focus ring
- `.enhanced-table` / `.table-header` / `.table-row` — Glass table styling

**Custom Animations:**
- `slideInUp` — 30px translateY, 0.6s ease-out
- `slideInRight` — 30px translateX, 0.6s ease-out
- `fadeInScale` — scale(0.95) to scale(1), 0.5s ease-out
- `pulse-glow` — Amber box-shadow pulse, 2s infinite
- `float` — Y-axis hover, 3s infinite
- `shimmer` — Gradient shimmer for skeletons

**Body Background:**
- Light: `from-slate-50 via-white to-blue-50`
- Dark: `from-slate-900 via-slate-800 to-slate-900`

### 3b. Secondary: `styles/globals.css` (200 lines — LESS USED)

- Neutral gray colors (0 0% range)
- `--sidebar-*` CSS variables for sidebar theming
- Dark mode uses indigo/blue primary tones
- `--radius: 0.5rem` — Smaller radius than primary
- Font family references `--font-geist-sans` and `--font-geist-mono`

### 3c. Tailwind Config (`tailwind.config.ts`)

- Custom `borderRadius` (extends shadcn defaults)
- Custom keyframes for `accordion-up` / `accordion-down`
- Custom `height` values for sidebar
- shadcn-compatible CSS variable theme resolution

---

## 4. Design System & Brand Identity

### Brand Voice
- **Masculine / Military**: "CapitalBridge Bank Dominates Finance", "Fortress Security", "Tactical Analytics", "Lightning Strikes", "Mobile Command", "Threat Elimination"
- **Elite language**: "Elite Support", "Alpha Leaders", "Champion Rating"
- **Trust-focused**: "100K+ Alpha Leaders", "99.9% Fortress Uptime"

### Color Palette
- **Primary**: Amber/Gold (#amber-400 to #amber-600 gradients)
- **Backgrounds**: Dark slates for dashboard/admin, light slate gradient for public
- **Success**: Emerald/Green gradients
- **Danger**: Red/Rose gradients
- **Glow effects**: `shadow-glow` with amber-500/30

### Glass Morphism
Widely used across the app via `.glass`, `.glass-card`, `.enhanced-card` classes — `backdrop-blur-xl` with semi-transparent backgrounds and subtle borders.

### Typography
- Inter font (loaded in root layout)
- Bold tracking-tight headings
- Monospace for addresses and codes
- Gradient text (bg-clip-text) on key amounts

### Responsive Strategy
- Mobile hamburger menus (Sheet component)
- Responsive grid layouts
- Custom `.mobile-padding` and `.mobile-text` utilities
- Sidebar collapses to sheet on mobile

---

## 5. Authentication System

### 5a. Firebase Auth
- Email/password authentication
- `onAuthStateChanged` listener in `FirebaseProvider` context
- Routes protected by checking `isAuthenticated()` + `onAuthStateChanged`

### 5b. Hardcoded Fallback User (`lib/auth-utils.ts`)
- **Email**: fanxiaofu0@gmail.com
- **Password**: Xiaofu1122
- **UID**: v1S37XmI9XXeybgosi4tsthM2142
- Stored in localStorage under key `"hardcodedUser"`
- Functions: `getCurrentUser()`, `isAuthenticated()`, `isHardcodedUser()`, `signOut()`
- Used extensively as fallback when Firebase Auth user is null

### 5c. Admin Authentication (`lib/admin-auth.ts`)
- Admin email detection: `admin@capitalbridge.com`
- localStorage key: `"adminAuthenticated"`
- Firestore field: `user.isAdmin`
- Functions: `checkAdminStatus()`, `verifyAdminAccess()`, `hasAdminAccess()`

### 5d. Auth Flow
1. Login page → Firebase `signInWithEmailAndPassword`
2. On success → `onAuthStateChanged` triggers
3. `FirebaseProvider` fetches user document from Firestore
4. Admin users → redirect to `/admin`
5. Regular users → redirect to `/dashboard`
6. Disabled accounts → redirect to `/disabled-account`
7. Logout → localStorage cleared → redirect to `/login`

### 5e. Account Disabled Detection
- Checked in `FirebaseProvider` context
- Also checked in `dashboard/layout.tsx`
- Redirects to `/disabled-account` page
- Detection based on email containing "disabled" or `isDisabled` flag

---

## 6. Routing Structure

### Public Routes
| Path | Page | Description |
|---|---|---|
| `/` | `app/page.tsx` | Landing page with Hero, Features, Testimonials, Footer |
| `/login` | `app/login/page.tsx` | Login with admin detection |
| `/register` | `app/register/page.tsx` | Registration with account creation |
| `/forgot-password` | `app/forgot-password/page.tsx` | Password reset via email |
| `/about` | `app/about/page.tsx` | About page |
| `/contact` | `app/contact/page.tsx` | Contact page |
| `/privacy` | `app/privacy/page.tsx` | Privacy policy |
| `/terms` | `app/terms/page.tsx` | Terms & conditions |
| `/security` | `app/security/page.tsx` | Security info |
| `/learn-more` | `app/learn-more/page.tsx` | Learn more page |
| `/disabled-account` | `app/disabled-account/page.tsx` | Disabled account notice |
| `/setup` | `app/setup/page.tsx` | Firebase env setup guide |

### Dashboard Routes (`/dashboard/*`)
| Path | Page | Description |
|---|---|---|
| `/dashboard` | Overview | Greeting, balance, stats, accounts, transactions, quick transfer |
| `/dashboard/accounts` | Account list | All user accounts with tabs |
| `/dashboard/accounts/[id]` | Account detail | Single account with transactions |
| `/dashboard/transfers` | Transfers | Internal + international transfers |
| `/dashboard/transactions` | Transactions | Searchable/filterable transaction list |
| `/dashboard/crypto` | Crypto | Wallet management, send/receive/exchange |
| `/dashboard/statements` | Statements | Statement generation & download |
| `/dashboard/profile` | Profile | User profile editing |
| `/dashboard/settings` | Settings | 12 user settings |
| `/dashboard/support` | Support | Ticket creation + FAQ |
| `/dashboard/support/chat` | Chat | Real-time support chat |

### Admin Routes (`/admin/*`)
| Path | Page | Description |
|---|---|---|
| `/admin` | Dashboard | Stats, recent users/transactions |
| `/admin/users` | Users | User management (CRUD, block, admin toggle) |
| `/admin/accounts` | Accounts | Account management |
| `/admin/transactions` | Transactions | Transaction management (approve/freeze) |
| `/admin/transfers` | Transfers | Transfer oversight |
| `/admin/receipts` | Receipts | Receipt generation |
| `/admin/crypto` | Crypto | All wallets overview |
| `/admin/support` | Support | Support ticket management |
| `/admin/notifications` | Notifications | Send individual/broadcast notifications |
| `/admin/email-test` | Email Test | SMTP connection test & test emails |
| `/admin/settings` | System Settings | Interest rates, fees, limits, features |

---

## 7. Firebase Data Model

### Firestore Collections

#### `users/{userId}`
| Field | Type | Description |
|---|---|---|
| firstName, lastName | string | User's name |
| email | string | Email address |
| phone, address, city, state, zipCode | string | Contact info |
| profileImageUrl | string | Profile image (Vercel Blob URL) |
| isAdmin | boolean | Admin flag |
| isBlocked | boolean | Blocked flag |
| isDisabled | boolean | Disabled account flag |
| createdAt | Timestamp | Creation date |
| settings | Map | User preferences object (see settings) |

#### `accounts/{accountId}`
| Field | Type | Description |
|---|---|---|
| userId | string | Owner's UID |
| accountType | string | "checking" or "savings" |
| accountNumber | string | Bank account number |
| balance | number | Current balance |
| currency | string | Account currency (default: EUR) |
| isActive | boolean | Active status |
| isFrozen | boolean | Frozen status |
| createdAt | Timestamp | Creation date |

#### `transactions/{transactionId}`
| Field | Type | Description |
|---|---|---|
| userId | string | Owner's UID |
| accountId | string | Source/destination account ID |
| type | string | "deposit", "withdrawal", "transfer" |
| amount | number | Transaction amount |
| currency | string | Transaction currency |
| description | string | Transaction description |
| status | string | "pending", "completed", "failed", "frozen" |
| date | Timestamp | Transaction date |
| *International fields* | | recipientName, recipientAccount, recipientBank, recipientSWIFT, recipientAddress, purposeOfTransfer, isInternational, feeAmount |

#### `cryptoWallets/{userId}`
| Field | Type | Description |
|---|---|---|
| userId | string | Owner's UID |
| createdAt | Timestamp | Creation date |
| btc | Map | { balance: number, address: string } |
| eth | Map | { balance: number, address: string } |
| bnb | Map | { balance: number, address: string } |
| usdt | Map | { balance: number, address: string } |
| dhn | Map | { balance: number, address: string } |

#### `cryptoTransactions/{transactionId}`
| Field | Type | Description |
|---|---|---|
| userId | string | Owner's UID |
| type | string | "send", "receive", "exchange" |
| token | string | "BTC", "ETH", etc. |
| amount | number | Token amount |
| toAddress | string | Destination address (sends) |
| fromToken/toToken | string | Exchange pairs |
| status | string | "pending", "completed", "failed" |
| date | Timestamp | Transaction date |
| feeAmount, feeToken | number, string | Fee details |
| amountInUsd | number | USD equivalent |

#### `notifications/{notificationId}`
| Field | Type | Description |
|---|---|---|
| userId | string | Target user |
| type | string | "info", "warning", "success", "error" |
| title | string | Notification title |
| message | string | Notification body |
| read | boolean | Read status |
| createdAt | Timestamp | Creation date |

#### `supportMessages/{messageId}`
| Field | Type | Description |
|---|---|---|
| userId | string | User who sent/received |
| text | string | Message content |
| sender | string | "user" or "agent" |
| read | boolean | Read status |
| timestamp | Timestamp | Message time |

#### `supportTickets/{ticketId}`
| Field | Type | Description |
|---|---|---|
| userId | string | Ticket creator |
| subject | string | Ticket subject |
| category | string | Category (Account/Transfer/etc.) |
| message | string | Initial message |
| status | string | "open", "closed" |
| createdAt | Timestamp | Creation date |

#### `statements/{statementId}`
| Field | Type | Description |
|---|---|---|
| accountId | string | Account reference |
| userId | string | Owner |
| month, year | string | Statement period |
| fileName | string | PDF filename |
| downloadUrl | string | PDF download URL |
| createdAt | Timestamp | Creation date |

#### `emailQueue/{emailId}`
| Field | Type | Description |
|---|---|---|
| to | string | Recipient email |
| subject | string | Email subject |
| html | string | HTML content |
| type | string | Email type identifier |
| sent | boolean | Sent status |
| createdAt | Timestamp | Queued at |

#### `system/settings`
| Field | Type | Description |
|---|---|---|
| interestRates | Map | { savings: number, checking: number } |
| fees | Map | { transferFee, withdrawalFee, inactivityFee } |
| limits | Map | { dailyTransferLimit, dailyWithdrawalLimit, minimumBalance } |
| features | Map | { allowNewRegistrations, allowTransfers, maintenanceMode, enableNotifications } |

### Firestore Security Rules
- Role-based access: owner vs admin
- Users can read/update own data
- Admins can read/write all data
- Creates require authentication
- Deletes restricted to admins
- Helper functions: `isAuthenticated()`, `isOwner(userId)`, `isAdmin()`

---

## 8. Public Pages

### Landing Page (`/`)
- **MainNav**: Responsive nav with logo, Features/Testimonials/About/Contact links, Login (ghost) + Register (primary) buttons
- **HeroSection**: Dark theme, SVG liquid wave animations, metallic bubbles, scroll parallax, "CAPITALBRIDGE BANK DOMINATES FINANCE" headline, CTA buttons, trust badges, portfolio preview ($847,250.00 +24.7%)
- **FeatureSection**: 6 military-themed features with gradient icon containers, hover effects
- **TestimonialSection**: 3 testimonials with diamond star ratings, stats bar
- **Footer**: 4-column footer with bank info, regulators, links

### Login (`/login`)
- Dark gradient background
- Logo link to home
- Glass Card with email/password inputs
- Show/hide password toggle
- Forgot password link
- Error alert display
- Admin detection (admin@capitalbridge.com → localStorage + /admin redirect)

### Register (`/register`)
- Dark theme matching login
- First name, last name, email, password, confirm password
- Creates Firebase Auth user
- Creates Firestore user document
- Creates default checking + savings accounts ($0 balance)
- Creates crypto wallet ($0)
- Creates welcome notification

### Other Public Pages
- `/forgot-password` — Firebase `sendPasswordResetEmail`
- `/setup` — Environment configuration guide (Firebase env vars)
- `/disabled-account` — Disabled account notice with auto-open Smartsupp chat
- `/about`, `/contact`, `/privacy`, `/terms`, `/security`, `/learn-more` — Static content pages using `public-page-shell.tsx`

---

## 9. Dashboard (User Area)

### Layout (`/dashboard/layout.tsx`)
- Auth check via `isAuthenticated()` + `onAuthStateChanged`
- Disabled account detection (email includes "disabled")
- 220px sidebar / 240px expanded sidebar grid layout
- DashboardNav (sidebar) + DashboardHeader (mobile sheet + top bar)
- Spinner loading state

### DashboardNav (Sidebar)
- 9 items: Dashboard, Accounts, Transfers, Transactions, Crypto, Statements, Profile, Settings, Support
- Active state: amber gradient + pulse glow + left border indicator
- Uses `usePathname()` for active detection

### DashboardHeader (Top Bar)
- Mobile hamburger (Sheet with navigation)
- Logo link
- NotificationsDropdown (bell with unread count)
- User avatar dropdown (Profile, Settings, Sign Out)
- Uses `getCurrentUser()` + `signOut()` from auth-utils

### Dashboard Overview (`/dashboard`)
- Time-based greeting ("Good morning/afternoon/evening")
- 4 stat cards: Total Balance, Total Income, Total Expenses, Active Accounts
- NotificationPermissionPrompt (browser notifications)
- Tabs: Overview / Analytics
- Account cards grid (AccountCard components)
- RecentTransactions (last 5)
- QuickTransfer
- EUR currency conversion for display

### Accounts (`/dashboard/accounts`)
- Tabs: All / Checking / Savings
- Account cards with masked numbers (•••• last-4)
- Color-coded (checking=blue, savings=green)
- Balance show/hide toggle
- View Details + Transfer buttons
- "New Account" button

### Account Detail (`/dashboard/accounts/[id]`)
- Back button, account type heading
- Balance, account number, copy to clipboard
- Transfer Money + Statements buttons
- Recent transactions (10, with Firestore index fallback)
- Ownership verification

### Transfers (`/dashboard/transfers`)
- Source account selector (dropdown)
- Destination account selector (internal dropdown)
- OR International fields (recipient name, account, bank, SWIFT, address, purpose, currency)
- Amount input with description
- ALL transfers set to "pending" status
- International transfers: $25 fee, frozen detection
- TransferSupportButton for frozen transfers
- Notification: "awaiting approval"

### Transactions (`/dashboard/transactions`)
- Search input
- Type filter: All / Deposits / Withdrawals
- Table: Type icon, Description, Date, Status Badge, Amount (colored)
- Fallback query for missing Firestore indexes

### Profile (`/dashboard/profile`)
- Editable fields: firstName, lastName, email, phone, address, city, state, zipCode, profileImageUrl
- Firebase `updateDoc` + `updateEmail` + `updatePassword`
- Reauthentication required for email/password changes
- Vercel Blob upload for profile images
- Hardcoded user fallback

### Settings (`/dashboard/settings`)
12 settings saved to Firestore `user.settings`:
1. emailNotifications (boolean)
2. smsNotifications (boolean)
3. marketingEmails (boolean)
4. twoFactorAuth (boolean)
5. loginAlerts (boolean)
6. darkMode (boolean) — connected to next-themes
7. currency (select: EUR/USD/GBP/CHF/CAD/AUD/JPY)
8. language (select: English/Bulgarian)
9. timezone (select: 5 options)
10. dateFormat (select: 3 formats)
11. compactMode (boolean)
12. showBalances (boolean)

### Statements (`/dashboard/statements`)
- Account selector dropdown
- Year selector (5 years)
- Month grid display
- Statement generation (simulated 2s delay)
- Success/error alerts
- Account type labels + masked numbers

### Support (`/dashboard/support`)
- Ticket creation form: subject, category (6 options), message
- Writes to `supportTickets` collection
- FAQ accordion (6 items: fees, password reset, new account, transfers, crypto, security)
- Link to live chat at `/dashboard/support/chat`

### Support Chat (`/dashboard/support/chat`)
- Real-time chat via Firestore `onSnapshot`
- Frozen transfer context from URL param (`?transferId=`)
- Auto-sends message if transfer context detected
- Keyword-based auto-responses (frozen/transfer, password, account, fees)
- Agent typing simulation (2s delay)
- Welcome message on first visit
- Scroll-to-bottom behavior

---

## 10. Admin Panel

### Layout (`/admin/layout.tsx`)
- Admin auth check via `adminAuthenticated` localStorage key
- AdminHeader + AdminNav + main content
- Dark gradient background (slate-900 to slate-800)

### AdminHeader
- Logo + "Admin" badge
- Mobile sheet navigation
- Exit Admin button
- User dropdown: "Exit Admin Mode" + "Log out"

### AdminNav (Sidebar)
- 11 routes: Dashboard, Users, Accounts, Transactions, Transfers, Receipts, Crypto, Support, Notifications, Email Test, Settings
- Active detection via `usePathname()`

### Admin Dashboard (`/admin`)
- 4 stat cards: Total Users, Total Accounts, Total Transactions, Total Balance
- Tabs: Overview / Users / Transactions
- Recent users list
- Recent transactions list
- Firestore index fallback for queries

### Users (`/admin/users`)
- Searchable user table
- Actions: toggle admin, toggle block, toggle disable, delete user
- Delete cascades to user's accounts
- Loading spinner
- "Add User" button

### Transactions (`/admin/transactions`)
- Searchable transaction table
- Filter by type (deposit/withdrawal/transfer) and status (pending/completed/failed)
- Status update: approve, freeze, complete
- Freeze dialog with instructions + fee
- User name lookup per transaction
- Firestore index fallback

### Accounts (`/admin/accounts`)
- Searchable account table
- Toggle active / frozen
- User name lookup per account
- "Create Account" button

### Transfers (`/admin/transfers`)
- Filtered from transactions collection (type="transfer")
- Freeze dialog with instructions + fee amount
- International transfer detection
- User name lookup

### Receipts (`/admin/receipts`)
- Two tabs: Select Transaction / Manual Entry
- TransactionReceipt component display
- User name lookups
- Status icons (CheckCircle green, Clock yellow, AlertCircle red)
- Download as PNG via html2canvas
- Copy to clipboard
- Share via Web Share API

### Support (`/admin/support`)
- Support conversation list grouped by userId
- Tabs: All / Unread
- Search functionality
- Unread badge count
- User name lookup

### Notifications (`/admin/notifications`)
- Individual notification: user selector, type (info/warning/success/error), title, message
- Broadcast notification: sends to ALL users
- Both write to Firestore `notifications` collection

### Crypto (`/admin/crypto`)
- Crypto wallet table
- 4 tokens: BTC, ETH, USDT, DHN with balances + USD values
- Total portfolio value calculation
- Search by user
- Hardcoded prices (BTC: $55,000, ETH: $3,200, USDT: $1, DHN: $2.58)

### Email Test (`/admin/email-test`)
- Connection test tab: tests SMTP connection via API
- Send test email tab: to/subject/content inputs
- Configuration tab
- Status alerts for success/error

### System Settings (`/admin/settings`)
- Interest Rates: savings (default 1%), checking (default 0.1%)
- Fees: transfer fee ($0), withdrawal fee ($0), inactivity fee ($5)
- Limits: daily transfer ($10K), daily withdrawal ($5K), minimum balance ($0)
- Features: allow new registrations, allow transfers, maintenance mode, enable notifications
- Saves to Firestore `system/settings` document
- Amber-themed dark cards with gradient backgrounds

---

## 11. Crypto Feature

### Wallet Structure
- 5 supported tokens: BTC, ETH, BNB, USDT, DHN
- Wallet stored as a single document per user in `cryptoWallets/{userId}`
- Each token has `{ balance: number, address: string }`

### TokenCard Component
- Card with token logo, name, price, balance, USD value
- Hover:scale-105 effect
- Glass morphism background
- 3 action buttons: Receive, Send, Exchange

### Create Wallet
- Dialog with info box (amber warnings)
- Generates addresses for all 5 tokens
- Uses `generateWalletAddress()` from crypto-api
- Zero balance on creation

### Receive
- Dialog showing token's wallet address
- Copy to clipboard button
- Confirmation text after copy

### Send
- Zod-validated form (address, amount, fee token)
- Dynamic fee calculation (0.09% of transaction value)
- Fee token selection: ETH or BNB (radio group)
- USD amount display
- Insufficient balance checks
- Firestore update + transaction record
- Email alert via `sendCryptoTransactionAlert`

### Exchange
- AlertDialog-based
- From/To token selectors
- Email alert on successful exchange
- Uses `useFirebase()` context

### Price Fetching
- CoinGecko API (`api.coingecko.com/api/v3/simple/price`)
- Fallback prices when API fails
- Manual refresh button
- 5 CoinGecko IDs: bitcoin, ethereum, tether, dhn-token, binancecoin

### Crypto API (`lib/crypto/crypto-api.ts`)
- `fetchCryptoPrices(ids)` — CoinGecko with fallbacks
- `generateWalletAddress(symbol)` — Mock address generation (prefix + random hex)
- `calculateTransactionFee(amountInUsd)` — 0.09% fee
- `calculateExchangeFee(amountInUsd)` — 0.5% fee
- `getCurrentPrices()` — Static hardcoded prices

### Crypto Logos (`lib/crypto/crypto-logos.ts`)
- Local image paths: `/images/crypto/{symbol}.png`
- `preloadCryptoLogos()` — Preloads all 5 logos
- `getRealTimeCryptoLogo()` — CoinGecko API with local fallback

---

## 12. Notification System

### In-App Notifications
- Firestore `notifications` collection
- Real-time listener via `onSnapshot`
- Color-coded: info (blue), warning (yellow), success (green), error (red)
- Mark all as read functionality
- Manual sort by date (newest first)
- Displayed in `NotificationsDropdown` (bell icon + unread badge)

### Browser Notifications (`lib/notifications.ts`)
- `requestNotificationPermission()` — Wraps Notification API
- `showNotification(title, options)` — Sends browser notification
- `areNotificationsSupported()` — Feature detection
- `NotificationPermissionPrompt` component on dashboard overview

### Broadcast vs Individual
- Admin can send to specific user or broadcast to ALL users
- Both use same `notifications` collection
- Broadcast writes one document per user

---

## 13. Email System

### Client-Side (`lib/email-service.ts`)
- `sendLoginAlert(userEmail, userId, ip, location, timestamp)` — Login notifications
- `sendCryptoTransactionAlert(userEmail, userId, transactionDetails)` — Crypto alerts
- `sendTransactionAlert(userEmail, userId, transactionDetails)` — Transaction alerts
- Writes to Firestore `emailQueue` collection
- Purple gradient HTML email templates (login_alert, crypto_transaction_alert, default)

### Server-Side (`lib/nodemailer-service.ts`)
- `createTransporter()` — SMTP from env vars (EMAIL_HOST, PORT, USER, PASS)
- `testEmailConnection()` — SMTP connection test
- `sendTestEmail(to, subject, content)` — Send test
- `sendLoginAlertEmail(to, userData)` — Login alert email
- `sendTransactionAlertEmail(to, transactionData)` — Transaction alert
- `sendAccountDisabledEmail(to, userData)` — Disabled account notice
- Purple gradient HTML templates with bank branding

### API Routes (`/api/admin/email/`)
- `POST /api/admin/email/test-connection` — Tests SMTP
- `POST /api/admin/email/send-test` — Sends test email
- Both use Next.js Route Handlers

---

## 14. Live Chat / Support

### Smartsupp Integration
- Widget key: `0324f53ccc4c49a6a136cdca7865b1aae7eb74d8`
- Injected in root layout via `<script>` tag (afterInteractive)

### SmartsuppService (`lib/smartsupp-service.ts`)
- Singleton pattern
- `waitForSmartsupp()` — Polling-based load detection
- `openChat(context)` — Opens with user info, tags, attributes
- `sendMessage(message)`, `closeChat()`, `hideWidget()`, `showWidget()`
- Supports setting user info, tags, attributes

### useSmartsupp Hook (`hooks/use-smartsupp.ts`)
- Wraps SmartsuppService for React components
- Options: autoOpen, context (message, tags, attributes), delay
- Methods: openChat, closeChat, hideWidget, showWidget

### Components Using Smartsupp
- `support-button.tsx` — Generic support button with configurable message
- `transfer-support-button.tsx` — Contextual frozen transfer support
- `ErrorBoundary` — Auto-opens Smartsupp on critical errors
- `DisabledAccountPage` — Auto-opens Smartsupp with disabled account context
- `dashboard/support/chat/page.tsx` — Firestore-based chat with keyword responses

---

## 15. Component Library (shadcn/ui)

The project uses shadcn/ui "New York" style with 29+ Radix UI primitives:

| Component | Package | Key Features |
|---|---|---|
| Button | @radix-ui/react-slot | Multiple variants, sizes, asChild |
| Card | — | Header, Content, Footer, Title, Description |
| Dialog | @radix-ui/react-dialog | Modal with overlay, controlled open |
| AlertDialog | @radix-ui/react-alert-dialog | Confirmation dialogs |
| DropdownMenu | @radix-ui/react-dropdown-menu | Cascading menus |
| Sheet | @radix-ui/react-dialog | Slide-in panels (mobile nav) |
| Tabs | @radix-ui/react-tabs | Tabbed interfaces |
| Select | @radix-ui/react-select | Native-like select |
| Input | — | Styled text inputs |
| Textarea | — | Styled text areas |
| Label | @radix-ui/react-label | Form labels |
| Switch | @radix-ui/react-switch | Toggle switches |
| Badge | — | Status badges |
| Avatar | @radix-ui/react-avatar | User avatars with fallback |
| Toast | @radix-ui/react-toast | Notification toasts |
| Accordion | @radix-ui/react-accordion | Expandable sections |
| Alert | — | Alert banners |
| RadioGroup | @radix-ui/react-radio-group | Radio buttons |
| Checkbox | @radix-ui/react-checkbox | Checkboxes |
| Separator | @radix-ui/react-separator | Visual dividers |
| Progress | @radix-ui/react-progress | Progress bars |
| ScrollArea | @radix-ui/react-scroll-area | Custom scrollbars |
| Tooltip | @radix-ui/react-tooltip | Hover tooltips |
| Popover | @radix-ui/react-popover | Popover overlays |
| Command | cmdk | Command palette |
| Carousel | embla-carousel-react | Image carousels |
| Chart | recharts | Data visualizations |
| Calendar | react-day-picker | Date pickers |
| Slider | @radix-ui/react-slider | Range sliders |
| Form | react-hook-form + zod | Form validation |

---

## 16. Custom Components

### Layout Components
- **main-nav.tsx** — Public site navigation (responsive)
- **dashboard-nav.tsx** — Dashboard sidebar (9 items, amber active state)
- **dashboard-header.tsx** — Dashboard top bar with notifications + user menu
- **admin-header.tsx** — Admin top bar with exit button
- **admin-nav.tsx** — Admin sidebar (11 items)
- **footer.tsx** — 4-column public footer with bank info
- **public-page-shell.tsx** — Reusable public page wrapper

### Feature Components
- **hero-section.tsx** — Animated hero with SVG waves, metallic bubbles, trust badges
- **feature-section.tsx** — 6 military-themed features with hover effects
- **testimonial-section.tsx** — 3 testimonials with stats
- **account-card.tsx** — Color-coded account display with masked number
- **recent-transactions.tsx** — Last 5 transactions with color coding
- **quick-transfer.tsx** — Quick transfer form
- **notification-permission-prompt.tsx** — Browser notification prompt
- **notifications-dropdown.tsx** — Real-time notifications bell
- **support-button.tsx** — Smartsupp support trigger
- **transfer-support-button.tsx** — Contextual frozen transfer support

### Crypto Components
- **token-card.tsx** — Token display card with actions
- **create-wallet-dialog.tsx** — Wallet creation dialog
- **receive-dialog.tsx** — Receive address display
- **send-dialog.tsx** — Send form with fee calculation
- **exchange-dialog.tsx** — Exchange tokens dialog

### Admin Components
- **transaction-receipt.tsx** — Full receipt component with download/share

### Utility Components
- **theme-provider.tsx** — next-themes ThemeProvider wrapper
- **error-boundary.tsx** — React ErrorBoundary with Smartsupp auto-open
- **env-setup-guide.tsx** — Firebase env configuration guide
- **index-warning.tsx** — Firestore index warning (currently hidden)

---

## 17. API Routes

### Email API
| Route | Method | Function |
|---|---|---|
| `/api/admin/email/test-connection` | POST | Tests SMTP connection |
| `/api/admin/email/send-test` | POST | Sends a test email |

### Admin API (implied by `/api/admin/*`)
- Not all routes fully explored; email test routes confirmed

---

## 18. Known Issues & Technical Debt

### Critical Issues
1. **Dual CSS Conflict**: `app/globals.css` (amber theme, 400 lines) and `styles/globals.css` (neutral theme, 200 lines) are both imported — likely conflicts. The amber theme is visibly dominant.
2. **admin-helpers.ts Bug**: `isUserAdmin()` tries `auth.currentUser.firestore` which doesn't exist on the Firebase Auth User type.

### Auth Issues
3. **Hardcoded User Fallback**: Extensive use of `getCurrentUser()` with localStorage fallback bypasses Firebase Auth entirely for the hardcoded user.
4. **Inconsistent Auth Patterns**: Some pages use `getCurrentUser()` from auth-utils, others use `auth.currentUser` directly, others use `useFirebase()` context.
5. **Admin Auth via localStorage**: `"adminAuthenticated"` key in localStorage is trivially spoofed.

### Firestore Issues
6. **Missing Composite Indexes**: Multiple pages have try/catch fallbacks for Firestore "failed-precondition" errors (missing indexes) — transactions, account details, admin pages.
7. **Index Warning Hidden**: `IndexWarning` component has `dismissed` state hardcoded to `true`, so it never shows.

### Code Quality
8. **Old Branding**: References to "United Bank" remain in `notification-permission-prompt.tsx` and likely elsewhere.
9. **Any Types**: `admin-helpers.ts` uses `formatCurrency(amount: any)` with `any` type.
10. **Duplicate CSS**: Both CSS files define `@tailwind base; @tailwind components; @tailwind utilities;` — potential conflicts.
11. **Fallback Price Discrepancy**: Admin crypto uses static prices; dashboard crypto uses CoinGecko with different fallback values. Prices may differ between views.

### Missing / Stub Features
12. **Statement Generation**: Only simulated (2s delay), no actual PDF generation.
13. **Crypto Addresses**: Generated via `Math.random()` — mock only, not real blockchain addresses.
14. **html2canvas**: Mock implementation (`lib/html2canvas.ts`) — falls back to placeholder.
15. **Firestore Rules**: Defined in `firestore-rules.txt` but may not be deployed.
16. **International Transfers**: UI exists but no actual SWIFT/SEPA integration.

### UX Issues
17. **Loading States**: Some pages use simple spinner, others have full-screen loading overlays — inconsistent.
18. **Error Handling**: Most errors are `console.error` only, with no user-facing feedback beyond generic alerts.
19. **Mobile Responsiveness**: Sidebar collapses to sheet, but some tables and complex layouts may overflow.

---

## Appendix: File Count by Category

| Category | Count |
|---|---|
| Config files | 7 |
| CSS files | 2 |
| App pages (public) | 14 |
| Dashboard pages | 12 |
| Admin pages | 11 |
| UI components (shadcn) | 57 |
| Custom components | 22 |
| Lib files | 18 |
| Hooks | 3 |
| API routes | 2+ |
| Public assets | Various |
| **Total** | **~167** |
