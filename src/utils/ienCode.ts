// Parser for Saudi «عين» (IEN — ien.edu.sa) lesson QR codes printed in
// Ministry textbooks. A real code looks like:
//
//   https://ien.edu.sa/qr/L-GE-PE-K05-SM1-ISLM-U2-CH6-L2
//
// The code is a dash-separated token string. Tokens are matched by PATTERN,
// not by fixed position, so variants (missing chapter, extra prefixes, code
// carried in a query parameter, ...) still parse:
//
//   K<1-2 digits>  → grade number (K05 = الصف الخامس)
//   SM<digit>      → semester (SM1 = الفصل الدراسي الأول)
//   U<digits>      → unit number
//   CH<digits>     → chapter number
//   L<digits>      → lesson number (the string also STARTS with a bare "L-"
//                    prefix token — that one has no digits and is ignored)
//   <subject code> → the alphabetic token just before the U-token, or any
//                    token found in the subject map below.

export interface IenLessonInfo {
  /** The dash-separated code as found in the URL. */
  code: string;
  /** Raw subject token (e.g. "ISLM"), or null when the code carries none. */
  subjectCode: string | null;
  /** Arabic subject name from the map, or null for unknown/absent codes. */
  subjectName: string | null;
  /** Matching id in the app's SUBJECTS_LIST, when one is confidently known. */
  subjectAppId: string | null;
  gradeNumber: number | null;
  semester: number | null;
  unit: number | null;
  chapter: number | null;
  lesson: number | null;
}

interface SubjectEntry {
  name: string;
  appId: string | null;
}

const SUBJECT_MAP: Record<string, SubjectEntry> = {
  ISLM: { name: 'الدراسات الإسلامية', appId: 'islamic' },
  ISLAM: { name: 'الدراسات الإسلامية', appId: 'islamic' },
  ISL: { name: 'الدراسات الإسلامية', appId: 'islamic' },
  // The app has no standalone Quran subject; it lives under الدراسات الإسلامية.
  QUR: { name: 'القرآن الكريم', appId: 'islamic' },
  QURN: { name: 'القرآن الكريم', appId: 'islamic' },
  QURAN: { name: 'القرآن الكريم', appId: 'islamic' },
  ARB: { name: 'لغتي (اللغة العربية)', appId: 'arabic' },
  ARAB: { name: 'لغتي (اللغة العربية)', appId: 'arabic' },
  LGH: { name: 'لغتي (اللغة العربية)', appId: 'arabic' },
  LOGH: { name: 'لغتي (اللغة العربية)', appId: 'arabic' },
  MATH: { name: 'الرياضيات', appId: 'math' },
  MTH: { name: 'الرياضيات', appId: 'math' },
  SCI: { name: 'العلوم', appId: 'science' },
  ENG: { name: 'اللغة الإنجليزية', appId: 'english' },
  SOC: { name: 'الدراسات الاجتماعية', appId: 'social' },
  COMP: { name: 'الحاسب وتقنية المعلومات', appId: 'digital_skills' },
  ICT: { name: 'الحاسب وتقنية المعلومات', appId: 'digital_skills' },
  PHY: { name: 'الفيزياء', appId: 'physics' },
  CHEM: { name: 'الكيمياء', appId: 'chemistry' },
  BIO: { name: 'الأحياء', appId: 'biology' },
  FAM: { name: 'المهارات الحياتية والأسرية', appId: null },
  ART: { name: 'التربية الفنية', appId: null },
};

// Tokens that appear in IEN codes but are NOT subjects (program/track codes
// and structural prefixes) — never mistake one of these for a subject.
const NON_SUBJECT_TOKENS = new Set(['L', 'GE', 'PE', 'SA', 'QR', 'IEN', 'EDU']);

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

const GRADE_TOKEN = /^K(\d{1,2})$/;
const SEMESTER_TOKEN = /^SM(\d)$/;
const UNIT_TOKEN = /^U(\d+)$/;
const CHAPTER_TOKEN = /^CH(\d+)$/;
const LESSON_TOKEN = /^L(\d+)$/;

const isClassifiedToken = (token: string): boolean =>
  GRADE_TOKEN.test(token) ||
  SEMESTER_TOKEN.test(token) ||
  UNIT_TOKEN.test(token) ||
  CHAPTER_TOKEN.test(token) ||
  LESSON_TOKEN.test(token);

/**
 * Parse a scanned payload as an IEN lesson code. Returns null when the
 * payload is not an ien.edu.sa URL carrying a recognizable lesson code —
 * callers then fall back to the generic barcode handling.
 */
