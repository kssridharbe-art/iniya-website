# Anitha Company Tracker

Mobile-first project financial tracker. Entries made on a phone are written
straight into the company OneDrive Excel workbook (`Anitha_Company_Master_Workbook.xlsx`)
through Microsoft Graph. Excel stays the master record.

## What is built

Phase 1 (project configuration, auth, Excel connectivity) and Phase 2
(transaction entry + dashboards) are implemented.

- **Auth** — Microsoft Entra ID sign-in (OAuth 2.0 authorization code flow).
  Access is limited to users listed in the workbook `tblUsers` sheet. Roles:
  `Admin`, `Accountant`, `Site Engineer`. Site Engineers only see their assigned
  projects (`Assigned Project IDs` column).
- **Excel connectivity** — `lib/microsoft-graph/client.ts` (app-only token,
  retry/backoff on 409/423/429/5xx) and `lib/excel/workbook.ts` (table reads,
  row appends, workbook sessions, in-process write serialization).
- **Projects** — read from `tblProjects`. Contract value and approved budget are
  editable by Admin/Accountant on `/projects/[projectId]`. Nothing is assumed.
- **Transactions** — `/transactions/new` writes one row to `tblTransactions`
  with a server-generated `TXN-…` id. Duplicate protection: an idempotency key
  stored in `Remarks` (`idem:…`) plus a same-day identical-entry check.
- **Dashboards** — `/dashboard` (company-wide) and `/projects/[projectId]`
  (per project): contract value, approved budget, expenses, customer receipts,
  supplier payments, outstanding unpaid, budget remaining, net cash, spend by
  category, % of budget used with an 80% warning.
- **History** — `/transactions`, newest first, with review status.

Historical sheets (`Chengalpattu`, `hosur`) are never written to. Imported legacy
rows stay marked `Review required`.

## Setup

### 1. Workbook in OneDrive

Upload `Anitha_Company_Master_Workbook.xlsx` to the company OneDrive. The four
tables (`tblProjects`, `tblTransactions`, `tblCategories`, `tblUsers`) must
exist — they already do in the supplied file.

Fill in `tblUsers` with real emails (the supplied file has `ADD_USER_EMAIL`
placeholders). Fill `Contract Value (INR)` and `Approved Budget (INR)` in
`tblProjects` once confirmed.

### 2. Microsoft Entra ID app registration

1. Entra admin center → App registrations → New registration.
2. Redirect URI (Web): `https://<your-vercel-domain>/api/auth/callback`
   (and `http://localhost:3000/api/auth/callback` for local testing).
3. Certificates & secrets → new client secret.
4. API permissions → Microsoft Graph → Application permissions →
   `Files.ReadWrite.All` (and `Sites.ReadWrite.All` if the workbook is on
   SharePoint). Grant admin consent.
5. Copy tenant id, client id, client secret.

### 3. OneDrive ids

- `ONEDRIVE_DRIVE_ID` — from Graph Explorer:
  `GET https://graph.microsoft.com/v1.0/me/drive` → `id`
  (or `/sites/{site-id}/drive` for SharePoint).
- `ONEDRIVE_WORKBOOK_ITEM_ID` — `GET /drives/{drive-id}/root/children` and find
  the workbook's `id`.

### 4. Environment variables (Vercel → Settings → Environment Variables)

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
