import { getValues, updateValues } from "@/lib/google-sheets/client";
import type { Transaction } from "@/types";

/**
 * Site-tab sync.
 *
 * The master Google Sheet keeps a per-site ledger tab (Chengalpattu, hosur,
 * thirupur, MRV or FSL Chengalpattu, SA, SA Material) laid out as a grid:
 * one row per date, one column per category. Those tabs carry the SUM totals
 * the site sheets have always shown.
 *
 * When a new Expense is entered in the app it lands in the Transactions tab
 * (the master record). This module also writes the amount into the matching
 * site tab — the row for that date, the column for that category — so the
 * site ledger and its totals stay in step.
 *
 * Best effort: a sync failure never fails the entry. Unknown categories or
 * unknown projects are skipped.
 */

interface SiteTabLayout {
  tab: string;
  headerRow: number;
  dateCol: string; // column letter
  firstDataRow: number;
  lastDataRow: number; // SUM formulas cover up to this row
  categoryCols: Record<string, string>; // normalised category -> column letter
  remarksCol: string;
  /** Column that holds money received (income). Absent on tabs with no income column. */
  incomeCol?: string;
  /**
   * Cell that shows the income total (e.g. "B4"). When it holds a plain number
   * the sync adds to it; when it holds a SUM formula the sync leaves it alone
   * (except Chengalpattu, whose range is widened to cover the data rows).
   */
  incomeTotalCell?: string;
}

