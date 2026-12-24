/**
 * Iniya Enterprises â€” project CLI.
 *
 * Manage projects straight from the terminal against the master Google Sheet.
 *
 * Usage:
 *   node scripts/projects-cli.mjs list
 *   node scripts/projects-cli.mjs complete <PROJECT_ID>
 *   node scripts/projects-cli.mjs reopen   <PROJECT_ID>
 *   node scripts/projects-cli.mjs delete   <PROJECT_ID> [--dry-run]
 *
 * Credentials come from the environment (same names the app uses):
 *   GOOGLE_SHEET_ID
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL
 *   GOOGLE_PRIVATE_KEY   (with \n escapes on one line)
 *
 * `delete` removes the project's row from Projects, its transactions from
 * Transactions, and its rows from Finance and Documents when those tabs exist.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { SignJWT, importPKCS8 } = require("jose");

const SHEET_ID = process.env.GOOGLE_SHEET_ID;
const SA_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY;

const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

const args = process.argv.slice(2);
const command = (args[0] ?? "").toLowerCase();
const projectId = args[1] ?? "";
const DRY_RUN = args.includes("--dry-run");

function usage() {
  console.log(
    [
      "Usage: node scripts/projects-cli.mjs <command> [PROJECT_ID] [--dry-run]",
      "",
      "Commands:",
      "  list                 List every project with its status and totals",
      "  complete <ID>        Mark a project completed (data kept)",
      "  reopen   <ID>        Set a completed project back to Active",
      "  delete   <ID>        Delete the project and all of its transactions",
      "",
      "Options:",
      "  --dry-run            Show what would change, write nothing",
    ].join("\n"),
  );
}

if (!command || command === "help" || command === "--help" || command === "-h") {
  usage();
  process.exit(0);
}

if (!SHEET_ID || !SA_EMAIL || !PRIVATE_KEY) {
  console.error(
    "Missing GOOGLE_SHEET_ID / GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY.\n" +
      "Set them (same values as the Vercel environment) and run again.",
  );
  process.exit(1);
}

async function getToken() {
  const key = await importPKCS8(
    PRIVATE_KEY.includes("\\n") ? PRIVATE_KEY.replace(/\\n/g, "\n") : PRIVATE_KEY,
    "RS256",
  );
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(SA_EMAIL)
    .setAudience(TOKEN_URL)
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) throw new Error(`Token failed: ${await res.text()}`);
  return (await res.json()).access_token;
}

const token = await getToken();
const base = `${SHEETS_BASE}/${SHEET_ID}`;
const h = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

async function getValues(range) {
  const res = await fetch(
    `${base}/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE`,
    { headers: h },
  );
  if (!res.ok) throw new Error(`GET ${range} failed: ${await res.text()}`);
  return (await res.json()).values ?? [];
}

async function getSheetId(title) {
  const res = await fetch(`${base}?fields=sheets.properties`, { headers: h });
  const json = await res.json();
  const hit = (json.sheets ?? []).find((s) => s.properties.title === title);
  return hit ? hit.properties.sheetId : null;
}

/** Delete rows from a tab by 0-based data-row indexes (row 2 = index 0). */
async function deleteRows(title, indexes) {
  if (indexes.length === 0) return 0;
  const sheetId = await getSheetId(title);
  if (sheetId === null) return 0;
  const sorted = [...indexes].sort((a, b) => b - a);
  const requests = sorted.map((i) => ({
    deleteDimension: {
      range: { sheetId, dimension: "ROWS", startIndex: i + 1, endIndex: i + 2 },
    },
  }));
  const res = await fetch(`${base}:batchUpdate`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ requests }),
  });
  if (!res.ok) throw new Error(`batchUpdate ${title} failed: ${await res.text()}`);
  return indexes.length;
}