export const parseIenLessonCode = (raw: string): IenLessonInfo | null => {
  const text = (raw || '').trim();
  if (!text) return null;

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== 'ien.edu.sa' && !host.endsWith('.ien.edu.sa')) return null;

  let haystack = `${url.pathname} ${url.search}`;
  try {
    haystack = decodeURIComponent(haystack);
  } catch {
    /* keep the raw haystack */
  }

  // Candidate dash-separated token strings; keep the one that classifies
  // the most lesson tokens (the real code beats incidental URL fragments).
  const candidates = haystack.match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g) || [];
  let best: { code: string; tokens: string[]; score: number } | null = null;
  for (const candidate of candidates) {
    const tokens = candidate.split('-').map((t) => t.toUpperCase());
    let score = 0;
    for (const token of tokens) {
      if (
        GRADE_TOKEN.test(token) ||
        SEMESTER_TOKEN.test(token) ||
        UNIT_TOKEN.test(token) ||
        CHAPTER_TOKEN.test(token) ||
        LESSON_TOKEN.test(token) ||
        SUBJECT_MAP[token]
      ) {
        score++;
      }
    }
    if (!best || score > best.score) best = { code: candidate, tokens, score };
  }
  if (!best || best.score === 0) return null;

  const info: IenLessonInfo = {
    code: best.code,
    subjectCode: null,
    subjectName: null,
    subjectAppId: null,
    gradeNumber: null,
    semester: null,
    unit: null,
    chapter: null,
    lesson: null,
  };

  let unitIndex = -1;
  best.tokens.forEach((token, idx) => {
    let m: RegExpMatchArray | null;
    if ((m = token.match(GRADE_TOKEN))) info.gradeNumber = parseInt(m[1], 10);
    else if ((m = token.match(SEMESTER_TOKEN))) info.semester = parseInt(m[1], 10);
    else if ((m = token.match(UNIT_TOKEN))) {
      info.unit = parseInt(m[1], 10);
      unitIndex = idx;
    } else if ((m = token.match(CHAPTER_TOKEN))) info.chapter = parseInt(m[1], 10);
    else if ((m = token.match(LESSON_TOKEN))) info.lesson = parseInt(m[1], 10);
  });

  // A lesson code must locate a lesson: at least one of unit/chapter/lesson.
  if (info.unit === null && info.chapter === null && info.lesson === null) {
    return null;
  }

  // Subject: a known code anywhere wins; otherwise the plain alphabetic
  // token immediately before the U-token (when it isn't a structural code).
  const knownToken = best.tokens.find((t) => SUBJECT_MAP[t]);
  if (knownToken) {
    info.subjectCode = knownToken;
  } else if (unitIndex > 0) {
    const before = best.tokens[unitIndex - 1];
    if (
      /^[A-Z]{2,}$/.test(before) &&
      !isClassifiedToken(before) &&
      !NON_SUBJECT_TOKENS.has(before)
    ) {
      info.subjectCode = before;
    }
  }
  if (info.subjectCode && SUBJECT_MAP[info.subjectCode]) {
    info.subjectName = SUBJECT_MAP[info.subjectCode].name;
    info.subjectAppId = SUBJECT_MAP[info.subjectCode].appId;
  }

  return info;
};

/**
 * Compose the Arabic lesson query for a parsed IEN code, e.g.
 * «الدراسات الإسلامية — الوحدة الثانية، الفصل السادس، الدرس الثاني».
 * When the code's subject is unknown, the student's already-selected
 * subject (fallbackSubjectName) leads the query instead; with neither, the
 * raw subject token is used so no information is silently dropped.
 */
export const composeIenLessonQuery = (
  info: IenLessonInfo,
  fallbackSubjectName?: string
): string => {
  const subjectPart =
    info.subjectName || fallbackSubjectName || info.subjectCode || '';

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
  fallbackSubjectName?: string
): { coordinates: string; subjectPart: string; numbersPart: string } => {
  const coordinates = composeIenLessonQuery(info, fallbackSubjectName);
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
 * Recognition line when the grounded lookup verified the official عين
 * title: «تم التعرّف من الباركود: فضل بناء المساجد — الدراسات الإسلامية،
 * الوحدة الثانية، الفصل السادس، الدرس الثاني».
 */
export const buildIenVerifiedLine = (
  title: string,
  info: IenLessonInfo,
  fallbackSubjectName?: string,
  extras?: string[]
): string => {
  const { subjectPart, numbersPart } = ienRecognitionParts(info, fallbackSubjectName);
  const core = [subjectPart, numbersPart].filter(Boolean).join('، ');
  let line = core
    ? `تم التعرّف من الباركود: ${title} — ${core}`
    : `تم التعرّف من الباركود: ${title}`;
  if (extras && extras.length > 0) line += ` (${extras.join('، ')})`;
  return line;
};

/**
 * Recognition line when NO official title could be verified. It must say
 * plainly that the lesson was identified from the printed code's
 * coordinates only — never present a coordinates guess as a verified title.
 */
export const buildIenUnverifiedLine = (
  info: IenLessonInfo,
  fallbackSubjectName?: string,
  extras?: string[]
): string => {
  const { coordinates } = ienRecognitionParts(info, fallbackSubjectName);
  let line = `تم التعرّف من الباركود: ${coordinates}`;
  if (extras && extras.length > 0) line += ` (${extras.join('، ')})`;
  line +=
    ' — حُدّد الدرس من إحداثيات الكود في الكتاب فقط، ولم يُتحقَّق من عنوانه الرسمي في منصة عين';
  return line;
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

/**
 * YouTube search URL for an IEN lesson on the official «دروس عين» channel.
 * Uses the verified official title when known; otherwise the decoded
 * coordinates (subject + grade + unit/chapter/lesson).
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
