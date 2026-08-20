# EventPass — External Participant QR Entry & Visitor Verification System

EventPass is a production-ready, serverless external participant verification and campus access control system for college festivals and events.

Unlike standard event ticketing systems, EventPass is built specifically for **campus perimeter security and visitor authorization**:
1. It identifies whether an external visitor has registered for at least one legitimate college event.
2. It enforces **exactly ONE visitor entry pass** and **exactly ONE QR code** per external participant regardless of how many events they register for.
3. It allows authorized gate volunteers to scan and validate QR codes atomically in milliseconds.
4. It enforces **strictly one-time campus entry** (`ENTRY APPROVED` on the first scan, `ALREADY USED` on all subsequent or concurrent attempts).
5. It maintains a secure, real-time audit trail of all scan attempts.
6. It provides a real-time Command Center / Admin Dashboard for event organizers and security staff.

---

## Architecture

```mermaid
flowchart TD
    subgraph Registration_Pipeline [Google Forms Integration]
        GF[Google Form Submission] --> GS[Google Sheets]
        GS --> GAS[Apps Script Trigger onFormSubmit]
        GAS -->|HTTP POST + Secret| EF1[Edge Function: sync-registration]
    end

    subgraph Backend_Authoritative [Supabase Backend & PostgreSQL]
        EF1 --> DB[(PostgreSQL Database)]
        EF2[Edge Function: verify-registration] --> DB
        EF3[Edge Function: create-visitor-pass] --> DB
        EF4[Edge Function: validate-qr] -->|Atomic RPC| RPC[checkin_visitor_pass]
        RPC --> DB
        EF5[Edge Function: admin-stats] --> DB
    end

    subgraph Client_Applications [React 18 + Vite Frontend]
        P[External Participant] -->|Look up Registration| EF2
        EF2 -->|Verify external & events| EF3
        EF3 -->|Opaque QR Token| VP[Visitor Pass Screen]
        
        V[Gate Volunteer / Scanner] -->|Camera Scan QR| EF4
        EF4 -->|Atomic Result| SR[Scan Result: APPROVED / ALREADY USED]

        A[Administrator] -->|Monitor Operations| EF5
        EF5 --> AD[Admin Real-Time Dashboard]
    end
```

---

## Non-Negotiable Business Rules

- **Rule 1 (1 Participant = 1 Pass)**: Multiple event registrations (e.g., Hackathon + Quiz + Debate) merge under the same participant record, producing **exactly one visitor pass** and **one QR code**.
- **Rule 2 (Access vs. Ticket)**: The QR represents authorized campus entry, not a ticket for an individual event workshop.
- **Rule 3 (Zero PII in QR)**: QR codes encode only a 256-bit cryptographically secure opaque token (`ep_...`), never names, phones, emails, or event metadata.
- **Rule 4 (One-Time Atomic Use)**: The database guarantees that concurrent or repeated scans of the same pass cannot both succeed. Exactly one wins; all others return `ALREADY USED`.
- **Rule 5 (Internal Student Bypass)**: Host college students do not require an external visitor pass and are directed to use standard college ID cards.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, TypeScript, React Router 6, Tailwind CSS, Lucide React |
| **QR Handling** | `qrcode` (generation), `html5-qrcode` (camera barcode scanner) |
| **Charts** | Recharts |
| **Backend** | Supabase Edge Functions (Deno & TypeScript) |
| **Database** | PostgreSQL with Row Level Security (RLS) & PL/pgSQL Atomic RPC |
| **Authentication** | Supabase Auth (Volunteer & Admin RBAC) |
| **Forms Sync** | Google Forms $\rightarrow$ Google Sheets $\rightarrow$ Google Apps Script Webhook |
| **Testing** | Vitest, React Testing Library, k6 (High-Concurrency Load Testing) |

---

## Repository Structure

```
eventpass/
├── README.md
├── .gitignore
├── .env.example
├── package.json
├── tsconfig.json
├── vite.config.ts
├── eslint.config.js
├── index.html
├── public/
│   └── favicon.svg
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router.tsx
│   │   └── providers.tsx
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Card.tsx
│   │   │   └── Badge.tsx
│   │   ├── QRCodeDisplay.tsx
│   │   ├── QRScanner.tsx
│   │   ├── TicketCard.tsx
│   │   ├── ScanResult.tsx
│   │   ├── LoadingState.tsx
│   │   ├── ErrorState.tsx
│   │   └── ProtectedRoute.tsx
│   ├── features/
│   │   ├── participant/
│   │   │   ├── ParticipantVerification.tsx
│   │   │   └── participant.api.ts
│   │   ├── ticket/
│   │   │   ├── TicketPage.tsx
│   │   │   └── ticket.api.ts
│   │   ├── scanner/
│   │   │   ├── ScannerPage.tsx
│   │   │   ├── scanner.api.ts
│   │   │   └── scanner.types.ts
│   │   ├── admin/
│   │   │   ├── AdminDashboard.tsx
│   │   │   ├── admin.api.ts
│   │   │   └── admin.types.ts
│   │   └── auth/
│   │       ├── LoginPage.tsx
│   │       └── auth.api.ts
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   └── useDebounce.ts
│   ├── lib/
│   │   ├── supabase.ts
│   │   ├── api.ts
│   │   └── utils.ts
│   ├── types/
│   │   └── database.ts
│   ├── pages/
│   │   ├── HomePage.tsx
│   │   ├── NotFoundPage.tsx
│   │   └── UnauthorizedPage.tsx
│   ├── index.css
│   └── main.tsx
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_rls_policies.sql
│   │   └── 003_checkin_rpc.sql
│   └── functions/
│       ├── sync-registration/index.ts
│       ├── verify-registration/index.ts
│       ├── create-visitor-pass/index.ts
│       ├── validate-qr/index.ts
│       └── admin-stats/index.ts
├── google-apps-script/
│   └── sync-registration.gs
└── tests/
    ├── frontend/
    │   ├── verification.test.tsx
    │   ├── ticket.test.tsx
    │   └── scanner.test.tsx
    └── load/
        └── qr-checkin.js
```

