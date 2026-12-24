import { env } from "@/lib/env";
import { graphFetch, graphJson } from "@/lib/microsoft-graph/client";

const workbookBase = () =>
  `/drives/${env.driveId}/items/${env.workbookItemId}/workbook`;

interface WorkbookSession {
  id: string;
}

export async function createWorkbookSession(): Promise<string> {
  const res = await graphJson<WorkbookSession>(`${workbookBase()}/createSession`, {
    method: "POST",
    body: JSON.stringify({ persistChanges: false }),
  });
  return res.id;
}

export async function closeWorkbookSession(sessionId: string): Promise<void> {
  try {
    await graphFetch(`${workbookBase()}/closeSession`, {
      method: "POST",
      headers: { "workbook-session-id": sessionId },
      body: "{}",
    });
  } catch {
    // best effort close
  }
}

export interface TableRow<T> {
  index: number;
  values: T[];
}

interface TableRowsResponse {
  value: { index: number; values: unknown[][] }[];
  "@odata.nextLink"?: string;
}

export async function readTableRows<T = unknown>(
  tableName: string,
  sessionId?: string,
): Promise<TableRow<T>[]> {
  const rows: TableRow<T>[] = [];
  let path: string | null = `${workbookBase()}/tables/${tableName}/rows?$top=500`;

  while (path) {
    const res: TableRowsResponse = await graphJson<TableRowsResponse>(path, {
      headers: sessionId ? { "workbook-session-id": sessionId } : {},
    });
    for (const r of res.value) {
      rows.push({ index: r.index, values: r.values[0] as T[] });
    }
    path = res["@odata.nextLink"] ?? null;
  }

  return rows;
}

export async function appendTableRow(
  tableName: string,
  values: unknown[],
  sessionId?: string,
): Promise<void> {
  await graphFetch(`${workbookBase()}/tables/${tableName}/rows`, {
    method: "POST",
    headers: sessionId ? { "workbook-session-id": sessionId } : {},
    body: JSON.stringify({ values: [values] }),
  });
}

export async function updateTableRow(
  tableName: string,
  rowIndex: number,
  values: unknown[],
  sessionId?: string,
): Promise<void> {
  await graphFetch(
    `${workbookBase()}/tables/${tableName}/rows/${rowIndex}`,
    {
      method: "PATCH",
      headers: sessionId ? { "workbook-session-id": sessionId } : {},
      body: JSON.stringify({ values: [values] }),
    },
  );
}

/** Delete one row from a table by its zero-based index. */
export async function deleteTableRow(
  tableName: string,
  rowIndex: number,
  sessionId?: string,
): Promise<void> {
  await graphFetch(
    `${workbookBase()}/tables/${tableName}/rows/${rowIndex}`,
    {
      method: "DELETE",
      headers: sessionId ? { "workbook-session-id": sessionId } : {},
    },
  );
}

/** True when the workbook has a table with this name. */
export async function hasTable(tableName: string): Promise<boolean> {
  try {
    const res = await graphJson<{ value: { name: string }[] }>(
      `${workbookBase()}/tables`,
    );
    return (res.value ?? []).some((t) => t.name === tableName);
  } catch {
    return false;
  }
}

/**
 * Make sure a table exists in the workbook. Creates the worksheet if needed,
 * writes the header row, and adds the table over A1:<lastCol><lastRow>.
 * Returns without doing anything when the table is already there.
 */
export async function ensureTable(
  tableName: string,
  sheetName: string,
  headers: string[],
): Promise<void> {
  if (await hasTable(tableName)) return;

  // Create the worksheet if it is not there yet.
  const sheets = await graphJson<{ value: { name: string }[] }>(
    `${workbookBase()}/worksheets`,
  );
  const exists = (sheets.value ?? []).some((s) => s.name === sheetName);
  if (!exists) {
    await graphFetch(`${workbookBase()}/worksheets/add`, {
      method: "POST",
      body: JSON.stringify({ name: sheetName }),
    });
  }

  // Header row.
  const lastCol = String.fromCharCode(64 + headers.length);
  await graphFetch(
    `${workbookBase()}/worksheets/${encodeURIComponent(sheetName)}/range(address='A1:${lastCol}1')`,
    {
      method: "PATCH",
      body: JSON.stringify({ values: [headers] }),
    },
  );

  // Add the table over the header row.
  await graphJson(`${workbookBase()}/tables/add`, {
    method: "POST",
    body: JSON.stringify({
      address: `${sheetName}!A1:${lastCol}1`,
      hasHeaders: true,
    }),
  });
}

// In-process write serialization. Combined with workbook sessions and the
// retry/backoff in graphFetch this keeps concurrent appends from colliding.
let writeChain: Promise<unknown> = Promise.resolve();

export function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = writeChain.then(task, task);
  writeChain = run.catch(() => undefined);
  return run;
}
