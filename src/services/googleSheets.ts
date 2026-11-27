import {
  BmiStandard,
  Gender,
  MeasurementEntry,
  Student,
} from '../types/health';
import {
  calculateBmi,
  classifyBmi,
  getCurrentTimeLocal,
  getGenderLabel,
  getTodayLocalIso,
  PRIMARY_GRADE_LEVELS,
  sortEntriesDescending,
  sortStudents,
} from '../utils/bmi';

export interface DriveSpreadsheetItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SheetTabMeta[];
}

export class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

export const SOMDUL_SHEET_TABS = {
  RECORDS: 'บันทึกน้ำหนักส่วนสูง',
  STUDENTS: 'รายชื่อนักเรียน',
  GRADE_SUMMARY: 'สรุปชั้น อ.1-ป.6',
} as const;

async function googleFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let errorMessage = `Google API Error (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        errorMessage = errBody.error.message;
      }
    } catch {
      // Ignore parse failure
    }
    throw new GoogleApiError(errorMessage, response.status);
  }

  return response.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

export async function listUserSpreadsheets(
  accessToken: string,
  searchTerm = ''
): Promise<DriveSpreadsheetItem[]> {
  const escapedSearch = searchTerm.trim().replace(/'/g, "\\'");
  const baseQuery = "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
  const q = escapedSearch ? `${baseQuery} and name contains '${escapedSearch}'` : baseQuery;

  const params = new URLSearchParams({
    q,
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    fields: 'files(id,name,modifiedTime,webViewLink)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const data = await googleFetch<{ files?: DriveSpreadsheetItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return data.files ?? [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const cleanId = encodeURIComponent(extractSpreadsheetId(spreadsheetId));
  const data = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets ?? []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title ?? `Sheet${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange?: string
): Promise<string[][]> {
  const cleanId = encodeURIComponent(extractSpreadsheetId(spreadsheetId));
  const escapedTitle = sheetTitle.replace(/'/g, "''");
  const rangeExpr = cellRange ? `'${escapedTitle}'!${cellRange}` : `'${escapedTitle}'`;
  const fullRange = encodeURIComponent(rangeExpr);

  const data = await googleFetch<{ values?: unknown[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${cleanId}/values/${fullRange}`,
    accessToken
  );

  return (data.values ?? []).map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? '' : String(cell)))
  );
}

export async function createSomdulSpreadsheet(
  accessToken: string,
  title: string
): Promise<SpreadsheetMeta> {
  const safeTitle = title.trim() || 'สมดุล — บันทึกน้ำหนักและส่วนสูงนักเรียน';
  const payload = {
    properties: {
      title: safeTitle,
      locale: 'th_TH',
    },
    sheets: [
      { properties: { title: SOMDUL_SHEET_TABS.RECORDS } },
      { properties: { title: SOMDUL_SHEET_TABS.STUDENTS } },
      { properties: { title: SOMDUL_SHEET_TABS.GRADE_SUMMARY } },
    ],
  };

  const data = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? safeTitle,
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets ?? []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title ?? `Sheet${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function syncClassroomToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  students: Student[],
  entries: MeasurementEntry[],
  standard: BmiStandard
): Promise<{
  spreadsheetUrl?: string;
  studentsWritten: number;
  entriesWritten: number;
  summaryRowsWritten: number;
}> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const meta = await getSpreadsheetMetadata(accessToken, cleanId);
  const existingTitles = new Set(meta.sheets.map((s) => s.title));

  const requiredTabs = [
    SOMDUL_SHEET_TABS.RECORDS,
    SOMDUL_SHEET_TABS.STUDENTS,
    SOMDUL_SHEET_TABS.GRADE_SUMMARY,
  ];
  const missingTabs = requiredTabs.filter((tab) => !existingTitles.has(tab));

  if (missingTabs.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((tabTitle) => ({
            addSheet: {
              properties: { title: tabTitle },
            },
          })),
        }),
      }
    );
  }

  // Clear existing data in the 3 Somdul tabs safely without exceeding grid row limits
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: requiredTabs.map((tab) => `'${tab.replace(/'/g, "''")}'`),
      }),
    }
  );

  const studentsById = new Map<string, Student>();
  students.forEach((s) => studentsById.set(s.id, s));

  const sortedStudents = sortStudents(students);
  const sortedEntries = sortEntriesDescending(entries);

  // Latest entry per student for Students tab & Grade Summary tab
  const latestByStudentId = new Map<string, MeasurementEntry>();
  sortedEntries.forEach((entry) => {
    if (!latestByStudentId.has(entry.studentId)) {
      latestByStudentId.set(entry.studentId, entry);
    }
  });

  // 1. Records tab
  const recordHeaders = [
    'เลขที่/รหัส',
    'ชื่อนักเรียน',
    'เพศ',
    'ระดับชั้น',
    'ห้อง',
    'วันที่',
    'เวลา',
    'น้ำหนัก (กก.)',
    'ส่วนสูง (ซม.)',
    'BMI',
    'เกณฑ์สุขภาพ',
    'หมายเหตุ',
  ];
  const recordRows: Array<Array<string | number>> = sortedEntries.map((entry) => {
    const stu = studentsById.get(entry.studentId);
    const bmi = calculateBmi(entry.weightKg, entry.heightCm);
    const status = classifyBmi(bmi, standard).label;
    return [
      stu?.studentNumber ?? '',
      stu?.name ?? 'ไม่ระบุชื่อ',
      stu ? getGenderLabel(stu.gender) : '',
      stu?.grade ?? '',
      stu?.room ?? '',
      entry.date,
      entry.time,
      Number(entry.weightKg.toFixed(1)),
      Number(entry.heightCm.toFixed(1)),
      Number(bmi.toFixed(1)),
      status,
      entry.note ?? '',
    ];
  });

  // 2. Students roster tab
  const studentHeaders = [
    'เลขที่/รหัส',
    'ชื่อ-นามสกุล',
    'เพศ',
    'ระดับชั้น',
    'ห้อง',
    'เป้าหมายน้ำหนัก (กก.)',
    'น้ำหนักล่าสุด (กก.)',
    'ส่วนสูงล่าสุด (ซม.)',
    'BMI ล่าสุด',
    'วันที่บันทึกล่าสุด',
  ];
  const studentRows: Array<Array<string | number>> = sortedStudents.map((stu) => {
    const latest = latestByStudentId.get(stu.id);
    const bmi = latest ? calculateBmi(latest.weightKg, latest.heightCm) : '';
    return [
      stu.studentNumber ?? '',
      stu.name,
      getGenderLabel(stu.gender),
      stu.grade,
      stu.room,
      stu.targetWeightKg !== null ? Number(stu.targetWeightKg.toFixed(1)) : '',
      latest ? Number(latest.weightKg.toFixed(1)) : '',
      latest ? Number(latest.heightCm.toFixed(1)) : '',
      bmi !== '' ? Number(bmi.toFixed(1)) : '',
      latest?.date ?? '',
    ];
  });

  // 3. Grade summary tab (อ.1 - ป.6)
  const summaryHeaders = [
    'ระดับชั้น',
    'ชื่อเต็มระดับชั้น',
    'จำนวนห้อง',
    'นักเรียนชาย (คน)',
    'นักเรียนหญิง (คน)',
    'รวมทั้งหมด (คน)',
    'น้ำหนักเฉลี่ย (กก.)',
    'ส่วนสูงเฉลี่ย (ซม.)',
  ];
  const summaryRows: Array<Array<string | number>> = PRIMARY_GRADE_LEVELS.map((level) => {
    const group = students.filter((s) => s.grade === level.code);
    const rooms = new Set(group.map((s) => s.room));
    const maleCount = group.filter((s) => s.gender === 'male').length;
    const femaleCount = group.filter((s) => s.gender === 'female').length;
    const latestList = group
      .map((s) => latestByStudentId.get(s.id))
      .filter((e): e is MeasurementEntry => Boolean(e));
    const avgWeight =
      latestList.length > 0
        ? Number(
            (
              latestList.reduce((acc, e) => acc + e.weightKg, 0) / latestList.length
            ).toFixed(1)
          )
        : '';
    const avgHeight =
      latestList.length > 0
        ? Number(
            (
              latestList.reduce((acc, e) => acc + e.heightCm, 0) / latestList.length
            ).toFixed(1)
          )
        : '';
    return [
      level.code,
      level.fullName,
      rooms.size,
      maleCount,
      femaleCount,
      group.length,
      avgWeight,
      avgHeight,
    ];
  });

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cleanId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          {
            range: `'${SOMDUL_SHEET_TABS.RECORDS}'!A1`,
            values: [recordHeaders, ...recordRows],
          },
          {
            range: `'${SOMDUL_SHEET_TABS.STUDENTS}'!A1`,
            values: [studentHeaders, ...studentRows],
          },
          {
            range: `'${SOMDUL_SHEET_TABS.GRADE_SUMMARY}'!A1`,
            values: [summaryHeaders, ...summaryRows],
          },
        ],
      }),
    }
  );

  return {
    spreadsheetUrl: meta.spreadsheetUrl,
    studentsWritten: studentRows.length,
    entriesWritten: recordRows.length,
    summaryRowsWritten: summaryRows.length,
  };
}

