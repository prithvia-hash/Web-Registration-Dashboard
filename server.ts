import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import ExcelJS from 'exceljs';
import { buildOverviewDatasetFromSheets } from './src/services/googleSheetsOverview.ts';
import type {
  GoogleCellData,
  GoogleColor,
  GoogleRowData,
} from './src/services/googleSheetsOverview.ts';
import { OVERVIEW_SPREADSHEET_ID } from './src/types/overview.ts';
import type { SheetTabMeta, TabMapping } from './src/types/overview.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface CachedWorkbook {
  fetchedAt: number;
  title: string;
  tabs: SheetTabMeta[];
  gridByTitle: Map<string, GoogleRowData[]>;
}

let cachedWorkbook: CachedWorkbook | null = null;
const CACHE_TTL_MS = 30_000;

function argbToGoogleColor(argb: string | undefined): GoogleColor | undefined {
  if (!argb || typeof argb !== 'string') return undefined;
  const hex = argb.replace(/^#/, '');
  const rgb = hex.length === 8 ? hex.slice(2) : hex.length === 6 ? hex : null;
  if (!rgb) return undefined;
  const r = parseInt(rgb.slice(0, 2), 16) / 255;
  const g = parseInt(rgb.slice(2, 4), 16) / 255;
  const b = parseInt(rgb.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return undefined;
  return { red: r, green: g, blue: b };
}

function extractDummyFunctionFallback(formula: string | undefined): string | null {
  if (!formula || typeof formula !== 'string') return null;
  if (!formula.includes('__xludf.DUMMYFUNCTION')) return null;
  // Google Sheets exports unsupported formulas as: IFERROR(__xludf.DUMMYFUNCTION("..."), "VALUE") or ,12345.0)
  const strMatch = formula.match(/,\s*"((?:[^"]|"")*)"\s*\)\s*$/);
  if (strMatch) {
    return strMatch[1].replace(/""/g, '"').trim();
  }
  const numMatch = formula.match(/,\s*(-?\d+(?:\.\d+)?)\s*\)\s*$/);
  if (numMatch) {
    return numMatch[1].trim();
  }
  return null;
}

function cellValueToGoogleCell(cell: ExcelJS.Cell): GoogleCellData {
  const result: GoogleCellData = {};
  const rawVal = cell.value;

  if (rawVal === null || rawVal === undefined) {
    return result;
  }

  let effective: unknown = rawVal;
  let formulaStr: string | undefined;
  if (typeof rawVal === 'object' && 'formula' in rawVal && typeof rawVal.formula === 'string') {
    formulaStr = rawVal.formula;
  }
  if (typeof rawVal === 'object' && 'result' in rawVal && rawVal.result !== undefined) {
    effective = rawVal.result;
  }

  // ExcelJS sometimes returns Invalid Date or null for Google Sheets __xludf.DUMMYFUNCTION results
  const isInvalidDate = effective instanceof Date && Number.isNaN(effective.getTime());
  if (
    formulaStr &&
    (effective === null || effective === undefined || effective === '' || isInvalidDate)
  ) {
    const fallback = extractDummyFunctionFallback(formulaStr);
    if (fallback !== null) {
      effective = fallback;
    } else if (isInvalidDate) {
      effective = '';
    }
  } else if (isInvalidDate) {
    effective = '';
  }

  if (effective === null || effective === undefined || effective === '') {
    // Still preserve fill color if present
  } else if (effective instanceof Date && !Number.isNaN(effective.getTime())) {
    if (effective.getUTCFullYear() <= 1900) {
      let hours = effective.getUTCHours();
      const minutes = effective.getUTCMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
      result.formattedValue = timeStr;
      result.effectiveValue = { stringValue: timeStr };
    } else {
      const iso = effective.toISOString().slice(0, 10);
      result.formattedValue = iso;
      result.effectiveValue = { stringValue: iso };
    }
  } else if (typeof effective === 'number') {
    result.formattedValue = String(effective);
    result.effectiveValue = { numberValue: effective };
  } else if (typeof effective === 'boolean') {
    result.formattedValue = effective ? 'TRUE' : 'FALSE';
    result.effectiveValue = { boolValue: effective };
  } else if (typeof effective === 'object' && effective !== null && 'error' in effective) {
    // Formula error object (e.g. #N/A, #REF!)
    if (formulaStr) {
      const fallback = extractDummyFunctionFallback(formulaStr);
      if (fallback) {
        result.formattedValue = fallback;
        result.effectiveValue = { stringValue: fallback };
      }
    }
  } else if (typeof effective === 'object' && effective !== null && 'richText' in effective) {
    const rt = (effective as { richText: { text: string }[] }).richText
      .map((part) => part.text)
      .join('');
    result.formattedValue = rt;
    result.effectiveValue = { stringValue: rt };
  } else if (typeof effective === 'object' && effective !== null && 'text' in effective) {
    const txt = String((effective as { text: unknown }).text);
    result.formattedValue = txt;
    result.effectiveValue = { stringValue: txt };
  } else if (typeof effective === 'object' && effective !== null) {
    // Unknown ExcelJS object value; avoid producing "[object Object]"
  } else {
    const str = String(effective).trim();
    result.formattedValue = str;
    result.effectiveValue = { stringValue: str };
  }

  const fill = cell.fill as ExcelJS.FillPattern | undefined;
  if (fill && fill.type === 'pattern' && fill.fgColor?.argb) {
    const col = argbToGoogleColor(fill.fgColor.argb);
    if (col) {
      result.effectiveFormat = { backgroundColor: col };
    }
  }

  return result;
}

