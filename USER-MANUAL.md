# Iniya Enterprises Tracker — User Manual

Last updated: 23 December 2026

The tracker is a web app that reads and writes the company's Google Sheet
(`Anitha_Company_Master_Workbook`). Every entry you make in the app appears in
the workbook, and every change made in the workbook appears in the app.

---

## 1. Signing in

1. Open the tracker URL in a browser (phone or computer).
2. Enter your email and password.
3. Press **Sign in**.

Your email must match a row in the workbook's **Users** tab. If you see
"Wrong email or password", check with the Admin that your row exists and is
marked Active.

### Current accounts

| User ID | Name | Email | Role | Projects |
|---|---|---|---|---|
| USR-001 | Company Admin | admin@iniya.com | Admin | ALL |
| USR-002 | Accountant | accounts@iniya.com | Accountant | ALL |
| USR-003 | Site Engineer 1 | site1@iniya.com | Site Engineer | PRJ-001 |
| USR-004 | Site Engineer 2 | site2@iniya.com | Site Engineer | PRJ-002 |
| USR-005 | Site Engineer 3 | site3@iniya.com | Site Engineer | PRJ-003 |

All five accounts share the same initial password, issued separately and not
recorded in this document. Change it after first sign-in. An Admin can set any
user's password; a user can set their own.

---

## 2. Roles

| Role | Can see | Can add/edit |
|---|---|---|
| Admin | Everything | Everything, including user roles and passwords |
| Accountant | Everything | Entries, projects, finance cards |
| Site Engineer | Everything | Entries, projects, finance cards |
| Viewer | Everything | Nothing — read only |

Only an Admin can change another user's role or password.

---

## 3. The screen layout

The **☰** button (top left) opens the menu:

- **Project Storage** — the home dashboard: all projects, spend, budget use.
- **Add Entry** — record an expense or an income.
- **Transactions** — the full ledger, filterable.
- **Contractor & Payments** — vendor-wise spend across all projects.
- **Projects** — project list and "New project" form.
- **User Management** (Admin) — users, roles, password status.
- **Activity History** (Admin) — ledger entries grouped by who entered them.

The project dropdown in the top bar jumps straight to a project's dashboard.

---

## 4. Adding an entry (the everyday task)

1. Menu → **Add Entry**.
2. Choose **Expense** or **Income**.
3. Fill in:
   - **Date** — defaults to today.
   - **Project** — the project this belongs to.
   - **Category** — from the workbook's Categories tab.
   - **Paid to / Received from** — vendor or customer name.
   - **Amount (₹)** — whole rupees.
   - **Description** — what it was for.
   - **Payment mode** — Cash, UPI, Bank Transfer, Cheque, Card, Other.
   - **Payment status** — Paid, Unpaid, Partial.
   - **Bill / proof link** — optional link to the bill image.
   - **Remarks** — optional.
4. Press **Save entry**. You will see `Saved TXN-...` with the new ID.

The row is appended to the **Transactions** tab immediately. New rows are
marked `Web App` / `New` so they are distinguishable from the imported
historical rows.

**Duplicate protection:** if you press Save twice, or enter the same date,
project, type, amount, payee and category twice on the same day, the second
one is rejected with "Duplicate entry detected". This is deliberate.

---

## 5. The project dashboard

Open a project from the dropdown or from **Projects**. Each project page shows:

- **Project header** — ID, client, timeline, status.
- **Project Health** — Healthy / Watch / Over budget, from budget used.
- **Budget used** and **Transactions** gauges.
- **Finance cards** — PO, Invoices raised, Receipts, Balance.
- **Stat cards** — PO value, Invoice raised, Expenses, Customer receipts,
  Net cash, Budget remaining, Supplier payments, Outstanding (unpaid).
- **Category breakdown** — spend by category, with the ability to split a
  payment into parts.
- **Recent transactions** — the latest 12 for the project.
- **Documents** — invoices, POs and receipts attached to the project.
- **Project editor** — contract value, approved budget, dates, status, notes.

### PO, invoices and receipts

Use the **Edit PO**, **Edit Invoices** and **Edit Receipts** buttons above the
cards.

- **PO** — PO number, date, basic amount, GST, total, and line items.
- **Invoices** — invoice number, date, basic amount. GST is calculated at 18%.
- **Receipts** — date and amount received.

Saving these updates the project record: PO value becomes the PO total, and
Invoice raised becomes the invoiced total (basic + GST). These feed the stat
cards and the budget-used gauge.

The finance cards are stored in the workbook's **Finance** tab. The tab is
created automatically the first time you save one.

