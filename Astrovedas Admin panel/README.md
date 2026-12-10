# ASTROVEDAS Admin panel

A React 19 + TypeScript (strict) + Vite 6 build of the **ADMIN DASHBOARD** page of the Figma file
*Astrovedas final designs* (`gLu7XM2W9xVkexjGZFIAPD`, node `44:1105`).

> **There is no backend.** Every screen runs on in-memory mock data (`src/services/mock/*`) that resets on reload.
> All "API calls" in `src/services/api.ts` and `src/services/auth.ts` are local functions with an artificial delay.

## Run

```bash
npm install
npm run dev        # http://localhost:5174
npm run typecheck  # tsc -b --noEmit
npm run build      # type-check + production build to dist/
```

Sign-in uses test-only credentials (email and password; the 6-digit code is only for forgot password) defined in
`src/constants/mockCredentials.ts`. Remove that file when a real auth API is connected.

## Stack & structure

- React 19, TypeScript strict (`jsx: react-jsx`), Vite 6 + `@vitejs/plugin-react`. No UI framework, no router dependency.
- Styling: global tokens in `src/styles/` (CSS variables taken from Figma) + CSS Modules per component/page.
- `src/routes/router.tsx` — tiny History-API router (`navigate`, `Link`, `useLocation`, `useParams`); `src/routes/routes.tsx` — route table, lazy-loaded pages, each tagged with its Figma frame.
- `src/utils/store.ts` — `createStore` / `useStore` (useSyncExternalStore) for the mock database in `src/services/db.ts`.
- `src/components/{common,layout,forms,tables,modals}` — design-system components (Button, Card, KpiCard, Pill, Tabs, Dropdown, ChipGroup, Toggle, DataTable, Modal, ConfirmDialog, TextField, FilePicker, Toast…).
- Responsive: sidebar collapses to a "Menu" drawer on narrow screens; KPI rows, splits and form grids reflow; wide tables scroll inside their card (verified: no page-level horizontal scroll at 390, 820 and 1440 px on every route).

## Screen inventory

**Figma** = replicated from that frame. **Code** = not in Figma, built in code with the same design system.
All screens are implemented and were opened in the browser with no console errors.

| Route | Source | Status |
|---|---|---|
| `/login` | Figma A00 Admin login | Done |
| `/forgot-password` | Figma A00a Forgot password | Done |
| `/verify-code` | Figma A00d Verify code (now used only in the forgot-password flow) | Done |
| `/reset-password` | Figma A00b Reset password | Done |
| `/password-updated` | Figma A00c Password updated | Done |
| `/` | Figma A01 Dashboard | Done |
| `/live-sessions` | Figma A02 Live sessions | Done |
| `/live-sessions/history` | Figma A28 Session history | Done |
| `/users` | Figma A03 Users | Done |
| `/users/:id` | Figma A04 User detail | Done |
| `/astrologers` | Figma A05 Astrologers | Done |
| `/astrologers/new` | Figma A06 Add astrologer + A06a Add custom skill popover | Done |
| `/astrologers/:id` | Figma A07 Astrologer detail | Done |
| `/astrologers/:id/edit` | **Code** – edit mode of A06 | Done |
| `/approvals` (`?type=deletion\|bank`) | Figma A08, A08 request-type menu, A08b, A08c, A08d | Done |
| `/settlements` | Figma A09 Settlements + A10 Mark settled dialog | Done |
| `/settlements/history` | Figma A31 Settlement history | Done |
| `/payments` | Figma A11 Wallet & payments | Done |
| `/premium` | Figma A12 Premium & referrals | Done |
| `/categories` | Figma A13 Categories & pricing | Done |
| `/categories/:id/edit` | Figma A30 Add / edit category | Done |
| `/categories/new` | **Code** – add mode of A30 | Done |
| `/remedies` | Figma A14 Remedies | Done |
| `/remedies/suggested` | Figma A42 Suggested remedies | Done |
| `/remedies/orders` | Figma A43 Remedy orders | Done |
| `/remedies/:id/edit` | Figma A41 Add / edit remedy | Done |
| `/remedies/new` | **Code** – add mode of A41 | Done |
| `/pooja-orders` | Figma A15 Pooja orders | Done |
| `/pooja-orders/:id` | Figma A15a Pooja order detail, A15b Cancel & refund, Call log card | Done |
| `/pooja-orders/pandits` | Figma A27 Pandits | Done |
| `/store/orders` | Figma A16 Store orders | Done |
| `/store/orders/:id` | Figma A24 Order detail | Done |
| `/store/products` | Figma A22 Store products | Done |
| `/store/products/:id/edit` | Figma A23 Add / edit product | Done |
| `/store/products/new` | **Code** – add mode of A23 | Done |
| `/offers` | Figma A38 Offers & coupons | Done |
| `/content/videos` | Figma A17 Videos | Done |
| `/content/partner-videos` | Figma A33 Partner app videos | Done |
| `/content/banners` | Figma A32 Home banners | Done |
| `/content/horoscope` | Figma A34 Horoscope | Done |
| `/content/upload?app=partner\|user` | Figma A40 Upload video, A40a Upload video – User app | Done |
| `/content/videos/:id/edit` | **Code** – edit mode of A40 | Done |
| `/notices` (`?new=1&to=ID`) | Figma A18 Notices | Done |
| `/notices/push` | Figma A37 Push to users | Done |
| `/support` | Figma A20 Support (incl. From users / From partners menu) | Done |
| `/settings` | Figma A21 Settings | Done |
| any unknown path | **Code** – 404 page | Done |

