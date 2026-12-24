# Iniya Enterprises Tracker

Mobile-first project financial tracker. Entries made on a phone are written
straight into the company OneDrive Excel workbook (`Anitha_Company_Master_Workbook.xlsx`)
through Microsoft Graph. Excel stays the master record.

## What is built

Phase 1 (project configuration, auth, Excel connectivity) and Phase 2
(transaction entry + dashboards) are implemented.

- **Auth** â€” Microsoft Entra ID sign-in (OAuth 2.0 authorization code flow).
  Access is limited to users listed in the workbook `tblUsers` sheet. Roles:
  `Admin`, `Accountant`, `Site Engineer`. Site Engineers only see their assigned
  projects (`Assigned Project IDs` column).
- **Excel connectivity** â€” `lib/microsoft-graph/client.ts` (app-only token,
  retry/backoff on 409/423/429/5xx) and `lib/excel/workbook.ts` (table reads,
  row appends, workbook sessions, in-process write serialization).
- **Projects** â€” read from `tblProjects`. Contract value and approved budget are
  editable by Admin/Accountant on `/projects/[projectId]`. Nothing is assumed.
- **Transactions** â€” `/transactions/new` writes one row to `tblTransactions`
  with a server-generated `TXN-â€¦` id. Duplicate protection: an idempotency key
  stored in `Remarks` (`idem:â€¦`) plus a same-day identical-entry check.
- **Dashboards** â€” `/dashboard` (company-wide) and `/projects/[projectId]`
  (per project): contract value, approved budget, expenses, customer receipts,
  supplier payments, outstanding unpaid, budget remaining, net cash, spend by
  category, % of budget used with an 80% warning.
- **History** â€” `/transactions`, newest first, with review status.

Historical sheets (`Chengalpattu`, `hosur`) are never written to. Imported legacy
rows stay marked `Review required`.

## Setup

### 1. Workbook in OneDrive

Upload `Anitha_Company_Master_Workbook.xlsx` to the company OneDrive. The four
tables (`tblProjects`, `tblTransactions`, `tblCategories`, `tblUsers`) must
exist â€” they already do in the supplied file.

Fill in `tblUsers` with real emails (the supplied file has `ADD_USER_EMAIL`
placeholders). Fill `Contract Value (INR)` and `Approved Budget (INR)` in
`tblProjects` once confirmed.

### 2. Microsoft Entra ID app registration

1. Entra admin center â†’ App registrations â†’ New registration.
2. Redirect URI (Web): `https://<your-vercel-domain>/api/auth/callback`
   (and `http://localhost:3000/api/auth/callback` for local testing).
3. Certificates & secrets â†’ new client secret.
4. API permissions â†’ Microsoft Graph â†’ Application permissions â†’
   `Files.ReadWrite.All` (and `Sites.ReadWrite.All` if the workbook is on
   SharePoint). Grant admin consent.
5. Copy tenant id, client id, client secret.

### 3. OneDrive ids

- `ONEDRIVE_DRIVE_ID` â€” from Graph Explorer:
  `GET https://graph.microsoft.com/v1.0/me/drive` â†’ `id`
  (or `/sites/{site-id}/drive` for SharePoint).
- `ONEDRIVE_WORKBOOK_ITEM_ID` â€” `GET /drives/{drive-id}/root/children` and find
  the workbook's `id`.

### 4. Environment variables (Vercel â†’ Settings â†’ Environment Variables)

Copy `.env.example` and fill every value. `APP_SESSION_SECRET` should be 32+
random characters (`openssl rand -hex 32`).

### 5. Run locally

```bash
npm install
cp .env.example .env.local   # fill values
npm run dev
```

Open http://localhost:3000.

### 6. Deploy

Push to GitHub, import the repo in Vercel, add the environment variables, deploy.
Set `APP_URL` to the Vercel domain so the OAuth redirect matches.

## Roles

| Role | Read | Add entries | Edit projects |
|---|---|---|---|
| Admin | all projects | yes | yes |
| Accountant | all projects | yes | yes |
| Site Engineer | assigned projects only | yes | no |

## Not yet built

- Receipt/invoice file upload to OneDrive (the `Bill / Proof Link` column exists
  and takes a link; upload endpoint is next).
- Edit/delete of an existing transaction from the UI.
- Offline queue for poor signal.
- Audit history sheet (edits are currently not logged beyond `Entered By`).

---

## Google Sheets backend (current master)

The master workbook now lives in Google Sheets:
`https://docs.google.com/spreadsheets/d/1ks4ceNk5iO7PXpuTPRwmDaoWr7q4d9nY9_TEO-gvrWQ`

The app switches backend automatically: if `GOOGLE_SHEET_ID`,
`GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` are set, it reads and
writes Google Sheets. Otherwise it falls back to OneDrive Excel via Graph.

### Google setup

