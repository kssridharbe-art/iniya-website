/**
 * Iniya Enterprises — project CLI.
 *
 * Manage projects straight from the terminal against the master Google Sheet.
 *
 * Usage:
 *   node scripts/projects-cli.mjs list
 *   node scripts/projects-cli.mjs show   <PROJECT_ID>
 *   node scripts/projects-cli.mjs edit   <PROJECT_ID>
 *
 * `edit` opens an interactive menu for one project: change its details, mark
 * it completed / reopen it, or delete it. Complete and delete live only inside
 * that menu, so they cannot be triggered by a mistyped top-level command.
 *
 * Credentials come from the environment (same names the app uses):
 *   GOOGLE_SHEET_ID
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL
 *   GOOGLE_PRIVATE_KEY   (with \n escapes on one line)
 */
import { createRequire } from "node:module";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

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

function usage() {
  console.log(
    [
      "Usage: node scripts/projects-cli.mjs <command> [PROJECT_ID]",
      "",
      "Commands:",
      "  list                 List every project with its status and totals",
      "  show   <ID>          Show one project's details and totals",
      "  edit   <ID>          Open the project edit menu (details, complete, delete)",
      "",
      "Complete and delete are inside `edit`, so they cannot be run by accident.",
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

async function putValues(range, values) {
  const res = await fetch(
    `${base}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    { method: "PUT", headers: h, body: JSON.stringify({ values }) },
  );
  if (!res.ok) throw new Error(`PUT ${range} failed: ${await res.text()}`);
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
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const str = (v) => String(v ?? "").trim();

// ---------------------------------------------------------------------------
// Shared reads
// ---------------------------------------------------------------------------
async function loadProjects() {
  return getValues("Projects!A2:J");
}

async function loadTotals() {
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
  return byProject;
}

function findProject(rows, id) {
  const idx = rows.findIndex((r) => str(r[0]) === id);
  return idx === -1 ? null : { idx, row: rows[idx] };
}

// ---------------------------------------------------------------------------
// list
// ---------------------------------------------------------------------------
async function listProjects() {
  const projects = await loadProjects();
  const byProject = await loadTotals();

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
// show
// ---------------------------------------------------------------------------
async function showProject() {
  const rows = await loadProjects();
  const hit = findProject(rows, projectId);
  if (!hit) {
    console.error(`Project ${projectId} not found in the Projects tab.`);
    process.exit(1);
  }
  const v = hit.row;
  const t = (await loadTotals())[projectId] ?? { rows: 0, expense: 0, income: 0 };

  console.log(`Project ${str(v[0])} — ${str(v[1])}`);
  console.log(`  Client            : ${str(v[2]) || "—"}`);
  console.log(`  Location          : ${str(v[3]) || "—"}`);
  console.log(`  PO value          : ${num(v[4]).toLocaleString("en-IN")}`);
  console.log(`  Invoice raised    : ${num(v[5]).toLocaleString("en-IN")}`);
  console.log(`  Start date        : ${str(v[6]) || "—"}`);
  console.log(`  Target completion : ${str(v[7]) || "—"}`);
  console.log(`  Status            : ${str(v[8]) || "Active"}`);
  console.log(`  Notes             : ${str(v[9]) || "—"}`);
  console.log(`  Transactions      : ${t.rows} rows`);
  console.log(`  Expenses          : ${t.expense.toLocaleString("en-IN")}`);
  console.log(`  Income            : ${t.income.toLocaleString("en-IN")}`);
}

// ---------------------------------------------------------------------------
// edit — the only place complete / delete live
// ---------------------------------------------------------------------------
async function editProject() {
  const rows = await loadProjects();
  const hit = findProject(rows, projectId);
  if (!hit) {
    console.error(`Project ${projectId} not found in the Projects tab.`);
    process.exit(1);
  }

  // Read every line up front when input is not a terminal (piped/scripted
  // runs), because readline drops queued lines between questions there.
  // In a real terminal we ask one line at a time as usual.
  const interactive = Boolean(input.isTTY);
  let buffered = null;
  let rl = null;
  if (!interactive) {
    const text = await new Promise((resolve) => {
      let buf = "";
      input.setEncoding("utf8");
      input.on("data", (d) => (buf += d));
      input.on("end", () => resolve(buf));
      input.resume();
    });
    buffered = text.split(/\r?\n/);
    buffered.push(""); // trailing newline produces an empty final entry
  } else {
    rl = readline.createInterface({ input, output });
  }

  // Returns null when input ends, so the menu can exit cleanly.
  const ask = async (q) => {
    if (buffered) {
      output.write(q);
      const line = buffered.length ? buffered.shift() : null;
      return line === null || line === undefined ? null : String(line).trim();
    }
    try {
      return (await rl.question(q)).trim();
    } catch {
      return null;
    }
  };

  try {
    for (;;) {
      const fresh = findProject(await loadProjects(), projectId);
      if (!fresh) {
        console.log(`Project ${projectId} no longer exists.`);
        return;
      }
      const v = fresh.row;
      const status = str(v[8]) || "Active";
      const completed = status.toLowerCase() === "completed";

      console.log("");
      console.log(`── ${str(v[0])}  ${str(v[1])}  [${status}] ──`);
      console.log("  1  Edit details (client, PO value, invoice raised, dates, notes)");
      console.log(`  2  ${completed ? "Reopen project (set Active)" : "Mark project completed"}`);
      console.log("  3  Delete project");
      console.log("  0  Exit");
      const choice = await ask("Choose: ");

      if (choice === null || choice === "0" || choice === "") return;

      if (choice === "1") {
        console.log("(press Enter to keep the current value)");
        const client = await ask(`Client [${str(v[2])}]: `);
        const po = await ask(`PO value [${num(v[4]) || ""}]: `);
        const raised = await ask(`Invoice raised [${num(v[5]) || ""}]: `);
        const start = await ask(`Start date [${str(v[6])}]: `);
        const target = await ask(`Target completion [${str(v[7])}]: `);
        const notes = await ask(`Notes [${str(v[9])}]: `);
        if ([client, po, raised, start, target, notes].some((x) => x === null)) {
          console.log("Input ended - nothing saved.");
          return;
        }

        const rowNumber = fresh.idx + 2;
        const merged = [
          str(v[0]),
          str(v[1]),
          client || str(v[2]),
          str(v[3]),
          po === "" ? (num(v[4]) || "") : num(po),
          raised === "" ? (num(v[5]) || "") : num(raised),
          start || str(v[6]),
          target || str(v[7]),
          status,
          notes || str(v[9]),
        ];
        await putValues(`Projects!A${rowNumber}:J${rowNumber}`, [merged]);
        console.log("Saved.");
        continue;
      }

      if (choice === "2") {
        const next = completed ? "Active" : "Completed";
        const confirm = await ask(`Set ${projectId} status to ${next}? (y/N) `);
        if (confirm === null || confirm.toLowerCase() !== "y") {
          console.log("Cancelled.");
          continue;
        }
        await putValues(`Projects!I${fresh.idx + 2}`, [[next]]);
        const after = await getValues(`Projects!A${fresh.idx + 2}:J${fresh.idx + 2}`);
        console.log(`${projectId} ${str(v[1])}: ${status} -> ${str(after[0]?.[8]) || "Active"}`);
        continue;
      }

      if (choice === "3") {
        const tx = await getValues("Transactions!A2:Q");
        const txIdx = tx
          .map((r, i) => (str(r[2]) === projectId ? i : -1))
          .filter((i) => i >= 0);
        const finIdx = await rowsFor("Finance!A2:M", 0);
        const docIdx = await rowsFor("Documents!A2:R", 0);

        console.log(`This deletes ${projectId} (${str(v[1])}):`);
        console.log(`  Projects rows    : 1`);
        console.log(`  Transactions rows: ${txIdx.length}`);
        console.log(`  Finance rows     : ${finIdx.length}`);
        console.log(`  Documents rows   : ${docIdx.length}`);
        const confirm = await ask(`Type the project ID to confirm delete: `);
        if (confirm === null || confirm !== projectId) {
          console.log("Cancelled - nothing deleted.");
          continue;
        }

        await deleteRows("Projects", [fresh.idx]);
        await deleteRows("Transactions", txIdx);
        await deleteRows("Finance", finIdx);
        await deleteRows("Documents", docIdx);
        console.log(`Deleted ${projectId}.`);
        return;
      }

      console.log("Unknown choice.");
    }
  } finally {
    if (rl) rl.close();
  }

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
}

// ---------------------------------------------------------------------------
switch (command) {
  case "list":
    await listProjects();
    break;
  case "show":
    if (!projectId) {
      console.error("show needs a PROJECT_ID, e.g. show PRJ-005");
      process.exit(1);
    }
    await showProject();
    break;
  case "edit":
    if (!projectId) {
      console.error("edit needs a PROJECT_ID, e.g. edit PRJ-005");
      process.exit(1);
    }
    await editProject();
    break;
  default:
    console.error(`Unknown command: ${command}\n`);
    usage();
    process.exit(1);
}
