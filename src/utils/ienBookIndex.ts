import rawIndex from '../data/ienBookIndex.json';
import { IenLessonInfo, SUBJECT_MAP } from './ienCode';

export interface IenBookIndexEntry {
  code: string;
  url?: string;
  grade?: number;
  semester?: number;
  subject?: string;
  subject_code?: string;
  chapter?: number | null;
  chapter_title?: string;
  ien_lesson?: number;
  printed_lesson?: string | null;
  printed_title: string;
  kind?: string;
  start_page?: number;
  page?: number;
  unit?: number;
  unit_title?: string;
  exploration_for_printed_lesson?: string;
  strategy?: string;
}

export const REMOTE_IEN_INDEX_URL = '/data/ien-index/all.json';

const IEN_BOOK_INDEX = rawIndex as IenBookIndexEntry[];

const INDEX_BY_NORMALIZED_CODE = new Map<string, IenBookIndexEntry>();
for (const entry of IEN_BOOK_INDEX) {
  if (typeof entry.code === 'string' && entry.code.trim()) {
    INDEX_BY_NORMALIZED_CODE.set(entry.code.trim().toLowerCase(), entry);
  }
  if (typeof entry.url === 'string' && entry.url.trim()) {
    INDEX_BY_NORMALIZED_CODE.set(entry.url.trim().toLowerCase(), entry);
  }
}

let remoteIndexMap: Map<string, IenBookIndexEntry> | null = null;
let remoteIndexLoaded = false;
let remoteIndexPromise: Promise<Map<string, IenBookIndexEntry> | null> | null = null;

function buildIndexMap(entries: unknown): Map<string, IenBookIndexEntry> | null {
  if (!Array.isArray(entries)) return null;
  const map = new Map<string, IenBookIndexEntry>();
  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as IenBookIndexEntry;
    if (typeof entry.code !== 'string' || typeof entry.printed_title !== 'string') {
      continue;
    }
    const codeKey = entry.code.trim().toLowerCase();
    if (codeKey) {
      map.set(codeKey, entry);
    }
    if (typeof entry.url === 'string') {
      const urlKey = entry.url.trim().toLowerCase();
      if (urlKey) {
        map.set(urlKey, entry);
      }
    }
  }
  return map;
}

/**
 * Fetch `/data/ien-index/all.json` once and cache it in memory.
 * On any failure (network error, non-OK status, invalid payload), returns null
 * so callers gracefully fall back to the bundled 57-code index.
 */
export async function loadRemoteIenBookIndex(
  fetchFn?: typeof fetch
): Promise<Map<string, IenBookIndexEntry> | null> {
  if (remoteIndexLoaded) return remoteIndexMap;
  if (remoteIndexPromise) return remoteIndexPromise;

  const runner = fetchFn ?? (typeof fetch === 'function' ? fetch : null);
  if (!runner) {
    remoteIndexLoaded = true;
    remoteIndexMap = null;
    return null;
  }

  remoteIndexPromise = (async () => {
    try {
      const res = await runner(REMOTE_IEN_INDEX_URL);
      if (!res || !res.ok) {
        remoteIndexMap = null;
        return null;
      }
      const json = await res.json();
      const rawEntries = Array.isArray(json) ? json : json?.codes;
      const map = buildIndexMap(rawEntries);
      remoteIndexMap = map;
      return map;
    } catch {
      remoteIndexMap = null;
      return null;
    } finally {
      remoteIndexLoaded = true;
      remoteIndexPromise = null;
    }
  })();

  return remoteIndexPromise;
}

/** Reset the in-memory remote index cache (intended for unit tests). */
export function resetRemoteIenBookIndexCache(): void {
  remoteIndexMap = null;
  remoteIndexLoaded = false;
  remoteIndexPromise = null;
}

/**
 * Synchronous lookup in the bundled 57-code book index (`src/data/ienBookIndex.json`).
 * Matching is case-insensitive (`trim().toLowerCase()`) because official
 * textbook URLs mix `math` and `MATH` across chapters.
 */
export function findIenBookLesson(scannedUrl: string): IenBookIndexEntry | null {
  const key = (scannedUrl || '').trim().toLowerCase();
  if (!key) return null;
  return INDEX_BY_NORMALIZED_CODE.get(key) ?? null;
}

/**
 * Lookup order:
 *  1. Remote `/data/ien-index/all.json` (fetched once and cached in memory).
 *  2. Bundled `src/data/ienBookIndex.json` (57 codes) on load failure or miss.
 *  3. `null` when absent from both (no guessing).
 */
export async function findIenBookLessonAsync(
  scannedUrl: string,
  deps?: { fetchFn?: typeof fetch }
): Promise<IenBookIndexEntry | null> {
  const key = (scannedUrl || '').trim().toLowerCase();
  if (!key) return null;

  const remoteMap = await loadRemoteIenBookIndex(deps?.fetchFn);
  if (remoteMap && remoteMap.has(key)) {
    return remoteMap.get(key) ?? null;
  }

  return findIenBookLesson(scannedUrl);
}

/**
 * Apply the documented index entry as the authoritative source of lesson
 * metadata (especially `semester` and `subject`, since many Semester 2 books
 * still print `SM1` in their continuous QR code numbering).
 */
export function applyIenBookEntryToInfo(
  info: IenLessonInfo,
  entry: IenBookIndexEntry
): IenLessonInfo {
  const subjectName =
    typeof entry.subject === 'string' && entry.subject.trim()
      ? entry.subject.trim()
      : info.subjectName;
  const subjectCode =
    typeof entry.subject_code === 'string' && entry.subject_code.trim()
      ? entry.subject_code.trim().toUpperCase()
      : info.subjectCode;

  let subjectAppId: string | null = null;
  if (entry.subject_code && SUBJECT_MAP[subjectCode]) {
    subjectAppId = SUBJECT_MAP[subjectCode].appId;
  } else if (subjectName) {
    const matched = Object.values(SUBJECT_MAP).find((s) => s.name === subjectName);
    if (matched) {
      subjectAppId = matched.appId;
    } else if (info.subjectName === subjectName) {
      subjectAppId = info.subjectAppId;
    }
  } else {
    subjectAppId = info.subjectAppId;
  }

  return {
    ...info,
    gradeNumber:
      typeof entry.grade === 'number' && Number.isFinite(entry.grade) && entry.grade > 0
        ? entry.grade
        : info.gradeNumber,
    semester:
      typeof entry.semester === 'number' && Number.isFinite(entry.semester) && entry.semester > 0
        ? entry.semester
        : info.semester,
    subjectCode,
    subjectName,
    subjectAppId,
    chapter:
      typeof entry.chapter === 'number' && Number.isFinite(entry.chapter) && entry.chapter > 0
        ? entry.chapter
        : info.chapter,
    lesson:
      typeof entry.ien_lesson === 'number' && Number.isFinite(entry.ien_lesson) && entry.ien_lesson > 0
        ? entry.ien_lesson
        : info.lesson,
  };
}

export { IEN_BOOK_INDEX };