function normalizeHeader(cell: string): string {
  return cell.trim().toLowerCase().replace(/\s+/g, '');
}

function findColIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const cand of candidates) {
    const idx = normalized.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseGenderValue(raw: string, nameHint: string): Gender {
  const val = raw.trim().toLowerCase();
  if (
    val === 'หญิง' ||
    val === 'female' ||
    val === 'f' ||
    val === 'girl' ||
    val.startsWith('ด.ญ') ||
    val.startsWith('น.ส')
  ) {
    return 'female';
  }
  if (
    val === 'ชาย' ||
    val === 'male' ||
    val === 'm' ||
    val === 'boy' ||
    val.startsWith('ด.ช')
  ) {
    return 'male';
  }
  if (nameHint.trim().startsWith('ด.ญ') || nameHint.trim().startsWith('น.ส')) {
    return 'female';
  }
  return 'male';
}

function normalizeDateString(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Support DD/MM/YYYY (including Buddhist Era 25xx)
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    let year = Number(dmy[3]);
    if (year > 2400) year -= 543;
    return `${year}-${month}-${day}`;
  }
  return getTodayLocalIso();
}

export interface ParsedSheetImport {
  students: Student[];
  entries: MeasurementEntry[];
  skippedRows: number;
}

export function parseClassroomRowsFromSheet(rows: string[][]): ParsedSheetImport {
  if (rows.length < 2) {
    return { students: [], entries: [], skippedRows: 0 };
  }

  const headers = rows[0];
  const colNumber = findColIndex(headers, ['เลขที่', 'รหัส', 'studentno', 'number', 'no']);
  const colName = findColIndex(headers, ['ชื่อ', 'name', 'student']);
  const colGender = findColIndex(headers, ['เพศ', 'gender', 'sex']);
  const colGrade = findColIndex(headers, ['ระดับชั้น', 'ชั้น', 'grade', 'class']);
  const colRoom = findColIndex(headers, ['ห้อง', 'room']);
  const colDate = findColIndex(headers, ['วันที่', 'date']);
  const colTime = findColIndex(headers, ['เวลา', 'time']);
  const colWeight = findColIndex(headers, ['น้ำหนัก', 'weight']);
  const colHeight = findColIndex(headers, ['ส่วนสูง', 'height']);
  const colTarget = findColIndex(headers, ['เป้าหมาย', 'target']);
  const colNote = findColIndex(headers, ['หมายเหตุ', 'note', 'remark']);

  if (colName === -1) {
    return { students: [], entries: [], skippedRows: rows.length - 1 };
  }

  const now = Date.now();
  const studentMap = new Map<string, Student>();
  const parsedEntries: MeasurementEntry[] = [];
  let skippedRows = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const name = (row[colName] ?? '').trim();
    if (!name) {
      skippedRows += 1;
      continue;
    }

    const studentNumber = colNumber !== -1 ? (row[colNumber] ?? '').trim() : '';
    const grade = colGrade !== -1 && row[colGrade]?.trim() ? row[colGrade].trim() : 'ป.1';
    const room = colRoom !== -1 && row[colRoom]?.trim() ? row[colRoom].trim() : '1';
    const genderRaw = colGender !== -1 ? row[colGender] ?? '' : '';
    const gender = parseGenderValue(genderRaw, name);

    const targetRaw = colTarget !== -1 ? Number(row[colTarget]) : NaN;
    const targetWeightKg =
      Number.isFinite(targetRaw) && targetRaw >= 5 && targetRaw <= 250
        ? Number(targetRaw.toFixed(1))
        : null;

    const key = `${name.toLowerCase()}__${grade}__${room}`;
    let student = studentMap.get(key);
    if (!student) {
      student = {
        id: `sheet-stu-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        studentNumber: studentNumber || undefined,
        name,
        gender,
        grade,
        room,
        targetWeightKg,
        createdAt: now + i,
      };
      studentMap.set(key, student);
    }

    const weightRaw = colWeight !== -1 ? Number(row[colWeight]) : NaN;
    const heightRaw = colHeight !== -1 ? Number(row[colHeight]) : NaN;
    if (
      Number.isFinite(weightRaw) &&
      Number.isFinite(heightRaw) &&
      weightRaw >= 5 &&
      weightRaw <= 300 &&
      heightRaw >= 50 &&
      heightRaw <= 250
    ) {
      const dateStr =
        colDate !== -1 && row[colDate]?.trim()
          ? normalizeDateString(row[colDate])
          : getTodayLocalIso();
      const timeStr =
        colTime !== -1 && /^\d{1,2}:\d{2}/.test((row[colTime] ?? '').trim())
          ? row[colTime].trim().slice(0, 5)
          : getCurrentTimeLocal();
      const note = colNote !== -1 ? (row[colNote] ?? '').trim() : '';

      parsedEntries.push({
        id: `sheet-entry-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        studentId: student.id,
        date: dateStr,
        time: timeStr,
        weightKg: Number(weightRaw.toFixed(1)),
        heightCm: Number(heightRaw.toFixed(1)),
        note: note || undefined,
        createdAt: now + 1000 + i,
      });
    }
  }

  return {
    students: Array.from(studentMap.values()),
    entries: parsedEntries,
    skippedRows,
  };
}