### Uploading and editing documents

In the **Documents** card on a project page:

- **Upload document** — pick Invoice or Purchase order, enter the number, date
  and amounts, choose the file, then **Save document**.
- **Edit** on any row — change the number, date, basic or GST. Leave the file
  empty to keep the current file, or choose a new one to replace it.
- **Remove** — deletes an uploaded document and its file.

Document details are stored in the workbook's **Documents** tab (including the
Google Drive file id and link), and the file itself is uploaded to Google
Drive. Every device sees the same documents. The tab is created automatically
on the first upload.

Setup for Drive uploads:

1. Enable the **Google Drive API** on the same Google Cloud project as the
   Sheets API.
2. Create a folder in Google Drive. A service account has no storage of its own,
   so the folder has to be created by a person.
3. Share that folder with the service account email as **Editor**.
4. Set `GOOGLE_DRIVE_FOLDER_ID` to the folder id (the part after `/folders/` in
   its URL), then redeploy.

Without `GOOGLE_DRIVE_FOLDER_ID`, uploads fail with a message naming that
variable rather than silently falling back.

### Splitting a payment

In the category breakdown you can split one payment into parts, each with its
own payee, amount and reason. Splits are stored in the **Splits** tab.

---

## 6. Projects

**Projects** lists every project with its spend, receipts, entry count and
budget bar.

- **New project** (Admin, Accountant, Site Engineer) — the server assigns the
  next ID (PRJ-004, PRJ-005, ...).
- Click a project to open its dashboard.

Current projects:

| ID | Name | Client | Status |
|---|---|---|---|
| PRJ-001 | Chengalpattu | Sharda Motors | Active |
| PRJ-002 | Hosur | To be confirmed | Active |
| PRJ-003 | Thirupur | To be confirmed | Active |

Contract value and approved budget are blank for all three. Fill them in from
the project editor once confirmed — until then "Budget remaining" and the
budget-used gauge have nothing to measure against.

---

## 7. Transactions

**Transactions** shows the full ledger, newest first. Filter by project, and
search. Each row shows date, project, type, category, payee, amount and
review status.

Historical rows imported from the old sheets are marked `Legacy Import` /
`Review required`. They are real figures but were never verified line by line.

---

## 8. Contractor & Payments

A vendor-wise roll-up of every expense: who was paid how much, and how many
times. Useful for checking a contractor's total before settling.

---

## 9. User Management (Admin)

Shows every user with role, assigned projects, active flag and whether a
password is set.

- Change a role with the dropdown on the user's card.
- "No password set" means that user cannot sign in yet.

To add a user, add a row to the workbook's **Users** tab:

`User ID | Full Name | Email | Role | Assigned Project IDs | Active | Password Hash`

Leave Password Hash empty, then have the Admin set the password from the app.

---

## 10. Where the data lives

| Tab | What it holds |
|---|---|
| Projects | One row per project |
| Transactions | One row per expense or income |
| Categories | Expense and income categories |
| Users | Accounts, roles, password hashes |
| Finance | PO, invoices and receipts per project |
| Documents | Uploaded PO / invoice metadata, Drive file id and link, and edits to the shipped documents |
| Splits | Sub-parts of a single payment |
| Dashboard Data | Live formulas — totals, budget, net cash |
| Chengalpattu / hosur / thirupur | Original legacy sheets, kept as source records |

Do not delete the legacy tabs. They are the audit trail for the imported rows.

---

## 11. Common problems

| Symptom | Cause and fix |
|---|---|
| "Wrong email or password" | Email not in Users tab, or row marked inactive, or password not set |
| "You do not have permission to add entries" | Your role is Viewer |
| "Duplicate entry detected" | The same entry already exists — check Transactions before retrying |
| "Could not write to the workbook" | The service account lost Editor access to the sheet, or the Sheets API is off |
| "Workbook not configured" | Environment variables missing in Vercel |
| Finance cards show old numbers | They are read from the Finance tab; if it is empty the app falls back to seed data |
| Budget bar shows "not set" | No contract value or approved budget on the project yet |

---

## 12. Before going live with staff

- [ ] Replace the five placeholder emails with real addresses (Users tab, column C)
- [ ] Have each person change their password
- [ ] Enter contract value and approved budget for PRJ-001, PRJ-002, PRJ-003
- [ ] Confirm the Thirupur expense total (₹2,00,340) against the sheet header (₹1,94,840)
- [ ] Add a payer to the three Thirupur income rows
- [ ] Review the 366 imported rows marked `Review required`