---

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Set the values:

```ini
# Supabase Public Configuration (Frontend)
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsIn...
```

For Supabase Edge Functions, set backend secrets via the Supabase CLI:

```bash
supabase secrets set GOOGLE_APPS_SCRIPT_SECRET="your-secure-webhook-token"
```

---

## Setup Instructions

### 1. Database Setup & Migrations

1. Link your Supabase project:
   ```bash
   supabase link --project-ref <your-project-ref>
   ```
2. Apply database migrations:
   ```bash
   supabase db push
   # Or run migrations 001, 002, 003 in Supabase SQL Editor in order:
   # 1. supabase/migrations/001_initial_schema.sql
   # 2. supabase/migrations/002_rls_policies.sql
   # 3. supabase/migrations/003_checkin_rpc.sql
   ```

### 2. Deploy Edge Functions

Deploy all 5 authoritative Edge Functions:

```bash
supabase functions deploy sync-registration --no-verify-jwt
supabase functions deploy verify-registration --no-verify-jwt
supabase functions deploy create-visitor-pass --no-verify-jwt
supabase functions deploy validate-qr
supabase functions deploy admin-stats
```

### 3. Google Form & Google Apps Script Setup

1. Create a Google Form for event registration with fields:
   - Full Name
   - Email Address
   - Phone Number
   - College Name
   - Year of Study
   - Branch / Department
   - Event Code (e.g. `HACK`, `QUIZ`, `DEB`)
2. Link the form to a Google Sheet.
3. Open the sheet and navigate to **Extensions > Apps Script**.
4. Copy the content from [`google-apps-script/sync-registration.gs`](google-apps-script/sync-registration.gs).
5. Open **Project Settings > Script Properties** and add:
   - `SUPABASE_URL`: `https://<your-project-ref>.supabase.co`
   - `WEBHOOK_SECRET`: Matching `GOOGLE_APPS_SCRIPT_SECRET`
   - `HOST_COLLEGE_NAME`: (Optional, e.g. "Nexus College")
6. Set up the trigger:
   - Go to **Triggers > Add Trigger**
   - Choose `onFormSubmitHandler`
   - Event source: `From spreadsheet`
   - Event type: `On form submit`
   - Save permissions.

### 4. Create Volunteer & Admin Users

1. Create users in Supabase Auth (Dashboard > Authentication > Users).
2. Assign roles by inserting rows into `volunteers` table:
   ```sql
   INSERT INTO public.volunteers (user_id, name, role, gate, active)
   VALUES 
   ('<auth-user-uuid-1>', 'Alice Volunteer', 'VOLUNTEER', 'Main Gate', TRUE),
   ('<auth-user-uuid-2>', 'Bob Security Admin', 'ADMIN', 'Main Gate', TRUE);
   ```

---

## Frontend Development & Build

Install dependencies:

```bash
npm install
```

Start local development server:

```bash
npm run dev
```

Run TypeScript and Lint checks:

```bash
npm run typecheck
npm run lint
```

Run automated frontend unit & integration tests:

```bash
npm run test
```

Build production bundle:

```bash
npm run build
```

---

## High-Concurrency Load Testing

EventPass includes a k6 benchmark script to verify race condition prevention under 100, 250, and 500 simultaneous scan requests.

To run the load test:

```bash
k6 run \
  -e SUPABASE_URL=https://<project-ref>.supabase.co \
  -e VOLUNTEER_JWT="<volunteer_jwt_token>" \
  -e TEST_QR_TOKEN="ep_test_participant_token_001837" \
  tests/load/qr-checkin.js
```

**Expected Result:**
```
==================================================
EVENTPASS CONCURRENCY CHECK-IN TEST RESULTS
==================================================
Total Requests: 500
ENTRY APPROVED: 1 (Target: Exactly 1)
ALREADY USED:   499
Errors/Invalid: 0
==================================================
```

---

## Security Model

1. **Defense in Depth**: The frontend has zero authority to grant entry. All authorization is enforced at PostgreSQL via the `checkin_visitor_pass` RPC function.
2. **Atomic State Transitions**: `UPDATE visitor_passes ... WHERE checked_in = FALSE AND status = 'ACTIVE'` guarantees that under concurrent conditions only a single scan transaction succeeds.
3. **No Private Information in QR**: Tokens are opaque, randomly generated, and SHA-256 hashed. Participant names, emails, phones, or colleges are never in the QR.
4. **Row Level Security**: Tables are protected with strict RLS policies ensuring unauthenticated users cannot read participant directories.
5. **No Offline Bypasses**: Offline gate scanning is explicitly prohibited to prevent replay attacks and duplicate entries.
