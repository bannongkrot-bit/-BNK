import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  Search,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { BmiStandard, MeasurementEntry, Student } from '../types/health';
import {
  clearAccessToken,
  formatGoogleAuthError,
  getAccessToken,
  googleSignIn,
  logoutGoogle,
} from '../services/googleAuth';
import {
  createSomdulSpreadsheet,
  DriveSpreadsheetItem,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  GoogleApiError,
  listUserSpreadsheets,
  mergeClassroomData,
  parseClassroomRowsFromSheet,
  readSheetValues,
  SOMDUL_SHEET_TABS,
  SpreadsheetMeta,
  syncClassroomToSpreadsheet,
} from '../services/googleSheets';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  user: User | null;
  hasAccessToken: boolean;
  students: Student[];
  entries: MeasurementEntry[];
  bmiStandard: BmiStandard;
  onClose: () => void;
  onAuthChanged: (hasToken: boolean) => void;
  onImportData: (
    nextStudents: Student[],
    nextEntries: MeasurementEntry[],
    summaryText: string
  ) => void;
  onNotify: (message: string) => void;
}

type ModalTab = 'sync' | 'import';

type PendingMutation =
  | { type: 'create'; title: string }
  | { type: 'sync'; spreadsheetId: string; spreadsheetTitle: string }
  | { type: 'import_replace'; tabTitle: string }
  | null;

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  isOpen,
  user,
  hasAccessToken,
  students,
  entries,
  bmiStandard,
  onClose,
  onAuthChanged,
  onImportData,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('sync');
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    url?: string;
  } | null>(null);

  // Drive file list & selection
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetItem[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [manualIdInput, setManualIdInput] = useState('');

  // Selected spreadsheet & sheet tabs
  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [selectedSheetTab, setSelectedSheetTab] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Create new spreadsheet form
  const [newSheetTitle, setNewSheetTitle] = useState(
    'สมดุล — บันทึกน้ำหนักและส่วนสูงนักเรียน'
  );
  const [isMutating, setIsMutating] = useState(false);
  const [pendingMutation, setPendingMutation] = useState<PendingMutation>(null);
  const [needsReconsent, setNeedsReconsent] = useState(false);
  const initialLoadedRef = useRef(false);

  const LINKED_SHEET_STORAGE_KEY = 'somdul_linked_sheet_id_v1';

  const handleApiFailure = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof GoogleApiError) {
        if (err.status === 401) {
          clearAccessToken();
          onAuthChanged(false);
          setNeedsReconsent(false);
          setErrorMessage('สิทธิ์การเชื่อมต่อ Google หมดอายุ กรุณาลงชื่อเข้าใช้อีกครั้ง');
          return;
        }
        if (err.status === 403) {
          const lower = err.message.toLowerCase();
          if (lower.includes('scope') || lower.includes('insufficient') || lower.includes('permission')) {
            setNeedsReconsent(true);
            setErrorMessage('บัญชีนี้ยังไม่ได้ให้สิทธิ์เข้าถึง Google Sheets/Drive ครบถ้วน กรุณากด "อนุญาตสิทธิ์ใหม่"');
            return;
          }
        }
      }
      const msg = err instanceof Error ? err.message : fallbackMessage;
      setErrorMessage(msg);
    },
    [onAuthChanged]
  );

  const selectSpreadsheet = useCallback(
    async (spreadsheetId: string) => {
      const token = getAccessToken();
      if (!token) return;
      const cleanId = extractSpreadsheetId(spreadsheetId);
      if (!cleanId) {
        setErrorMessage('กรุณาระบุรหัสหรือลิงก์ Google Sheets ให้ถูกต้อง');
        return;
      }
      setMetaLoading(true);
      setErrorMessage(null);
      setSuccessInfo(null);
      try {
        const meta = await getSpreadsheetMetadata(token, cleanId);
        setSelectedMeta(meta);
        try {
          localStorage.setItem(LINKED_SHEET_STORAGE_KEY, meta.spreadsheetId);
        } catch {
          // Ignore storage error
        }
        const preferredTab =
          meta.sheets.find((s) => s.title === SOMDUL_SHEET_TABS.RECORDS)?.title ??
          meta.sheets[0]?.title ??
          '';
        setSelectedSheetTab(preferredTab);
      } catch (err) {
        handleApiFailure(err, 'ไม่สามารถเปิดข้อมูลสเปรดชีตนี้ได้');
      } finally {
        setMetaLoading(false);
      }
    },
    [handleApiFailure]
  );

  const loadSpreadsheets = useCallback(
    async (query = '') => {
      const token = getAccessToken();
      if (!token) return;
      setFilesLoading(true);
      setErrorMessage(null);
      try {
        const files = await listUserSpreadsheets(token, query);
        setDriveFiles(files);
        setNeedsReconsent(false);
      } catch (err) {
        handleApiFailure(err, 'ไม่สามารถโหลดรายการไฟล์จาก Google Drive ได้');
      } finally {
        setFilesLoading(false);
      }
    },
    [handleApiFailure]
  );

  const loadPreviewForTab = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      const token = getAccessToken();
      if (!token || !tabTitle) return;
      setPreviewLoading(true);
      setErrorMessage(null);
      try {
        const rows = await readSheetValues(token, spreadsheetId, tabTitle);
        setPreviewRows(rows);
      } catch (err) {
        handleApiFailure(err, 'ไม่สามารถอ่านข้อมูลจากแท็บที่เลือกได้');
        setPreviewRows([]);
      } finally {
        setPreviewLoading(false);
      }
    },
    [handleApiFailure]
  );

  useEffect(() => {
    if (!isOpen) {
      setPendingMutation(null);
      setErrorMessage(null);
      initialLoadedRef.current = false;
      return;
    }
    if (user && hasAccessToken && !initialLoadedRef.current) {
      initialLoadedRef.current = true;
      void loadSpreadsheets();
      if (!selectedMeta) {
        try {
          const savedId = localStorage.getItem(LINKED_SHEET_STORAGE_KEY);
          if (savedId) {
            void selectSpreadsheet(savedId);
          }
        } catch {
          // Ignore storage error
        }
      }
    }
  }, [isOpen, user, hasAccessToken, selectedMeta, loadSpreadsheets, selectSpreadsheet]);

  useEffect(() => {
    if (isOpen && user && hasAccessToken && selectedMeta && selectedSheetTab && activeTab === 'import') {
      loadPreviewForTab(selectedMeta.spreadsheetId, selectedSheetTab);
    }
  }, [isOpen, user, hasAccessToken, selectedMeta, selectedSheetTab, activeTab, loadPreviewForTab]);

  const parsedPreview = useMemo(() => {
    return parseClassroomRowsFromSheet(previewRows);
  }, [previewRows]);

  const handleGoogleLogin = async (forceConsent = false) => {
    setAuthLoading(true);
    setErrorMessage(null);
    setNeedsReconsent(false);
    try {
      await googleSignIn(forceConsent);
      initialLoadedRef.current = true;
      onAuthChanged(true);
      await loadSpreadsheets();
      try {
        const savedId = localStorage.getItem(LINKED_SHEET_STORAGE_KEY);
        if (savedId) {
          await selectSpreadsheet(savedId);
        }
      } catch {
        // Ignore storage error
      }
    } catch (err) {
      setErrorMessage(formatGoogleAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutGoogle();
    onAuthChanged(false);
    initialLoadedRef.current = false;
    setDriveFiles([]);
    setSelectedMeta(null);
    setPreviewRows([]);
    setSuccessInfo(null);
    setPendingMutation(null);
    setNeedsReconsent(false);
  };

  const executePendingMutation = async () => {
    if (!pendingMutation) return;
    const token = getAccessToken();

    if (pendingMutation.type === 'import_replace') {
      const targetTab = pendingMutation.tabTitle;
      setPendingMutation(null);
      onImportData(
        parsedPreview.students,
        parsedPreview.entries,
        `นำเข้าและแทนที่ข้อมูลจากแท็บ "${targetTab}" (${parsedPreview.students.length} คน, ${parsedPreview.entries.length} รายการ)`
      );
      setSuccessInfo({
        message: `นำเข้าข้อมูลสำเร็จ: นักเรียน ${parsedPreview.students.length} คน และบันทึก ${parsedPreview.entries.length} รายการ`,
      });
      return;
    }

    if (!token) {
      setPendingMutation(null);
      onAuthChanged(false);
      setErrorMessage('สิทธิ์การเชื่อมต่อ Google หมดอายุ กรุณาลงชื่อเข้าใช้อีกครั้ง');
      return;
    }

    setIsMutating(true);
    setErrorMessage(null);
    setSuccessInfo(null);

    try {
      if (pendingMutation.type === 'create') {
        const created = await createSomdulSpreadsheet(token, pendingMutation.title);
        setSelectedMeta(created);
        try {
          localStorage.setItem(LINKED_SHEET_STORAGE_KEY, created.spreadsheetId);
        } catch {
          // Ignore storage error
        }
        setSelectedSheetTab(created.sheets[0]?.title ?? SOMDUL_SHEET_TABS.RECORDS);
        const syncRes = await syncClassroomToSpreadsheet(
          token,
          created.spreadsheetId,
          students,
          entries,
          bmiStandard
        );
        await loadSpreadsheets();
        setSuccessInfo({
          message: `สร้างไฟล์ "${created.title}" และบันทึกนักเรียน ${syncRes.studentsWritten} คน (${syncRes.entriesWritten} รายการ) เรียบร้อยแล้ว`,
          url: created.spreadsheetUrl,
        });
        onNotify(`สร้าง Google Sheets "${created.title}" เรียบร้อยแล้ว`);
      } else if (pendingMutation.type === 'sync') {
        const syncRes = await syncClassroomToSpreadsheet(
          token,
          pendingMutation.spreadsheetId,
          students,
          entries,
          bmiStandard
        );
        await selectSpreadsheet(pendingMutation.spreadsheetId);
        setSuccessInfo({
          message: `อัปเดต "${pendingMutation.spreadsheetTitle}" สำเร็จ (นักเรียน ${syncRes.studentsWritten} คน, บันทึก ${syncRes.entriesWritten} รายการ, สรุป อ.1–ป.6)`,
          url: syncRes.spreadsheetUrl,
        });
        onNotify('ซิงค์ข้อมูลไปยัง Google Sheets เรียบร้อยแล้ว');
      }
    } catch (err) {
      handleApiFailure(err, 'เกิดข้อผิดพลาดระหว่างส่งข้อมูลไปยัง Google Sheets');
    } finally {
      setIsMutating(false);
      setPendingMutation(null);
    }
  };

  const handleMergeImport = () => {
    if (parsedPreview.students.length === 0) return;
    const merged = mergeClassroomData(students, entries, parsedPreview);
    onImportData(
      merged.students,
      merged.entries,
      `ผสานข้อมูลจาก Google Sheets: เพิ่มนักเรียนใหม่ ${merged.addedStudents} คน และบันทึกใหม่ ${merged.addedEntries} รายการ`
    );
    setSuccessInfo({
      message: `ผสานข้อมูลสำเร็จ: เพิ่มนักเรียนใหม่ ${merged.addedStudents} คน และบันทึกใหม่ ${merged.addedEntries} รายการ`,
    });
  };

  if (!isOpen) return null;

  const isConnected = Boolean(user && hasAccessToken);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-sheets-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 bg-gradient-to-r from-[#EFFAF5] via-white to-[#FFF4F1] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="google-sheets-modal-title"
                className="font-display text-lg font-bold text-stone-800"
              >
                เชื่อมต่อ Google Sheets
              </h2>
              <p className="text-xs text-stone-500">
                ซิงค์รายชื่อนักเรียน อ.1–ป.6 และบันทึกน้ำหนัก-ส่วนสูงกับสเปรดชีตของคุณ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง Google Sheets"
            className="rounded-xl p-2 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {errorMessage && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <p>{errorMessage}</p>
              </div>
              {needsReconsent && (
                <button
                  type="button"
                  onClick={() => handleGoogleLogin(true)}
                  className="rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100/50 cursor-pointer"
                >
                  อนุญาตสิทธิ์ใหม่
                </button>
              )}
            </div>
          )}

          {successInfo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{successInfo.message}</span>
              </div>
              {successInfo.url && (
                <a
                  href={successInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-emerald-700 shadow-xs ring-1 ring-emerald-200 hover:bg-emerald-100/50"
                >
                  <span>เปิดใน Google Sheets</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {!isConnected ? (
            <div className="rounded-3xl border border-stone-200/80 bg-[#FFFBF7] p-6 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <FileSpreadsheet className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-bold text-stone-800">
                {user
                  ? 'ยืนยันสิทธิ์การเข้าถึง Google Sheets อีกครั้ง'
                  : 'ลงชื่อเข้าใช้ด้วยบัญชี Google ของคุณ'}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-stone-600">
                {user
                  ? 'เพื่อความปลอดภัย สิทธิ์โทเค็นจะเก็บไว้ชั่วคราวในหน่วยความจำเท่านั้น กรุณากดยืนยันอีกครั้งเพื่อใช้งาน Google Sheets และ Google Drive'
                  : 'คุณสามารถสร้างสเปรดชีตใหม่ ส่งออกข้อมูลนักเรียนทุกชั้น (อ.1–ป.6 แยกชาย-หญิง) หรือนำเข้าข้อมูลจาก Google Sheets ที่มีอยู่ได้ทันที'}
              </p>

              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => handleGoogleLogin(false)}
                  disabled={authLoading}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        aria-hidden="true"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {authLoading ? 'กำลังเชื่อมต่อ...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Connected User Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 px-4 py-3">
                <div className="flex items-center gap-3">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'บัญชี Google'}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-full border border-stone-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
                      {(user?.displayName ?? user?.email ?? 'G')[0].toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-semibold text-stone-800">
                      {user?.displayName || 'บัญชี Google'}
                    </p>
                    <p className="text-[11px] text-stone-500">{user?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              </div>

              {/* Create New Spreadsheet Card */}
              <div className="rounded-2xl border border-emerald-200/80 bg-[#EFFAF5]/50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="new-sheet-title"
                      className="block text-xs font-semibold text-stone-700"
                    >
                      สร้างไฟล์ Google Sheets ใหม่พร้อมส่งออกข้อมูลทันที
                    </label>
                    <input
                      id="new-sheet-title"
                      type="text"
                      value={newSheetTitle}
                      onChange={(e) => setNewSheetTitle(e.target.value)}
                      placeholder="เช่น สมุดบันทึกน้ำหนักส่วนสูง ป.1-ป.6"
                      className="mt-1.5 h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-800 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      setPendingMutation({
                        type: 'create',
                        title:
                          newSheetTitle.trim() ||
                          'สมดุล — บันทึกน้ำหนักและส่วนสูงนักเรียน',
                      })
                    }
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    <span>สร้างและบันทึกข้อมูล</span>
                  </button>
                </div>
              </div>

              {/* Choose Existing Spreadsheet */}
              <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-stone-800">
                    เลือกไฟล์ Google Sheets ที่มีอยู่ใน Drive
                  </h3>
                  <button
                    type="button"
                    onClick={() => loadSpreadsheets(searchTerm)}
                    disabled={filesLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${filesLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>รีเฟรชรายการ</span>
                  </button>
                </div>

                {/* Search & Paste URL */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') loadSpreadsheets(searchTerm);
                      }}
                      placeholder="ค้นหาชื่อสเปรดชีตแล้วกด Enter..."
                      className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50/70 pr-3 pl-9 text-xs text-stone-800 outline-none focus:border-rose-300 focus:bg-white"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={manualIdInput}
                      onChange={(e) => setManualIdInput(e.target.value)}
                      placeholder="หรือวางลิงก์ / Spreadsheet ID..."
                      className="h-9 flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-xs text-stone-800 outline-none focus:border-rose-300 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => selectSpreadsheet(manualIdInput)}
                      disabled={!manualIdInput.trim() || metaLoading}
                      className="h-9 rounded-xl bg-stone-800 px-3 text-xs font-semibold text-white hover:bg-stone-900 disabled:opacity-50 cursor-pointer"
                    >
                      เปิดไฟล์
                    </button>
                  </div>
                </div>

                {/* Drive File List */}
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {filesLoading ? (
                    <p className="py-6 text-center text-xs text-stone-500">
                      กำลังโหลดรายชื่อสเปรดชีตจาก Google Drive...
                    </p>
                  ) : driveFiles.length === 0 ? (
                    <p className="py-6 text-center text-xs text-stone-500">
                      ไม่พบไฟล์สเปรดชีตที่ตรงกัน สามารถสร้างไฟล์ใหม่ด้านบนได้เลย
                    </p>
                  ) : (
                    driveFiles.map((file) => {
                      const isSelected = selectedMeta?.spreadsheetId === file.id;
                      return (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => selectSpreadsheet(file.id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-emerald-300 bg-emerald-50/70'
                              : 'border-stone-100 bg-stone-50/50 hover:border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <FileSpreadsheet
                              className={`h-4 w-4 shrink-0 ${
                                isSelected ? 'text-emerald-600' : 'text-stone-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-xs font-semibold text-stone-800">
                              {file.name}
                            </span>
                          </div>
                          {file.modifiedTime && (
                            <span className="ml-3 shrink-0 text-[11px] text-stone-400 tabular-nums">
                              {new Date(file.modifiedTime).toLocaleDateString('th-TH', {
                                day: 'numeric',
                                month: 'short',
                                year: '2-digit',
                              })}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Selected Spreadsheet Workspace */}
              {metaLoading && (
                <p className="py-4 text-center text-xs text-stone-500">
                  กำลังโหลดรายละเอียดแท็บในสเปรดชีต...
                </p>
              )}

              {selectedMeta && !metaLoading && (
                <div className="space-y-4 rounded-2xl border border-stone-200 bg-[#FFFBF7] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/70 pb-3">
                    <div>
                      <p className="text-[11px] font-medium text-emerald-700">
                        สเปรดชีตที่เลือกอยู่
                      </p>
                      <h4 className="font-display text-sm font-bold text-stone-800">
                        {selectedMeta.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedMeta.spreadsheetUrl && (
                        <a
                          href={selectedMeta.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          <span>เปิดดูชีต</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      <div className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => setActiveTab('sync')}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            activeTab === 'sync'
                              ? 'bg-emerald-600 text-white'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>ส่งออก / ซิงค์</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('import')}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            activeTab === 'import'
                              ? 'bg-sky-600 text-white'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>ดูตัวอย่าง & นำเข้า</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {activeTab === 'sync' ? (
                    <div className="space-y-3">
                      <p className="text-xs text-stone-600">
                        ระบบจะอัปเดตข้อมูลทั้ง 3 แท็บในสเปรดชีต <strong>{selectedMeta.title}</strong> ได้แก่{' '}
                        <span className="font-semibold text-stone-800">
                          {SOMDUL_SHEET_TABS.RECORDS}
                        </span>
                        ,{' '}
                        <span className="font-semibold text-stone-800">
                          {SOMDUL_SHEET_TABS.STUDENTS}
                        </span>{' '}
                        และ{' '}
                        <span className="font-semibold text-stone-800">
                          {SOMDUL_SHEET_TABS.GRADE_SUMMARY}
                        </span>
                      </p>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl border border-stone-200/80 bg-white p-3 text-center">
                          <p className="text-[11px] text-stone-500">นักเรียนทั้งหมด</p>
                          <p className="font-mono mt-0.5 text-lg font-bold text-stone-800 tabular-nums">
                            {students.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-stone-200/80 bg-white p-3 text-center">
                          <p className="text-[11px] text-stone-500">รายการบันทึก</p>
                          <p className="font-mono mt-0.5 text-lg font-bold text-stone-800 tabular-nums">
                            {entries.length}
                          </p>
                        </div>
                        <div className="rounded-xl border border-stone-200/80 bg-white p-3 text-center">
                          <p className="text-[11px] text-stone-500">สรุประดับชั้น</p>
                          <p className="font-mono mt-0.5 text-lg font-bold text-stone-800 tabular-nums">
                            อ.1–ป.6
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            setPendingMutation({
                              type: 'sync',
                              spreadsheetId: selectedMeta.spreadsheetId,
                              spreadsheetTitle: selectedMeta.title,
                            })
                          }
                          className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                        >
                          <Upload className="h-4 w-4" aria-hidden="true" />
                          <span>ซิงค์ข้อมูลขึ้น Google Sheets</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Table2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                          <label
                            htmlFor="sheet-tab-select"
                            className="text-xs font-semibold text-stone-700"
                          >
                            เลือกแท็บที่ต้องการอ่านข้อมูล:
                          </label>
                          <select
                            id="sheet-tab-select"
                            value={selectedSheetTab}
                            onChange={(e) => setSelectedSheetTab(e.target.value)}
                            className="h-9 rounded-xl border border-stone-200 bg-white px-3 text-xs font-medium text-stone-800 outline-none focus:border-sky-400"
                          >
                            {selectedMeta.sheets.map((tab) => (
                              <option key={tab.sheetId} value={tab.title}>
                                {tab.title}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span className="text-xs text-stone-500">
                          ตรวจพบนักเรียน{' '}
                          <strong className="text-stone-800 tabular-nums">
                            {parsedPreview.students.length}
                          </strong>{' '}
                          คน · บันทึก{' '}
                          <strong className="text-stone-800 tabular-nums">
                            {parsedPreview.entries.length}
                          </strong>{' '}
                          รายการ
                        </span>
                      </div>

                      {previewLoading ? (
                        <p className="py-6 text-center text-xs text-stone-500">
                          กำลังอ่านข้อมูลจากแท็บ "{selectedSheetTab}"...
                        </p>
                      ) : previewRows.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-stone-200 bg-white py-6 text-center text-xs text-stone-500">
                          ไม่พบข้อมูลในแท็บนี้
                        </p>
                      ) : (
                        <div className="max-h-48 overflow-auto rounded-xl border border-stone-200 bg-white">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead className="sticky top-0 bg-stone-50 text-stone-600">
                              <tr>
                                {previewRows[0].map((col, idx) => (
                                  <th
                                    key={idx}
                                    className="border-b border-stone-200 px-3 py-2 font-semibold whitespace-nowrap"
                                  >
                                    {col || `คอลัมน์ ${idx + 1}`}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {previewRows.slice(1, 9).map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-stone-50/70">
                                  {previewRows[0].map((_, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="px-3 py-1.5 text-stone-700 whitespace-nowrap"
                                    >
                                      {row[cIdx] ?? ''}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={parsedPreview.students.length === 0}
                          onClick={handleMergeImport}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>ผสานเพิ่มเข้าในแอป</span>
                        </button>
                        <button
                          type="button"
                          disabled={parsedPreview.students.length === 0}
                          onClick={() =>
                            setPendingMutation({
                              type: 'import_replace',
                              tabTitle: selectedSheetTab,
                            })
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>นำเข้าแทนที่ข้อมูลทั้งหมด</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Explicit Confirmation Overlay for Any Mutating Operation */}
        {pendingMutation && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-6 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-stone-800">
                    {pendingMutation.type === 'create'
                      ? 'ยืนยันการสร้างสเปรดชีตใหม่ใน Google Drive'
                      : pendingMutation.type === 'sync'
                        ? 'ยืนยันการเขียนทับข้อมูลใน Google Sheets'
                        : 'ยืนยันการแทนที่ข้อมูลในแอปพลิเคชัน'}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                    {pendingMutation.type === 'create' && (
                      <>
                        ระบบจะสร้างไฟล์ Google Sheets ชื่อ{' '}
                        <strong>"{pendingMutation.title}"</strong> ใน Google Drive ของคุณ และเขียนข้อมูลนักเรียน{' '}
                        <strong>{students.length}</strong> คน ({entries.length} รายการ) ลงในสเปรดชีตใหม่
                      </>
                    )}
                    {pendingMutation.type === 'sync' && (
                      <>
                        ระบบจะล้างข้อมูลเดิมและเขียนข้อมูลใหม่ใน 3 แท็บ (
                        <strong>{SOMDUL_SHEET_TABS.RECORDS}</strong>,{' '}
                        <strong>{SOMDUL_SHEET_TABS.STUDENTS}</strong>,{' '}
                        <strong>{SOMDUL_SHEET_TABS.GRADE_SUMMARY}</strong>) ของไฟล์{' '}
                        <strong>"{pendingMutation.spreadsheetTitle}"</strong> (นักเรียน{' '}
                        {students.length} คน, บันทึก {entries.length} รายการ)
                      </>
                    )}
                    {pendingMutation.type === 'import_replace' && (
                      <>
                        ข้อมูลนักเรียนและบันทึกในแอปปัจจุบันทั้งหมด ({students.length} คน,{' '}
                        {entries.length} รายการ) จะถูกแทนที่ด้วยข้อมูลจากแท็บ{' '}
                        <strong>"{pendingMutation.tabTitle}"</strong> ({parsedPreview.students.length} คน,{' '}
                        {parsedPreview.entries.length} รายการ)
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => setPendingMutation(null)}
                  className="h-9 rounded-xl border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={executePendingMutation}
                  className={`h-9 rounded-xl px-4 text-xs font-semibold text-white shadow-xs cursor-pointer ${
                    pendingMutation.type === 'import_replace'
                      ? 'bg-sky-600 hover:bg-sky-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  } disabled:opacity-60`}
                >
                  {isMutating ? 'กำลังดำเนินการ...' : 'ยืนยันดำเนินการ'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
