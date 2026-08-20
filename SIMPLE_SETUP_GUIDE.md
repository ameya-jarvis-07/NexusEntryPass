# EventPass — Simple Setup Guide (No CLI Required)

This guide walks you through setting up **EventPass** entirely using your **Web Browser (Supabase Dashboard + Google Sheets)** and running the frontend locally.

---

## 📋 Overview of What You Will Do (3 Simple Steps)

1. **Supabase Dashboard**: Copy-paste 3 SQL scripts into the SQL Editor & create 2 staff logins.
2. **Google Sheets**: Paste 1 script into Google Apps Script and click "Save Trigger".
3. **Your Computer**: Run `npm run dev` to start the app.

---

## 🚀 Step 1: Database Setup (In Supabase Web Dashboard)

Open your Supabase Project Dashboard: [https://supabase.com/dashboard](https://supabase.com/dashboard)

### 1.1 Run the Database Scripts in SQL Editor
1. In the left sidebar of your Supabase dashboard, click on **SQL Editor** (the `>_` icon).
2. Click **+ New query**.
3. Open the file [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql), copy everything, paste it into the query box, and click **Run** (green button).
4. Click **+ New query** again.
5. Open [`supabase/migrations/002_rls_policies.sql`](supabase/migrations/002_rls_policies.sql), copy everything, paste it, and click **Run**.
6. Click **+ New query** again.
7. Open [`supabase/migrations/003_checkin_rpc.sql`](supabase/migrations/003_checkin_rpc.sql), copy everything, paste it, and click **Run**.

*(Your tables, unique visitor pass rules, security policies, and atomic gate check-in system are now live!)*

---

### 1.2 Create Volunteer and Admin Accounts
You need login accounts for gate volunteers and security admins to access the scanner and dashboard.

1. In your Supabase left sidebar, click **Authentication** $\rightarrow$ **Users**.
2. Click **Add User** $\rightarrow$ **Create User**:
   - **User 1 (Gate Volunteer)**:
     - Email: `volunteer@college.edu`
     - Password: `Password123!` (or your own password)
     - Auto-confirm user: **Checked**
   - **User 2 (Admin)**:
     - Email: `admin@college.edu`
     - Password: `Password123!` (or your own password)
     - Auto-confirm user: **Checked**
3. Now go back to **SQL Editor** $\rightarrow$ **New query**, paste this SQL, and click **Run**:

```sql
INSERT INTO public.volunteers (user_id, name, role, gate, active)
VALUES 
(
  (SELECT id FROM auth.users WHERE email = 'volunteer@college.edu'),
  'Alice Gate Staff',
  'VOLUNTEER',
  'Main Gate',
  TRUE
),
(
  (SELECT id FROM auth.users WHERE email = 'admin@college.edu'),
  'Security Chief',
  'ADMIN',
  'Main Gate',
  TRUE
);
```

---

## ⚡ Step 2: Deploy Edge Functions (In Supabase Web Dashboard)

In your Supabase dashboard:
1. In the left sidebar, click **Edge Functions**.
2. Deploy or create the following functions by clicking **Create Function** (or pasting the code from `supabase/functions/`):
   - `sync-registration` $\rightarrow$ paste [`supabase/functions/sync-registration/index.ts`](supabase/functions/sync-registration/index.ts)
   - `verify-registration` $\rightarrow$ paste [`supabase/functions/verify-registration/index.ts`](supabase/functions/verify-registration/index.ts)
   - `create-visitor-pass` $\rightarrow$ paste [`supabase/functions/create-visitor-pass/index.ts`](supabase/functions/create-visitor-pass/index.ts)
   - `validate-qr` $\rightarrow$ paste [`supabase/functions/validate-qr/index.ts`](supabase/functions/validate-qr/index.ts)
   - `admin-stats` $\rightarrow$ paste [`supabase/functions/admin-stats/index.ts`](supabase/functions/admin-stats/index.ts)

3. Under **Project Settings** $\rightarrow$ **Edge Functions** $\rightarrow$ **Secrets**, add:
   - Secret Name: `GOOGLE_APPS_SCRIPT_SECRET`
   - Secret Value: `my-secret-passcode-123` (choose any passcode you want)

---

## 📝 Step 3: Google Form & Sheets Setup (Google Apps Script)

This syncs every Google Form submission (including all team members) to your Supabase database in real-time.

1. Your **Google Form** columns:
   - `Team Name`
   - `Team Leader Name`, `Team Leader Email`, `Contact Number`
   - `College/Institution Name`
   - `Number of Members in the Team`
   - `Team Member 2 Name`, `Team Member 2 E-mail`, `Team Member 2 Contact Number`
   - `Team Member 3 Name`, `Team Member 3 E-Mail`, `Team Member 3 Contact Number`
   - `Team Member 4 Name`, `Team Member 4 E-Mail`, `Team Member 4 Contact Number`
   - `GitHub Profile`

2. Go to the **Responses** tab in your Google Form and click **Link to Sheets** (green spreadsheet icon).
3. In the Google Sheet that opens, click **Extensions** (top menu bar) $\rightarrow$ **Apps Script**.
4. Delete all existing text in the editor and paste the entire code from [`google-apps-script/sync-registration.gs`](google-apps-script/sync-registration.gs).

5. Click **Project Settings** (gear icon on the left sidebar) $\rightarrow$ scroll down to **Script Properties** $\rightarrow$ click **Add script property**:
   - Property: `SUPABASE_URL` | Value: `https://wuucbvqxtsbqvucmmnid.supabase.co`
   - Property: `SUPABASE_ANON_KEY` | Value: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1dWNidnF4dHNicXZ1Y21tbmlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcyMjk0NTUsImV4cCI6MjEwMjgwNTQ1NX0.OLOQAhIKL6EmZ8F1quXjUTHFkNjKD00RPg1T3WpP_Bw`
   - Property: `WEBHOOK_SECRET` | Value: `my-secret-passcode-123` *(optional: leave blank if not using)*
   - Property: `HOST_COLLEGE_NAME` | Value: `Your Host College Name` *(optional: students from this college are automatically marked as internal)*

6. Click **Triggers** (alarm clock icon on the left sidebar) $\rightarrow$ click **+ Add Trigger** (bottom right):
   - Choose which function to run: **`onFormSubmitHandler`**
   - Select event source: **`From spreadsheet`**
   - Select event type: **`On form submit`**
   - Click **Save** (and approve the Google permissions popup).

> [!NOTE]
> **Do you need to click the blue "Deploy" button?**  
> **NO!** You do **NOT** need to deploy the script as a web app. The **Trigger** you created above runs the script automatically in Google's cloud every time a form is submitted. Just press **Ctrl + S** (Save) and you are all set.

---


## 💻 Step 4: Run the App on Your Computer

Your `.env` is already configured with your project URL and Anon Key!

1. Open your terminal in `d:\Codes\NexusEntryPass` and run:
   ```bash
   npm run dev
   ```
2. Open your browser to: **[http://localhost:5173](http://localhost:5173)**

---

## 🎯 How to Use the App

| Page | URL | Description |
|---|---|---|
| **Public Landing Page** | `/` | Homepage explaining the visitor pass policy. |
| **Get Visitor Pass** | `/ticket` | Participants enter their Registration ID & Email/Phone to generate their QR pass. |
| **Staff Login** | `/login` | Volunteers and Admins log in using the email & password created in Step 1.2. |
| **Gate Scanner** | `/scan` | Gate staff scans QR codes with phone/webcam. Instantly displays **ENTRY APPROVED** (Green) or **ALREADY USED** (Red). |
| **Admin Dashboard** | `/admin` | Real-time charts of check-in velocity, gate distribution, and live security audit logs. |

---

## 🔒 Key Rules Built Into the System

1. **1 Participant = 1 Visitor Pass**: If a participant registers for Hackathon + Quiz + Debate, they still get only **ONE** QR pass for entering the college campus.
2. **Zero Personal Data in QR**: The QR code only contains a cryptographically secure random token, never participant phone numbers, names, or emails.
3. **Strictly One-Time Entry**: The first scan at the gate approves entry. Any duplicate scan (even 1 second later or at a different gate) immediately shows **ALREADY USED**.
4. **Internal Students**: Students from the host college are told they do not need an external visitor pass and can use their regular college ID card.