### Code-built states and dialogs (not in Figma)

- **Confirm dialogs:**
  - End session, refund session.
  - Block/unblock user (with reason), pause/resume astrologer.
  - Reject request (with reason).
  - Mark pooja completed, mark delivered, cancel store order, send digital product.
  - Delete banner, cancel scheduled push, publish horoscope.
  - Resolve support issue, sign out.
- **Edit dialogs and previews:**
  - Edit astrologer offer.
  - Notice preview.
  - Banner edit mode.
  - Scheduled-push edit mode.
- **Extra buttons and links:**
  - "Session history" button on Live sessions.
  - "Pandits" button on Pooja orders.
  - "Send notice" from astrologer detail, which pre-fills the notice.
- **Behaviour added in code:**
  - Banner drag-and-drop / arrow-key reordering.
  - Horoscope Yesterday (read-only) / Tomorrow / Weekly / Monthly views.
  - Mock IFSC bank lookup.
  - Discount %/₹ switch on new coupons.
- **Shared states:** toasts, validation messages, empty states and loading buttons on every form and table.

### Changes requested after review (differ from Figma)

- **Remedies are poojas only.** Gemstones and mantras were removed from the remedy list, suggestions, remedy orders and user/astrologer detail tabs. The add/edit form (A41) has no type tabs or linked Store product; it captures pooja mode (online / at home / both) and duration. Every remedy order links to a Pooja order.

- **Dashboard:** revenue chart bars fill the card for every range.
- **Live sessions:** "All astrologers" dropdown removed.
- **Astrologers:** "Skill" dropdown removed.
- **Approvals → Account deletion:** the right-hand detail panel was replaced by a **View** button per row. It opens a dialog with the details and checks, then Reject, **Settle the pending amount** (UTR entry), or Approve deletion.
- **Settings:** sign-out card removed. Added a "Forgot password?" link under Current password, which opens the forgot-password flow. Both cards are equal height.
- **Sidebar:** the account block was replaced by a red **Logout** button with a logout icon.
- **Sign-in:** goes straight to the dashboard after email and password; there is no code step.
- **Layout:** two-column layouts stretch so both columns end on the same line.

## What runs on mock data (needs a backend)

Everything below works only in the browser session today. Each item lists the endpoint it will need.

- **Auth** (`services/auth.ts`):
  - Sign in with email + password (no OTP step). Forgot password sends a 6-digit code (5 tries, then a 15-minute lock).
  - Resend code.
  - Forgot / reset password.
  - Change password, which signs out other devices.
  - Sign out.
  - Needs: session or token auth, email delivery for reset codes, password hashing, device sessions.
- **Dashboard and all KPI cards.** Numbers are Figma figures plus live mock counts. Needs: aggregate/analytics endpoints and revenue time series (14 days / 30 days / 12 months).
- **Live sessions:**
  - The list, ending a session, refunds and session history.
  - Needs: real-time session feed (WebSocket/SSE), end-session and refund-to-wallet endpoints, paginated history with filters.
- **Users:**
  - List and segments, user detail (consultations, wallet, orders, remedies, reviews), block/unblock.
  - Needs: user CRUD and status endpoints, audit log.
- **Astrologers:**
  - List, flags, create/edit (skills, categories, rate, bank & KYC), detail (hours chart, earnings, referrals, notices), pause/resume.
  - Needs: astrologer CRUD, online-hours tracking, KYC/IFSC verification (the IFSC lookup is mocked), file storage for photos.
- **Approvals:**
  - Number change, bank change and account deletion requests, with approve/reject.
  - Needs: request queue endpoints, bank-name match check, deletion job (after the 30-day window).
- **Settlements:**
  - Pending list, bank file (CSV generated in the browser), mark settled with UTR, reminders, history.
  - Needs: payout ledger, bank-file generation, UTR reconciliation.
- **Wallet & payments, Premium & referrals:**
  - Transactions, plan price and commission settings.
  - Needs: payment gateway webhooks (UPI/cards), subscription billing, referral payouts.
- **Catalogue:**
  - Categories & pricing (visibility, free first chat), remedy poojas (mode, duration, price, commission), suggested remedies, remedy orders linked to Pooja orders.
  - Needs: catalogue CRUD, image upload.
- **Pooja:**
  - Orders, scheduling (mode, date, time, pandit, address), call log, mark completed, cancel & refund, pandits.
  - Needs: order and scheduling endpoints, refund to wallet or source.
- **Store:**
  - Orders, ship (courier + tracking), digital send, mark delivered, cancel, invoice (browser print).
  - Products with variants, stock and images.
  - Needs: courier/tracking integration, inventory, invoice PDF, image storage.
- **Offers & coupons:** astrologer offers, coupons with a unique-code check. Needs: coupon validation at checkout, usage counters.
- **Content:**
  - User/partner videos (upload, draft/publish, order, access), home banners, horoscope (12 signs × daily/weekly/monthly).
  - Needs: video upload and transcoding (files are only previewed locally via blob URLs; nothing is uploaded), CDN, push to apps on publish.
- **Notices & push:**
  - Astrologer notices with read and acknowledgement tracking, reminders.
  - User push (audiences, schedule, edit, cancel, test send).
  - Needs: push provider (e.g. FCM), audience segmentation, scheduler.
- **Support:**
  - Issues from users and partners, resolve with outcome.
  - Needs: WhatsApp Business API integration or a ticket store.
- **Settings:** admin profile and photo. Needs: profile endpoint, file storage.
- **CSV exports** (users, sessions, settlements) are generated in the browser from the mock data; replace them with server-side exports for real volumes.