async function fetchPublicSpreadsheetXlsx(): Promise<
  | { ok: true; workbook: CachedWorkbook }
  | { ok: false; requiresPublicSharing: boolean; reason: string }
> {
  let url = `https://docs.google.com/spreadsheets/d/${OVERVIEW_SPREADSHEET_ID}/export?format=xlsx`;
  const allowedHostSuffixes = ['.google.com', '.googleusercontent.com'];

  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return {
          ok: false,
          requiresPublicSharing: true,
          reason: 'Spreadsheet redirected without target location.',
        };
      }
      const nextUrl = new URL(location, url);
      if (nextUrl.hostname === 'accounts.google.com') {
        return {
          ok: false,
          requiresPublicSharing: true,
          reason:
            'Spreadsheet is currently restricted. Set Google Sheet sharing to "Anyone with the link" (Viewer) for automatic no-login syncing.',
        };
      }
      const allowed = allowedHostSuffixes.some(
        (suf) => nextUrl.hostname === suf.slice(1) || nextUrl.hostname.endsWith(suf)
      );
      if (!allowed) {
        return {
          ok: false,
          requiresPublicSharing: false,
          reason: 'Unexpected redirect host while fetching spreadsheet.',
        };
      }
      url = nextUrl.toString();
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        requiresPublicSharing: true,
        reason:
          'Spreadsheet is currently restricted. Set Google Sheet sharing to "Anyone with the link" (Viewer) for automatic no-login syncing.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        requiresPublicSharing: false,
        reason: `Google Sheets export failed with status ${res.status}.`,
      };
    }

    const arrayBuf = await res.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    // Verify ZIP/XLSX magic header ("PK")
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return {
        ok: false,
        requiresPublicSharing: true,
        reason:
          'Spreadsheet is currently restricted. Set Google Sheet sharing to "Anyone with the link" (Viewer) for automatic no-login syncing.',
      };
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(arrayBuf);

    const tabs: SheetTabMeta[] = [];
    const gridByTitle = new Map<string, GoogleRowData[]>();

    wb.worksheets.forEach((ws, idx) => {
      const title = ws.name;
      const rowCount = Math.min(ws.rowCount || 0, 5000);
      const colCount = Math.min(Math.max(ws.columnCount || 0, 74), 76);
      tabs.push({
        sheetId: ws.id ?? idx,
        title,
        rowCount: ws.rowCount || 0,
        columnCount: ws.columnCount || 0,
      });

      const rows: GoogleRowData[] = [];
      for (let r = 1; r <= rowCount; r++) {
        const wsRow = ws.getRow(r);
        const cells: GoogleCellData[] = [];
        for (let c = 1; c <= colCount; c++) {
          cells.push(cellValueToGoogleCell(wsRow.getCell(c)));
        }
        rows.push({ values: cells });
      }
      gridByTitle.set(title, rows);
    });

    const cached: CachedWorkbook = {
      fetchedAt: Date.now(),
      title: wb.title || 'Dashboard RG',
      tabs,
      gridByTitle,
    };
    cachedWorkbook = cached;
    return { ok: true, workbook: cached };
  }

  return {
    ok: false,
    requiresPublicSharing: false,
    reason: 'Too many redirects while fetching spreadsheet.',
  };
}

async function startServer() {
  const app = express();

  app.get('/api/overview-sheet', async (req, res) => {
    try {
      const force = req.query.force === '1';
      let customMapping: Partial<TabMapping> | undefined;
      if (typeof req.query.mapping === 'string' && req.query.mapping) {
        try {
          customMapping = JSON.parse(req.query.mapping) as Partial<TabMapping>;
        } catch {
          customMapping = undefined;
        }
      }

      if (
        !force &&
        cachedWorkbook &&
        Date.now() - cachedWorkbook.fetchedAt < CACHE_TTL_MS
      ) {
        const dataset = buildOverviewDatasetFromSheets(
          cachedWorkbook.title,
          cachedWorkbook.tabs,
          cachedWorkbook.gridByTitle,
          customMapping
        );
        return res.json({ ok: true, source: 'public-xlsx-cache', dataset });
      }

      const result = await fetchPublicSpreadsheetXlsx();
      if (!result.ok) {
        return res.json(result);
      }

      const dataset = buildOverviewDatasetFromSheets(
        result.workbook.title,
        result.workbook.tabs,
        result.workbook.gridByTitle,
        customMapping
      );
      return res.json({ ok: true, source: 'public-xlsx', dataset });
    } catch (err) {
      return res.json({
        ok: false,
        requiresPublicSharing: false,
        reason: err instanceof Error ? err.message : 'Unable to sync spreadsheet.',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