1. Google Cloud Console -> new project -> enable **Google Sheets API**.
2. Create a **service account**, create a JSON key, copy `client_email` and
   `private_key`.
3. Share the spreadsheet with the service account email as **Editor**.
4. For user login: create an **OAuth client ID** (Web application), add
   redirect URI `https://<domain>/api/auth/google/callback` and
   `http://localhost:3000/api/auth/google/callback`.
5. Set in Vercel: `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`,
   `GOOGLE_PRIVATE_KEY` (with `\n` escapes), `GOOGLE_OAUTH_CLIENT_ID`,
   `GOOGLE_OAUTH_CLIENT_SECRET`, `APP_SESSION_SECRET`, `APP_URL`.

### Sheet contract

- `Projects!A2:J` - project rows, contract value in column E, approved budget in F
- `Transactions!A2:Q` - one row per transaction; the app appends to A:Q
- `Categories!A2:D` - category list, filtered by Transaction Type
- `Users!A2:F` - authorised users; email in column C must match the Google
  account email, or sign-in is refused

The `Chengalpattu` and `hosur` tabs are read-only history. The app never writes
to them.

### Current sheet state (verified 2026-12-22)

- 322 transactions, all Expense, all `Historical / unverified`
- Chengalpattu total 11,90,720; Hosur total 26,42,500; combined 38,33,220
- Contract value and approved budget are blank on both projects
- `Users` still holds ADD_*_EMAIL placeholders - nobody can sign in until real
  emails are entered

---

## Email and password login

The sign-in panel now takes an email and password, checked against the
workbook `Users` sheet.

- Passwords are hashed with scrypt (`lib/auth/password.ts`) and stored in
  column G of the `Users` sheet, header `Password Hash`. Plain passwords are
  never written to the workbook.
- `POST /api/auth/password` verifies the hash and sets the session cookie.
- `POST /api/auth/set-password` sets a password. An Admin can set anyone's; a user can set their own; the bootstrap admin can set theirs when the cell
  is still empty.
- Google and Microsoft sign-in remain as secondary options.

### First-time setup

1. Add a `Password Hash` header in `Users!G1`.
2. Either sign in as Admin and call `/api/auth/set-password`, or set
   `BOOTSTRAP_ADMIN_EMAIL` to your email and set your own password while the
   cell is empty.
3. Each user needs a row in `Users` with their email and role before they can
   sign in.

### Demo mode

`DEMO_MODE=1` serves the workbook snapshot in `lib/data/mock-data.json`.
Demo login: `admin@anitha.local` / `anitha1234`.

---

## Sub-splits inside one payment

A single transaction can be broken into parts, each with its own payee, amount
and reason.

- New sheet tab `Splits` with header `Split ID | Transaction ID | Payee | Amount (INR) | Reason / Remarks | Entered By | Entered At`.
- The tab and its header are created automatically on the first split.
- `GET /api/splits?transactionId=...` returns the splits for one payment.
- `POST /api/splits` adds one. It refuses a split that would push the total
  above the parent payment amount, and returns how much is left to allocate.
- In the UI: project dashboard -> Expenses by category -> tap a category -> tap
  a payment -> the sub-split panel opens with the existing splits, the
  allocated / remaining line, and a small form to add another.

The parent transaction row is never modified; splits are additive rows keyed by
Transaction ID. Category totals still come from the parent rows, so nothing
double-counts.

---

## Finance tab (shared across devices)

The editable PO / Invoice raised / Invoice received cards write to a `Finance`
tab in the master Google Sheet, so every device sees the same figures.

- Tab `Finance`, header row: `Project ID | Type | Ref | Date | Description | Qty | Rate | Basic | GST | Total | Amount | Entered By | Entered At`
- Row types: `PO` (one per purchase order), `PO Line` (one per PO item), `Invoice` (one per raised invoice), `Receipt` (one per payment received).
- `GET /api/finance?projectId=...` returns the project's finance; `PUT /api/finance` replaces that project's rows (other projects untouched).
- The tab and its header are created automatically on the first save.
- Hosur (PRJ-002) falls back to its built-in figures until the first save.

---

## Project CLI

Manage projects from the terminal against the master Google Sheet.

```bash
npm run projects -- list
npm run projects -- complete PRJ-005
npm run projects -- reopen   PRJ-005
npm run projects -- delete   PRJ-005 --dry-run
npm run projects -- delete   PRJ-005
```

- `list` — every project with its status, transaction rows, expense and income totals
- `complete <ID>` — sets Project Status to `Completed` (data kept)
- `reopen <ID>` — sets it back to `Active`
- `delete <ID>` — removes the Projects row, its transactions, and its Finance / Documents rows
- `--dry-run` shows what would change and writes nothing

The script is `scripts/projects-cli.mjs` (repo root `scripts/`). It uses the same
environment variables as the app: `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`,
`GOOGLE_PRIVATE_KEY`.