const num = (v) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[,â‚¹\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const str = (v) => String(v ?? "").trim();

// ---------------------------------------------------------------------------
// list
// ---------------------------------------------------------------------------
async function listProjects() {
  const projects = await getValues("Projects!A2:J");
  const tx = await getValues("Transactions!A2:Q");

  const byProject = {};
  for (const r of tx) {
    const id = str(r[2]);
    if (!id) continue;
    byProject[id] = byProject[id] || { rows: 0, expense: 0, income: 0 };
    byProject[id].rows++;
    const amt = num(r[8]);
    if (str(r[4]) === "Income") byProject[id].income += amt;
    else byProject[id].expense += amt;
  }

  console.log(
    `${"ID".padEnd(8)} ${"Project".padEnd(26)} ${"Status".padEnd(10)} ${"Rows".padStart(5)} ${"Expense".padStart(14)} ${"Income".padStart(14)}`,
  );
  console.log("-".repeat(84));
  for (const r of projects) {
    const id = str(r[0]);
    if (!id) continue;
    const t = byProject[id] ?? { rows: 0, expense: 0, income: 0 };
    console.log(
      `${id.padEnd(8)} ${str(r[1]).slice(0, 26).padEnd(26)} ${(str(r[8]) || "Active").padEnd(10)} ${String(t.rows).padStart(5)} ${t.expense.toLocaleString("en-IN").padStart(14)} ${t.income.toLocaleString("en-IN").padStart(14)}`,
    );
  }
}

// ---------------------------------------------------------------------------
// complete / reopen
// ---------------------------------------------------------------------------
async function setStatus(status) {
  const rows = await getValues("Projects!A2:J");
  const idx = rows.findIndex((r) => str(r[0]) === projectId);
  if (idx === -1) {
    console.error(`Project ${projectId} not found in the Projects tab.`);
    process.exit(1);
  }
  const v = rows[idx];
  const name = str(v[1]);
  const current = str(v[8]) || "Active";

  if (current === status) {
    console.log(`${projectId} ${name} is already ${status}. Nothing to change.`);
    return;
  }
  if (DRY_RUN) {
    console.log(`Dry run: ${projectId} ${name} would change ${current} -> ${status}.`);
    return;
  }

  // Column I is Project Status. +2: header row plus 1-based row numbering.
  const res = await fetch(
    `${base}/values/${encodeURIComponent(`Projects!I${idx + 2}`)}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: h,
      body: JSON.stringify({ values: [[status]] }),
    },
  );
  if (!res.ok) throw new Error(`Update failed: ${await res.text()}`);

  const after = await getValues(`Projects!A${idx + 2}:J${idx + 2}`);
  const now = str(after[0]?.[8]) || "Active";
  console.log(`${projectId} ${name}: ${current} -> ${now}`);
}

// ---------------------------------------------------------------------------
// delete
// ---------------------------------------------------------------------------
async function deleteProject() {
  const projects = await getValues("Projects!A2:J");
  const projIdx = projects
    .map((r, i) => (str(r[0]) === projectId ? i : -1))
    .filter((i) => i >= 0);
  if (projIdx.length === 0) {
    console.error(`Project ${projectId} not found in the Projects tab.`);
    process.exit(1);
  }

  const tx = await getValues("Transactions!A2:Q");
  const txIdx = tx
    .map((r, i) => (str(r[2]) === projectId ? i : -1))
    .filter((i) => i >= 0);

  async function rowsFor(range, col) {
    try {
      const rows = await getValues(range);
      return rows
        .map((r, i) => (str(r[col]) === projectId ? i : -1))
        .filter((i) => i >= 0);
    } catch {
      return [];
    }
  }
  const finIdx = await rowsFor("Finance!A2:M", 0);
  const docIdx = await rowsFor("Documents!A2:R", 0);

  const name = str(projects[projIdx[0]][1]);
  console.log(`Project ${projectId} (${name}):`);
  console.log(`  Projects rows    : ${projIdx.length}`);
  console.log(`  Transactions rows: ${txIdx.length}`);
  console.log(`  Finance rows     : ${finIdx.length}`);
  console.log(`  Documents rows   : ${docIdx.length}`);

  if (DRY_RUN) {
    console.log("Dry run - nothing deleted.");
    return;
  }

  await deleteRows("Projects", projIdx);
  await deleteRows("Transactions", txIdx);
  await deleteRows("Finance", finIdx);
  await deleteRows("Documents", docIdx);

  const afterProjects = await getValues("Projects!A2:J");
  const afterTx = await getValues("Transactions!A2:Q");
  const leftP = afterProjects.filter((r) => str(r[0]) === projectId).length;
  const leftT = afterTx.filter((r) => str(r[2]) === projectId).length;
  console.log(`\nDeleted. Remaining rows for ${projectId}: project=${leftP}, transactions=${leftT}`);
  console.log(
    `Projects left: ${afterProjects.filter((r) => str(r[0])).length}, transactions left: ${afterTx.filter((r) => str(r[0])).length}`,
  );
}

// ---------------------------------------------------------------------------
switch (command) {
  case "list":
    await listProjects();
    break;
  case "complete":
    if (!projectId) {
      console.error("complete needs a PROJECT_ID, e.g. complete PRJ-005");
      process.exit(1);
    }
    await setStatus("Completed");
    break;
  case "reopen":
    if (!projectId) {
      console.error("reopen needs a PROJECT_ID, e.g. reopen PRJ-005");
      process.exit(1);
    }
    await setStatus("Active");
    break;
  case "delete":
    if (!projectId) {
      console.error("delete needs a PROJECT_ID, e.g. delete PRJ-005");
      process.exit(1);
    }
    await deleteProject();
    break;
  default:
    console.error(`Unknown command: ${command}\n`);
    usage();
    process.exit(1);
}

