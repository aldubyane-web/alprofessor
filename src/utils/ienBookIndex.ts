import rawIndex from '../data/ienBookIndex.json';

export interface IenBookIndexEntry {
  code: string;
  grade: number;
  semester: number;
  subject: string;
  subject_code: string;
  chapter: number;
  chapter_title: string;
  ien_lesson: number;
  printed_lesson: string | null;
  printed_title: string;
  kind: string;
  start_page: number;
  exploration_for_printed_lesson?: string;
  strategy?: string;
}

const IEN_BOOK_INDEX = rawIndex as IenBookIndexEntry[];

const INDEX_BY_NORMALIZED_CODE = new Map<string, IenBookIndexEntry>(
  IEN_BOOK_INDEX.map((entry) => [entry.code.trim().toLowerCase(), entry])
);

/**
 * Look up an exact scanned IEN lesson URL in the documented book index.
 * Matching is case-insensitive (`trim().toLowerCase()`) because official
 * textbook URLs mix `math` and `MATH` across chapters.
 */
export function findIenBookLesson(scannedUrl: string): IenBookIndexEntry | null {
  const key = (scannedUrl || '').trim().toLowerCase();
  if (!key) return null;
  return INDEX_BY_NORMALIZED_CODE.get(key) ?? null;
}

export { IEN_BOOK_INDEX };