export function mergeClassroomData(
  existingStudents: Student[],
  existingEntries: MeasurementEntry[],
  imported: ParsedSheetImport
): {
  students: Student[];
  entries: MeasurementEntry[];
  addedStudents: number;
  addedEntries: number;
} {
  const nextStudents = [...existingStudents];
  const existingByKey = new Map<string, Student>();
  existingStudents.forEach((s) => {
    existingByKey.set(`${s.name.trim().toLowerCase()}__${s.grade}__${s.room}`, s);
  });

  const idRemap = new Map<string, string>();
  let addedStudents = 0;

  imported.students.forEach((impStu) => {
    const key = `${impStu.name.trim().toLowerCase()}__${impStu.grade}__${impStu.room}`;
    const existing = existingByKey.get(key);
    if (existing) {
      idRemap.set(impStu.id, existing.id);
    } else {
      nextStudents.push(impStu);
      existingByKey.set(key, impStu);
      idRemap.set(impStu.id, impStu.id);
      addedStudents += 1;
    }
  });

  const existingEntrySignatures = new Set(
    existingEntries.map(
      (e) => `${e.studentId}__${e.date}__${e.time}__${e.weightKg.toFixed(1)}__${e.heightCm.toFixed(1)}`
    )
  );

  const nextEntries = [...existingEntries];
  let addedEntries = 0;

  imported.entries.forEach((impEntry) => {
    const mappedStudentId = idRemap.get(impEntry.studentId) ?? impEntry.studentId;
    const sig = `${mappedStudentId}__${impEntry.date}__${impEntry.time}__${impEntry.weightKg.toFixed(1)}__${impEntry.heightCm.toFixed(1)}`;
    if (!existingEntrySignatures.has(sig)) {
      nextEntries.push({
        ...impEntry,
        studentId: mappedStudentId,
      });
      existingEntrySignatures.add(sig);
      addedEntries += 1;
    }
  });

  return {
    students: nextStudents,
    entries: nextEntries,
    addedStudents,
    addedEntries,
  };
}

