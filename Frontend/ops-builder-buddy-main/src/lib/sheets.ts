const API_KEY = import.meta.env.VITE_GOOGLE_SHEETS_API_KEY as string | undefined;
const SHEET_ID = import.meta.env.VITE_SPREADSHEET_ID as string | undefined;
const APPS_SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined;

const BASE = "https://sheets.googleapis.com/v4/spreadsheets";

export function sheetsConfigured() {
  return Boolean(API_KEY && SHEET_ID);
}

export function appsScriptConfigured() {
  return Boolean(APPS_SCRIPT_URL);
}

export type SheetRow = Record<string, string>;

export async function readSheet(tab: string): Promise<SheetRow[]> {
  if (!sheetsConfigured()) throw new Error("Google Sheets credentials missing. Set VITE_GOOGLE_SHEETS_API_KEY and VITE_SPREADSHEET_ID in .env");
  const range = encodeURIComponent(tab);
  const res = await fetch(`${BASE}/${SHEET_ID}/values/${range}?key=${API_KEY}`);
  if (!res.ok) {
    const text = await res.text();
    // Treat "tab not found / unparseable range" as an empty sheet so callers
    // (e.g. DPR Log row count for next ID) keep working before the tab exists.
    if (res.status === 400 && /Unable to parse range/i.test(text)) {
      return [];
    }
    throw new Error(`Failed to read "${tab}": ${res.status} ${text}`);
  }
  const data = await res.json();
  if (import.meta.env.DEV) {
    try {
      console.debug("Google Sheets raw response for tab:", tab, data.values ? data.values.slice(0, 5) : data);
    } catch (e) {
      console.debug("Failed to log sheets response", e);
    }
  }
  const rows: string[][] = data.values || [];
  if (rows.length === 0) return [];
  const [header, ...body] = rows;
  return body.map((r) => {
    const obj: SheetRow = {};
    header.forEach((h, i) => { obj[h] = r[i] ?? ""; });
    return obj;
  });
}

/**
 * Appends a row to the given tab via a Google Apps Script web app.
 *
 * Deploy this script (Extensions → Apps Script → Deploy → Web app, "Execute as: Me",
 * "Who has access: Anyone") and put the /exec URL into VITE_APPS_SCRIPT_URL:
 *
 *   function doPost(e) {
 *     const body = JSON.parse(e.postData.contents);
 *     const ss = SpreadsheetApp.openById('YOUR_SPREADSHEET_ID');
 *     const sheet = ss.getSheetByName(body.tab);
 *     if (!sheet) return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Tab not found' })).setMimeType(ContentService.MimeType.JSON);
 *     sheet.appendRow(body.values);
 *     return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
 *   }
 *
 * Note: we send as text/plain to avoid a CORS preflight that Apps Script web apps reject.
 */
export async function appendRow(tab: string, values: (string | number)[]): Promise<void> {
  if (!APPS_SCRIPT_URL) {
    throw new Error("Submission URL not configured");
  }
  try {
    // Apps Script /exec returns a 302 redirect to script.googleusercontent.com
    // which fails CORS when mode is "cors". Use "no-cors" fire-and-forget:
    // the request reaches the server, but we can't read the response.
    await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ tab, values }),
      redirect: "follow",
    });
  } catch (err) {
    throw new Error(`Failed to submit: ${(err as Error).message}`);
  }
}
