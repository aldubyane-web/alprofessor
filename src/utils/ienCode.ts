// Strict positional parser for Saudi «عين» (IEN — ien.edu.sa) lesson QR codes.
//
// Real textbook QR format:
//   https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH2-L6
//
// Parsing is strictly end-anchored, positional, and case-insensitive:
//   optional alphabetic prefixes: (?:[A-Za-z]+-)*   (e.g. L-GE-PE-)
//   K(\d+)        → grade number (K05 = الصف الخامس)
//   SM(\d+)       → semester (SM1 = الفصل الدراسي الأول)
//   ([A-Za-z]+)   → subject code (math → MATH = الرياضيات)
//   CH(\d+)       → chapter number (CH2 = الفصل الثاني)
//   L(\d+)        → lesson number (L6 = الدرس السادس)
//
// Why positional (never token-scoring): prefix tokens such as `PE` in
// `L-GE-PE-` collide with real subject codes (`PE` = التربية البدنية), so
// scanning for the first known token misidentifies the subject and drops the
// real subject after `SM1`.

export interface IenLessonInfo {
  /** The full matched code normalized to uppercase. */
  code: string;
  /** Raw subject token normalized to uppercase (e.g. "MATH", or unknown "XYZZ"). */
  subjectCode: string;
  /** Arabic subject name from SUBJECT_MAP, or null when the code is not in the map. */
  subjectName: string | null;
  /** Matching id in the app's SUBJECTS_LIST, when one is confidently known. */
  subjectAppId: string | null;
  gradeNumber: number;
  semester: number;
  /** Always null for the strict K-SM-SUBJECT-CH-L pattern. */
  unit: number | null;
  chapter: number;
  lesson: number;
}

interface SubjectEntry {
  name: string;
  appId: string | null;
}

export const SUBJECT_MAP: Record<string, SubjectEntry> = {
  MATH: { name: 'الرياضيات', appId: 'math' },
  BLNG: { name: 'لغتي', appId: 'arabic' },
  ISLM: { name: 'الدراسات الإسلامية', appId: 'islamic' },
  SCIN: { name: 'العلوم', appId: 'science' },
  ENGL: { name: 'اللغة الإنجليزية', appId: 'english' },
  QURN: { name: 'القرآن الكريم', appId: 'islamic' },
  HDTH: { name: 'الحديث', appId: 'islamic' },
  FQEH: { name: 'الفقه', appId: 'islamic' },
  TWHD: { name: 'التوحيد', appId: 'islamic' },
  SOC: { name: 'الدراسات الاجتماعية', appId: 'social' },
  ART: { name: 'التربية الفنية', appId: null },
  PE: { name: 'التربية البدنية', appId: null },
  FML: { name: 'التربية الأسرية', appId: null },
  DIG: { name: 'المهارات الرقمية', appId: 'digital_skills' },
};

const ORDINALS_MASCULINE = [
  'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس',
  'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر',
  'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
];

const ORDINALS_FEMININE = [
  'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة',
  'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة',
  'الحادية عشرة', 'الثانية عشرة', 'الثالثة عشرة', 'الرابعة عشرة', 'الخامسة عشرة',
  'السادسة عشرة', 'السابعة عشرة', 'الثامنة عشرة', 'التاسعة عشرة', 'العشرون',
];

/** Arabic ordinal for 1..20 («الثاني» / «الثانية»); plain numeral beyond 20. */
export const arabicOrdinal = (n: number, gender: 'm' | 'f' = 'm'): string => {
  if (n >= 1 && n <= 20) {
    return (gender === 'f' ? ORDINALS_FEMININE : ORDINALS_MASCULINE)[n - 1];
  }
  return String(n);
};

/** «الصف الخامس» for grade 5. */
export const gradeLabelAr = (gradeNumber: number): string =>
  `الصف ${arabicOrdinal(gradeNumber, 'm')}`;