/** Normalise a category label for matching (case, spacing, punctuation). */
function norm(s: string): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function colLetter(index: number): string {
  let n = index;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

/** YYYY-MM-DD -> Google Sheets serial date (days since 1899-12-30). */
function toSerial(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.round(ms / 86400000) + 25569;
}

const LAYOUTS: SiteTabLayout[] = [
  {
    tab: "Chengalpattu",
    headerRow: 3,
    dateCol: "B",
    firstDataRow: 4,
    lastDataRow: 200,
    remarksCol: "V",
    incomeCol: "A",
    incomeTotalCell: "A3",
    categoryCols: {
      vehicle: "C", sendhur: "D", fab: "E", aakash: "F", food: "G", jp: "H",
      cement: "I", jothi: "J", ramesh: "K", "m sand": "L", room: "M",
      earth: "N", crane: "O", welder: "P", karthikeyan: "Q", ayyappan: "R",
      ankit: "S", manpower: "T", material: "U",
    },
  },
  {
    tab: "hosur",
    headerRow: 3,
    dateCol: "B",
    firstDataRow: 4,
    lastDataRow: 200,
    remarksCol: "W",
    incomeCol: "A",
    categoryCols: {
      vehicle: "C", "m sand": "D", welder: "E", bala: "F", electrician: "G",
      "s r trader": "H", karthi: "I", food: "J", concert: "K", cement: "L",
      jcb: "M", reddy: "N", room: "O", mullai: "P", "dc work": "Q",
      paint: "R", crane: "S", material: "T", kannan: "U", manpower: "V",
    },
  },
  {
    tab: "thirupur",
    headerRow: 5,
    dateCol: "C",
    firstDataRow: 6,
    lastDataRow: 200,
    remarksCol: "M",
    incomeCol: "B",
    incomeTotalCell: "B4",
    categoryCols: {
      kishan: "D", room: "E", food: "F", travel: "G", manpower: "H",
      "mari raj": "I", crane: "J", "kanan sal": "K", material: "L",
    },
  },
  {
    tab: "MRV or FSL Chengalpattu",
    headerRow: 6,
    dateCol: "D",
    firstDataRow: 7,
    lastDataRow: 200,
    remarksCol: "I",
    categoryCols: {
      manoj: "E", karthikeyan: "F", food: "G", material: "H",
    },
  },
  {
    tab: "SA",
    headerRow: 4,
    dateCol: "C",
    firstDataRow: 5,
    lastDataRow: 200,
    remarksCol: "R",
    incomeCol: "B",
    incomeTotalCell: "B3",
    categoryCols: {
      "m sand": "D", manpower: "E", welder: "F", cement: "G", room: "H",
      reddy: "I", karthi: "J", food: "K", piling: "L", crane: "M",
      lifting: "N", vehicle: "O", "tamil enterprises": "P", material: "Q",
    },
  },
  {
    tab: "SA Material",
    headerRow: 3,
    dateCol: "B",
    firstDataRow: 4,
    lastDataRow: 200,
    remarksCol: "E",
    categoryCols: {
      "tamil enterprises": "C", material: "D",
    },
  },
  {
    tab: "pondi",
    headerRow: 5,
    dateCol: "C",
    firstDataRow: 6,
    lastDataRow: 200,
    remarksCol: "J",
    categoryCols: {
      vehicle: "D", fencing: "E", food: "F", travel: "G",
      manpower: "H", material: "I",
    },
  },
];

/** Project ID -> site tab name. */
const PROJECT_TAB: Record<string, string> = {
  "PRJ-001": "Chengalpattu",
  "PRJ-002": "hosur",
  "PRJ-003": "thirupur",
  "PRJ-004": "MRV or FSL Chengalpattu",
  "PRJ-005": "SA",
  "PRJ-006": "SA Material",
  "PRJ-007": "pondi",
};

/** Category aliases the app uses that differ from the site-tab headers. */
const CATEGORY_ALIASES: Record<string, string> = {
  "vehicle transport": "vehicle",
  "vehicle transport food": "vehicle",
  "m sand": "m sand",
  "msand": "m sand",
  "plant machinery": "crane",
  "plant and machinery": "crane",
  "civil work": "material",
  "salary": "manpower",
  "accommodation": "room",
  "electrical": "material",
  "other": "",
};

function layoutFor(projectId: string): SiteTabLayout | null {
  const tab = PROJECT_TAB[projectId];
  if (!tab) return null;
  return LAYOUTS.find((l) => l.tab === tab) ?? null;
}

function categoryColumn(layout: SiteTabLayout, category: string): string | null {
  const key = norm(category);
  if (layout.categoryCols[key]) return layout.categoryCols[key];
  const alias = CATEGORY_ALIASES[key];
  if (alias && layout.categoryCols[alias]) return layout.categoryCols[alias];
  return null;
}

/**
 * Write one expense into its site tab: the row for the transaction date, the
 * column for its category. Adds to any amount already in that cell.
 * Returns true when a cell was written.
 */
export async function syncExpenseToSiteTab(t: Transaction): Promise<boolean> {
  if (t.transactionType !== "Expense") return false;
  const layout = layoutFor(t.projectId);
  if (!layout) return false;

  const col = categoryColumn(layout, t.category);
  if (!col) return false;

  const serial = toSerial(t.transactionDate);
  if (serial === null) return false;

  const amount = Number(t.amount);
  if (!Number.isFinite(amount) || amount <= 0) return false;

  // Read the date column and the target category column for the data range.
  const dateRange = await getValues(
    `${layout.tab}!${layout.dateCol}${layout.firstDataRow}:${layout.dateCol}${layout.lastDataRow}`,
  );
  const catRange = await getValues(
    `${layout.tab}!${col}${layout.firstDataRow}:${col}${layout.lastDataRow}`,
  );

  // Find the row whose date matches.
  let rowIndex = -1;
  for (let i = 0; i < dateRange.length; i++) {
    const v = dateRange[i]?.[0];
    const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[,₹\s]/g, ""));
    if (Number.isFinite(n) && Math.round(n) === serial) {
      rowIndex = i;
      break;
    }
  }

  // No row for that date: use the first empty date row, else append a new row
  // at the end of the tab's data.
  if (rowIndex === -1) {
    for (let i = 0; i < dateRange.length; i++) {
      const v = dateRange[i]?.[0];
      if (v === "" || v === null || v === undefined) {
        rowIndex = i;
        break;
      }
    }
  }
  if (rowIndex === -1) {
    // Every date row is filled: write the new date into the row just after
    // the last one with a date, and put the amount in its category column.
    let lastFilled = -1;
    for (let i = 0; i < dateRange.length; i++) {
      const v = dateRange[i]?.[0];
      if (v !== "" && v !== null && v !== undefined) lastFilled = i;
    }
    if (lastFilled < 0) return false;
    const appendRow = layout.firstDataRow + lastFilled + 1;
    if (appendRow > layout.lastDataRow) return false;
    await updateValues(`${layout.tab}!${layout.dateCol}${appendRow}`, [[serial]]);
    await updateValues(`${layout.tab}!${col}${appendRow}`, [[amount]]);
    return true;
  }

  const sheetRow = layout.firstDataRow + rowIndex;
  const existing = catRange[rowIndex]?.[0];
  const current =
    typeof existing === "number"
      ? existing
      : Number(String(existing ?? "").replace(/[,₹\s]/g, "")) || 0;

  // Write the date (if the row was empty) and the new category total.
  if (dateRange[rowIndex]?.[0] === "" || dateRange[rowIndex]?.[0] === null || dateRange[rowIndex]?.[0] === undefined) {
    await updateValues(`${layout.tab}!${layout.dateCol}${sheetRow}`, [[serial]]);
  }
  await updateValues(`${layout.tab}!${col}${sheetRow}`, [[current + amount]]);

  return true;
}