/** «الفصل الدراسي الأول» for semester 1. */
export const semesterLabelAr = (semester: number): string =>
  `الفصل الدراسي ${arabicOrdinal(semester, 'm')}`;

/**
 * Strict end-anchored, case-insensitive pattern for IEN lesson QR URLs:
 *   ^(?:https?://)?ien\.edu\.sa/qr/(?:[A-Za-z]+-)*K(\d+)-SM(\d+)-([A-Za-z]+)-CH(\d+)-L(\d+)$
 */
export const IEN_STRICT_URL_RE =
  /^(?:https?:\/\/)?ien\.edu\.sa\/qr\/((?:[A-Za-z]+-)*K(\d+)-SM(\d+)-([A-Za-z]+)-CH(\d+)-L(\d+))$/i;

/** True when the raw scanned string points to the ien.edu.sa domain. */
export const isIenUrl = (raw: string): boolean => {
  const text = (raw || '').trim();
  if (!text) return false;
  if (/^(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)?ien\.edu\.sa(?:\/|$|\?|#)/i.test(text)) {
    return true;
  }
  try {
    const parsed = new URL(text);
    const host = parsed.hostname.toLowerCase();
    return host === 'ien.edu.sa' || host.endsWith('.ien.edu.sa');
  } catch {
    return false;
  }
};

/**
 * Parse a scanned payload strictly as an IEN lesson QR URL.
 * Returns null when the payload does not match IEN_STRICT_URL_RE exactly —
 * callers must surface an explicit parse failure for ien.edu.sa URLs instead
 * of guessing coordinates or falling back to generic URL parsing.
 */
export const parseIenLessonCode = (raw: string): IenLessonInfo | null => {
  const text = (raw || '').trim();
  if (!text) return null;

  const match = IEN_STRICT_URL_RE.exec(text);
  if (!match) return null;

  const code = match[1].toUpperCase();
  const gradeNumber = parseInt(match[2], 10);
  const semester = parseInt(match[3], 10);
  const subjectCode = match[4].toUpperCase();
  const chapter = parseInt(match[5], 10);
  const lesson = parseInt(match[6], 10);

  if (
    !Number.isFinite(gradeNumber) || gradeNumber <= 0 ||
    !Number.isFinite(semester) || semester <= 0 ||
    !Number.isFinite(chapter) || chapter <= 0 ||
    !Number.isFinite(lesson) || lesson <= 0
  ) {
    return null;
  }

  const mapped = SUBJECT_MAP[subjectCode];

  return {
    code,
    subjectCode,
    subjectName: mapped ? mapped.name : null,
    subjectAppId: mapped ? mapped.appId : null,
    gradeNumber,
    semester,
    unit: null,
    chapter,
    lesson,
  };
};

/**
 * Compose the Arabic lesson coordinates strictly from the parsed URL itself,
 * e.g. «الرياضيات — الفصل الثاني، الدرس السادس».
 * Unknown subject codes outside SUBJECT_MAP are displayed verbatim (their raw
 * uppercase code) and NEVER replaced with a guessed or fallback subject name.
 */
export const composeIenLessonQuery = (
  info: IenLessonInfo,
  _fallbackSubjectName?: string
): string => {
  const subjectPart = info.subjectName || info.subjectCode || '';

  const numbers: string[] = [];
  if (info.unit !== null) numbers.push(`الوحدة ${arabicOrdinal(info.unit, 'f')}`);
  if (info.chapter !== null) numbers.push(`الفصل ${arabicOrdinal(info.chapter, 'm')}`);
  if (info.lesson !== null) numbers.push(`الدرس ${arabicOrdinal(info.lesson, 'm')}`);
  const numbersPart = numbers.join('، ');

  if (subjectPart && numbersPart) return `${subjectPart} — ${numbersPart}`;
  return subjectPart || numbersPart;
};

/** Split a composed coordinates line into its subject and numbers parts. */
export const ienRecognitionParts = (
  info: IenLessonInfo,
  _fallbackSubjectName?: string
): { coordinates: string; subjectPart: string; numbersPart: string } => {
  const coordinates = composeIenLessonQuery(info);
  const idx = coordinates.indexOf(' — ');
  if (idx >= 0) {
    return {
      coordinates,
      subjectPart: coordinates.slice(0, idx),
      numbersPart: coordinates.slice(idx + 3),
    };
  }
  return { coordinates, subjectPart: coordinates, numbersPart: '' };
};

/**
 * Recognition line when BOTH sources verified the official عين title.
 */
export const buildIenVerifiedLine = (
  title: string,
  info: IenLessonInfo,
  _fallbackSubjectName?: string,
  extras?: string[]
): string => {
  const { subjectPart, numbersPart } = ienRecognitionParts(info);
  const core = [subjectPart, numbersPart].filter(Boolean).join('، ');
  let line = core
    ? `تم التعرّف من الباركود: ${title} — ${core}`
    : `تم التعرّف من الباركود: ${title}`;
  if (extras && extras.length > 0) line += ` (${extras.join('، ')})`;
  return line;
};

/**
 * Recognition line when the URL parsed cleanly but dual-source verification
 * could not confirm the official lesson title.
 */
export const buildIenUnverifiedLine = (
  info: IenLessonInfo,
  _fallbackSubjectName?: string,
  extras?: string[]
): string => {
  const { coordinates } = ienRecognitionParts(info);
  let line = `تم التعرّف من الباركود: ${coordinates}`;
  if (extras && extras.length > 0) line += ` (${extras.join('، ')})`;
  line += ' — لم يُتحقَّق من عنوان الدرس الرسمي من المصدرين معًا';
  return line;
};

/** Normalize Arabic lesson title text for strict dual-source comparison. */
const normalizeTitleForAgreement = (text: string): string =>
  (text || '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[«»"'`()[\]{}.,،:؛?!؟\-–—|｜/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export interface DualSourceAgreementInput {
  ienTitle: string | null | undefined;
  ienSourceFromIenDomain: boolean;
  youtubeTitle: string | null | undefined;
  youtubeOfficialChannel: boolean;
  youtubeMatchesSubject: boolean;
  youtubeMatchesGrade: boolean;
  youtubeHasConflictingCoords?: boolean;
}

export interface DualSourceAgreementResult {
  agreed: boolean;
  officialTitle: string | null;
  reason:
    | 'agreed'
    | 'missing_ien_title'
    | 'invalid_ien_source'
    | 'missing_youtube_title'
    | 'not_official_youtube_channel'
    | 'youtube_subject_mismatch'
    | 'youtube_grade_mismatch'
    | 'youtube_coordinate_conflict'
    | 'title_mismatch';
}

/**
 * Pure dual-source verification rule:
 * An official title is accepted ONLY when:
 *  1. Source A extracted a non-empty title from an official `ien.edu.sa` page.
 *  2. Source B found an official «عين دروس» YouTube video matching the subject
 *     and grade with zero conflicting unit/chapter/lesson coordinates.
 *  3. Both titles agree after normalization.
 * Any missing source or mismatch rejects the title.
 */
export const verifyDualSourceAgreement = (
  input: DualSourceAgreementInput
): DualSourceAgreementResult => {
  const ienTitle = (input.ienTitle || '').trim();
  if (!ienTitle) {
    return { agreed: false, officialTitle: null, reason: 'missing_ien_title' };
  }
  if (!input.ienSourceFromIenDomain) {
    return { agreed: false, officialTitle: null, reason: 'invalid_ien_source' };
  }
  const youtubeTitle = (input.youtubeTitle || '').trim();
  if (!youtubeTitle) {
    return { agreed: false, officialTitle: null, reason: 'missing_youtube_title' };
  }
  if (!input.youtubeOfficialChannel) {
    return { agreed: false, officialTitle: null, reason: 'not_official_youtube_channel' };
  }
  if (!input.youtubeMatchesSubject) {
    return { agreed: false, officialTitle: null, reason: 'youtube_subject_mismatch' };
  }
  if (!input.youtubeMatchesGrade) {
    return { agreed: false, officialTitle: null, reason: 'youtube_grade_mismatch' };
  }
  if (input.youtubeHasConflictingCoords) {
    return { agreed: false, officialTitle: null, reason: 'youtube_coordinate_conflict' };
  }

  const ienNorm = normalizeTitleForAgreement(ienTitle);
  const ytNorm = normalizeTitleForAgreement(youtubeTitle);
  if (
    ienNorm.length < 3 ||
    ytNorm.length < 3 ||
    !(ienNorm === ytNorm || ienNorm.includes(ytNorm) || ytNorm.includes(ienNorm))
  ) {
    return { agreed: false, officialTitle: null, reason: 'title_mismatch' };
  }

  return {
    agreed: true,
    officialTitle: ienTitle,
    reason: 'agreed',
  };
};

/** Extract the video id from a YouTube watch / share / embed / shorts URL. */
export const extractYouTubeVideoId = (url?: string | null): string | null => {
  if (!url) return null;
  const text = String(url).trim();
  let host = '';
  try {
    host = new URL(text).hostname.toLowerCase();
  } catch {
    return null;
  }
  const isYoutubeHost =
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host.endsWith('youtube-nocookie.com');
  if (!isYoutubeHost) return null;
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{4,20})/,
    /youtu\.be\/([A-Za-z0-9_-]{4,20})/,
    /youtube\.com\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{4,20})/,
    /youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{4,20})/,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) return m[1];
  }
  return null;
};

export const IEN_ANDROID_PACKAGE = 'com.newline.IEN';
export const IEN_APP_FALLBACK_DELAY_MS = 1500;

/** Detect Android user agents (browser-safe). */
export const isAndroidDevice = (userAgent?: string): boolean => {
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /android/i.test(ua);
};

/**
 * Build an Android Intent URL for opening the exact scanned `ien.edu.sa/qr/...`
 * link inside the official Ain app (`com.newline.IEN`), with browser fallback.
 */
export const buildIenAndroidIntentUrl = (scannedUrl: string): string => {
  const raw = scannedUrl.trim();
  const withoutScheme = raw.replace(/^https?:\/\//i, '');
  return `intent://${withoutScheme}#Intent;scheme=https;package=${IEN_ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent(raw)};end`;
};

const openUrlInNewTab = (url: string): void => {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
};

/**
 * Attempt to open the exact scanned IEN lesson URL in the official Ain Android
 * app via Intent. If the page stays visible after ~1500ms, fall back to opening
 * the exact same URL in a new browser tab.
 */
export const openIenLessonInApp = (scannedUrl: string): void => {
  const exactUrl = scannedUrl.trim();
  if (!exactUrl) return;

  if (!isAndroidDevice()) {
    openUrlInNewTab(exactUrl);
    return;
  }

  let appOpened = false;
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      appOpened = true;
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.location.href = buildIenAndroidIntentUrl(exactUrl);

  window.setTimeout(() => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (!appOpened && document.visibilityState === 'visible') {
      openUrlInNewTab(exactUrl);
    }
  }, IEN_APP_FALLBACK_DELAY_MS);
};

/**
 * YouTube search URL for an IEN lesson on the official «دروس عين» channel.
 * Uses the verified official title when known; otherwise the decoded
 * coordinates from the scanned URL.
 */
export const buildIenYoutubeSearchUrl = (parts: {
  title?: string | null;
  subjectName?: string | null;
  gradeLabel?: string | null;
  coordinatesText: string;
}): string => {
  const query = parts.title
    ? `دروس عين ${parts.title}`
    : `دروس عين ${parts.coordinatesText}${parts.gradeLabel ? ` ${parts.gradeLabel}` : ''}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
};