/**
 * Write one Income into its site tab: the row for the transaction date, the
 * income column (money received). Adds to any amount already in that cell.
 * Tabs with no income column (MRV, SA Material) are skipped.
 */
export async function syncIncomeToSiteTab(t: Transaction): Promise<boolean> {
  if (t.transactionType !== "Income") return false;
  const layout = layoutFor(t.projectId);
  if (!layout || !layout.incomeCol) return false;

  const serial = toSerial(t.transactionDate);
  if (serial === null) return false;

  const amount = Number(t.amount);
  if (!Number.isFinite(amount) || amount <= 0) return false;

  const dateRange = await getValues(
    `${layout.tab}!${layout.dateCol}${layout.firstDataRow}:${layout.dateCol}${layout.lastDataRow}`,
  );
  const incRange = await getValues(
    `${layout.tab}!${layout.incomeCol}${layout.firstDataRow}:${layout.incomeCol}${layout.lastDataRow}`,
  );

  let rowIndex = -1;
  for (let i = 0; i < dateRange.length; i++) {
    const v = dateRange[i]?.[0];
    const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[,₹\s]/g, ""));
    if (Number.isFinite(n) && Math.round(n) === serial) {
      rowIndex = i;
      break;
    }
  }
  if (rowIndex === -1) {
    for (let i = 0; i < dateRange.length; i++) {
      const v = dateRange[i]?.[0];
      if (v === "" || v === null || v === undefined) {
        rowIndex = i;
        break;
      }
    }
  }
  if (rowIndex === -1) {
    // Every date row is filled: append the new date after the last dated row.
    let lastFilled = -1;
    for (let i = 0; i < dateRange.length; i++) {
      const v = dateRange[i]?.[0];
      if (v !== "" && v !== null && v !== undefined) lastFilled = i;
    }
    if (lastFilled < 0) return false;
    const appendRow = layout.firstDataRow + lastFilled + 1;
    if (appendRow > layout.lastDataRow) return false;
    await updateValues(`${layout.tab}!${layout.dateCol}${appendRow}`, [[serial]]);
    await updateValues(`${layout.tab}!${layout.incomeCol}${appendRow}`, [[amount]]);
    return true;
  }

  const sheetRow = layout.firstDataRow + rowIndex;
  const existing = incRange[rowIndex]?.[0];
  const current =
    typeof existing === "number"
      ? existing
      : Number(String(existing ?? "").replace(/[,₹\s]/g, "")) || 0;

  if (dateRange[rowIndex]?.[0] === "" || dateRange[rowIndex]?.[0] === null || dateRange[rowIndex]?.[0] === undefined) {
    await updateValues(`${layout.tab}!${layout.dateCol}${sheetRow}`, [[serial]]);
  }
  await updateValues(`${layout.tab}!${layout.incomeCol}${sheetRow}`, [[current + amount]]);

  // Keep the income total cell in step. A plain number is incremented; a SUM
  // formula with a short range (Chengalpattu A3 = SUM(A4:A61)) is widened so
  // it covers every data row.
  if (layout.incomeTotalCell) {
    try {
      const cell = `${layout.tab}!${layout.incomeTotalCell}`;
      const formula = (await getValues(cell, "FORMULA"))[0]?.[0];
      const text = String(formula ?? "");
      if (text.startsWith("=")) {
        const m = /^=SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)$/i.exec(text.trim());
        if (m && Number(m[4]) < layout.lastDataRow) {
          await updateValues(cell, [
            [`=SUM(${m[1]}${m[2]}:${m[3]}${layout.lastDataRow})`],
          ]);
        }
      } else {
        const total = Number(String(formula ?? "").replace(/[,₹\s]/g, "")) || 0;
        await updateValues(cell, [[total + amount]]);
      }
    } catch (e) {
      console.error("Income total cell update failed", e);
    }
  }

  return true;
}

export { colLetter, toSerial, layoutFor, categoryColumn, LAYOUTS, PROJECT_TAB };
