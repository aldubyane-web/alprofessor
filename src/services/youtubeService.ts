// YouTube Data API v3 lookup for the official «عين دروس» lesson video
// behind a scanned Saudi IEN (ien.edu.sa) textbook QR code.
//
// Why YouTube and not a Gemini grounded lookup: the previous design asked
// Gemini with the google_search grounding tool for the lesson title + video.
// In production EVERY grounded call returns 429 RESOURCE_EXHAUSTED on this
// project's key (grounding has a separate quota that is exhausted), while
// plain calls work — so the grounded lookup could never succeed. The
// YouTube Data API is the direct, reliable source: the official «عين دروس»
// channel carries the curriculum's lesson videos, and its video titles
// carry the real lesson name.
//
// Feature gate: the key comes from import.meta.env.VITE_YOUTUBE_API_KEY
// (a GitHub secret Ahmed adds himself). When the key is absent the feature
// is OFF: every lookup returns null and the app keeps the coordinates-only
// flow with the عين / YouTube-search buttons, exactly as before.
//
// Hard contract: never throws, total budget ~12s, at most 2 search calls,
// results cached per code for the session. Any failure → null.

import { arabicOrdinal, extractYouTubeVideoId } from "../utils/ienCode";

export interface IenYouTubeContext {
  /** The dash-code from the scanned URL (cache key + identity). */
  code: string;
  subjectName?: string;
  gradeLabel?: string;
  gradeNumber?: number | null;
  unit?: number | null;
  chapter?: number | null;
  lesson?: number | null;
}

export interface IenYouTubeResult {
  youtubeUrl: string;
  youtubeVideoId: string;
  /** True when the chosen video is on the official «عين دروس» channel. */
  officialChannel: boolean;
  /**
   * Lesson title extracted from the OFFICIAL video's title, or null.
   * Titles are only ever taken from an official-channel video — never
   * invented, never taken from a third-party upload.
   */
  title: string | null;
  /**
   * True only when `title` was extracted from an official video title AND
   * that video title carries a matching unit/lesson coordinate — the only
   * evidence a coordinate search can offer that the video is THIS lesson.
   */
  titleVerified: boolean;
}

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channelTitle: string;
}

const TOTAL_BUDGET_MS = 12_000;
const MAX_SEARCH_CALLS = 2;
const OFFICIAL_CHANNEL_NAME = "عين دروس";

const cache = new Map<string, IenYouTubeResult | null>();

function getYouTubeApiKey(): string {
  try {
    const value = import.meta.env.VITE_YOUTUBE_API_KEY;
    return typeof value === "string" ? value.trim() : "";
  } catch {
    return "";
  }
}

/** Strip Arabic diacritics/tatweel and unify alef forms for matching. */
export function normalizeArabicForMatch(text: string): string {
  return (text || "")
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtmlEntities(text: string): string {
  return (text || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function isOfficialAinChannel(channelTitle: string): boolean {
  return normalizeArabicForMatch(channelTitle).includes(OFFICIAL_CHANNEL_NAME);
}

/**
 * Search queries for a scanned lesson, most specific first:
 *  1. «دروس عين …» — targets the official channel's naming directly.
 *  2. the same coordinates without the channel words — broader retry.
 */
export function buildIenYouTubeQueries(ctx: IenYouTubeContext): string[] {
  const parts: string[] = [];
  if (ctx.subjectName) parts.push(ctx.subjectName);
  if (ctx.gradeLabel) parts.push(ctx.gradeLabel);
  if (ctx.unit != null) parts.push(`الوحدة ${arabicOrdinal(ctx.unit, "f")}`);
  if (ctx.chapter != null) parts.push(`الفصل ${arabicOrdinal(ctx.chapter, "m")}`);
  if (ctx.lesson != null) parts.push(`الدرس ${arabicOrdinal(ctx.lesson, "m")}`);
  const specific = parts.join(" ").trim();
  const queries: string[] = [];
  if (specific) queries.push(`دروس عين ${specific}`);
  if (specific) queries.push(specific);
  return [...new Set(queries)].slice(0, MAX_SEARCH_CALLS);
}

/**
 * Convert Arabic-Indic digits (٠-٩) to Western digits (0-9) and normalize
 * Arabic text for coordinate extraction/matching.
 */
function toWesternDigits(text: string): string {
  return (text || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** Match a subject name against a normalized YouTube video title. */
export function titleSubjectMatches(
  normalizedTitle: string,
  subjectName?: string
): boolean {
  if (!subjectName) return true;
  const s = normalizeArabicForMatch(subjectName);
  if (!s) return true;
  const variants = new Set<string>([s, s.replace(/^ال/, "")]);
  if (s.includes("لغتي") || s.includes("اللغة العربية") || s.includes("العربية")) {
    variants.add("لغتي");
    variants.add("اللغة العربية");
    variants.add("عربي");
  } else if (s.includes("رياضيات")) {
    variants.add("الرياضيات");
    variants.add("رياضيات");
  } else if (s.includes("علوم")) {
    variants.add("العلوم");
    variants.add("علوم");
  } else if (s.includes("الدراسات الاسلامية") || s.includes("اسلامية")) {
    variants.add("الدراسات الاسلامية");
    variants.add("دراسات اسلامية");
    variants.add("التربية الاسلامية");
    variants.add("القران الكريم");
    variants.add("توحيد");
    variants.add("فقه");
    variants.add("حديث");
  } else if (s.includes("قران")) {
    variants.add("القران");
    variants.add("قران");
  } else if (s.includes("انجليز") || s.toLowerCase().includes("english")) {
    variants.add("الانجليزية");
    variants.add("انجليزي");
    variants.add("english");
    variants.add("we can");
    variants.add("top goal");
    variants.add("super goal");
    variants.add("mega goal");
  } else if (s.includes("اجتماع")) {
    variants.add("الدراسات الاجتماعية");
    variants.add("دراسات اجتماعية");
    variants.add("اجتماعيات");
  } else if (s.includes("حاسب") || s.includes("رقمي") || s.includes("تقنية المعلومات")) {
    variants.add("الحاسب");
    variants.add("تقنية المعلومات");
    variants.add("المهارات الرقمية");
  }
  const lower = normalizedTitle.toLowerCase();
  for (const v of variants) {
    if (v && lower.includes(v.toLowerCase())) return true;
  }
  return false;
}

const ORDINAL_NUM_LOOKUP: Array<{ label: string; value: number }> = (() => {
  const entries: Array<{ label: string; value: number }> = [];
  for (let n = 1; n <= 20; n++) {
    entries.push({ label: normalizeArabicForMatch(arabicOrdinal(n, "m")), value: n });
    entries.push({ label: normalizeArabicForMatch(arabicOrdinal(n, "f")), value: n });
    const bareM = normalizeArabicForMatch(arabicOrdinal(n, "m")).replace(/^ال/, "");
    const bareF = normalizeArabicForMatch(arabicOrdinal(n, "f")).replace(/^ال/, "");
    entries.push({ label: bareM, value: n });
    entries.push({ label: bareF, value: n });
  }
  // Longer phrases first (e.g. «الثاني عشر» before «الثاني»).
  return entries.sort((a, b) => b.label.length - a.label.length);
})();

const COORD_END_BOUNDARY = "(?=$|[\\s|｜–—\\-:：,،.()\\[\\]«»/])";

/**
 * Extract all unit/chapter/lesson numbers explicitly mentioned in a video title.
 * Ignores «الفصل الدراسي ...» so semester numbers are never mistaken for chapter numbers.
 */
export function extractTitleCoordinates(rawTitle: string): {
  units: number[];
  chapters: number[];
  lessons: number[];
} {
  const t = toWesternDigits(normalizeArabicForMatch(rawTitle));
  const units = new Set<number>();
  const chapters = new Set<number>();
  const lessons = new Set<number>();

  const collectFor = (kind: "الوحدة" | "الفصل" | "الدرس", out: Set<number>) => {
    const negSemester = kind === "الفصل" ? "(?!الدراسي(?:\\s|$))" : "";
    // Numeric forms: «الدرس 4», «الفصل 2», «الوحدة 1» (do not match «الدرس 1» inside «الدرس 10»).
    const numRe = new RegExp(`${kind}\\s+${negSemester}(\\d+)(?!\\d)`, "g");
    let m: RegExpExecArray | null;
    while ((m = numRe.exec(t)) !== null) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > 0) out.add(n);
    }
    // Arabic ordinal forms: check longest phrases first and mask matched spans so
    // «الثاني عشر» does not also emit «الثاني».
    let masked = t;
    for (const entry of ORDINAL_NUM_LOOKUP) {
      const re = new RegExp(`${kind}\\s+${negSemester}${entry.label}${COORD_END_BOUNDARY}`, "g");
      if (re.test(masked)) {
        out.add(entry.value);
        masked = masked.replace(re, `${kind} # `);
      }
    }
  };

  collectFor("الوحدة", units);
  collectFor("الفصل", chapters);
  collectFor("الدرس", lessons);

  return {
    units: [...units],
    chapters: [...chapters],
    lessons: [...lessons],
  };
}

/** True when the normalized title carries «الوحدة N», «الفصل N», or «الدرس N». */
function coordinateHit(
  normalizedTitle: string,
  kind: "الوحدة" | "الفصل" | "الدرس",
  n: number
): boolean {
  const coords = extractTitleCoordinates(normalizedTitle);
  if (kind === "الوحدة") return coords.units.includes(n);
  if (kind === "الفصل") return coords.chapters.includes(n);
  return coords.lessons.includes(n);
}

/**
 * True when the video title mentions a DIFFERENT number than the scanned
 * coordinate for any of unit / chapter / lesson (e.g. code says lesson 4,
 * video title says lesson 6).
 */
export function hasConflictingCoordinate(
  rawTitle: string,
  coords: { unit?: number | null; chapter?: number | null; lesson?: number | null }
): boolean {
  const found = extractTitleCoordinates(rawTitle);
  if (coords.unit != null && found.units.some((u) => u !== coords.unit)) return true;
  if (coords.chapter != null && found.chapters.some((c) => c !== coords.chapter)) return true;
  if (coords.lesson != null && found.lessons.some((l) => l !== coords.lesson)) return true;
  return false;
}

/**
 * Strict coordinate verification for a scanned IEN lesson:
 * - At least one coordinate (unit, chapter, or lesson) must be present in ctx.
 * - ALL coordinates present in ctx must explicitly match inside the video title.
 * - ZERO conflicting unit/chapter/lesson coordinates may appear in the title.
 * - Subject (when given) and grade (when given) must also match.
 *
 * This replaces the old loose OR check that allowed wrong chapters/lessons
 * (or wrong subjects/grades) to be marked as verified.
 */
export function hasUnitOrLessonCoordinateHit(
  item: YouTubeSearchItem,
  ctx: IenYouTubeContext
): boolean {
  const t = normalizeArabicForMatch(item.title);
  if (!titleSubjectMatches(t, ctx.subjectName)) return false;
  if ((ctx.gradeLabel || ctx.gradeNumber != null) && !titleGradeMatches(item.title, ctx.gradeLabel, ctx.gradeNumber)) {
    return false;
  }
  const hasAny = ctx.unit != null || ctx.chapter != null || ctx.lesson != null;
  if (!hasAny) return false;
  if (hasConflictingCoordinate(item.title, ctx)) return false;
  if (ctx.unit != null && !coordinateHit(t, "الوحدة", ctx.unit)) return false;
  if (ctx.chapter != null && !coordinateHit(t, "الفصل", ctx.chapter)) return false;
  if (ctx.lesson != null && !coordinateHit(t, "الدرس", ctx.lesson)) return false;
  return true;
}

function titleMatchScore(item: YouTubeSearchItem, ctx: IenYouTubeContext): number {
  const t = normalizeArabicForMatch(item.title);
  let score = 0;
  if (ctx.subjectName && titleSubjectMatches(t, ctx.subjectName)) score += 3;
  if (ctx.gradeLabel || ctx.gradeNumber != null) {
    if (titleGradeMatches(item.title, ctx.gradeLabel, ctx.gradeNumber)) score += 2;
  }
  if (ctx.unit != null && coordinateHit(t, "الوحدة", ctx.unit)) score += 2;
  if (ctx.lesson != null && coordinateHit(t, "الدرس", ctx.lesson)) score += 2;
  if (ctx.chapter != null && coordinateHit(t, "الفصل", ctx.chapter)) score += 1;
  return score;
}

export interface RankedVideo extends YouTubeSearchItem {
  official: boolean;
  score: number;
}

/** Rank search items against the lesson coordinates; best match first. */
export function rankVideos(
  items: YouTubeSearchItem[],
  ctx: IenYouTubeContext,
  officialOnly: boolean
): RankedVideo[] {
  return items
    .map((item) => ({
      ...item,
      official: isOfficialAinChannel(item.channelTitle),
      score: titleMatchScore(item, ctx),
    }))
    .filter((item) => item.videoId && (!officialOnly || item.official))
    .sort((a, b) => b.score - a.score);
}

const BOILERPLATE_SEGMENT_PATTERNS: RegExp[] = [
  /الصف/, // any grade segment («الصف الخامس الابتدائي», «خامس ابتدائي» handled below too)
  /ابتدائي|ابتدائية|متوسط|ثانوي|المرحلة/,
  // NOTE: no \b here — JS regex word boundaries are ASCII-only and never
  // fire next to Arabic letters, so anchor on whitespace/end instead.
  /^الوحدة(\s|$)/,
  /^الدرس(\s|$)/,
  /^الفصل(\s|$)/,
];

// Channel-branding segments («دروس عين», «عين دروس», «منصة عين») — matched
// as whole segments so a real lesson name that merely contains «عين»
// (e.g. a science lesson about the eye) is not discarded.
function isChannelBrandingSegment(normalizedSegment: string): boolean {
  return (
    normalizedSegment === "عين" ||
    normalizedSegment.includes("دروس عين") ||
    normalizedSegment.includes("عين دروس") ||
    normalizedSegment.includes("منصة عين") ||
    normalizedSegment.includes("قناة عين")
  );
}

/**
 * Extract the lesson name from an «عين دروس» video title. Their titles are
 * segment boilerplate around the lesson name, e.g.
 *   «الدراسات الإسلامية | الصف الخامس الابتدائي | الوحدة الثانية | الدرس الثاني | فضل بناء المساجد»
 *   «الدراسات الإسلامية – الصف الخامس – الوحدة الثانية – الدرس الثاني: فضل بناء المساجد»
 * Segments that are the subject, grade, unit/chapter/lesson coordinates or
 * channel branding are dropped; the lesson name is what remains. Returns
 * null when nothing unambiguous remains — never a guess.
 */
export function extractLessonTitleFromVideoTitle(
  rawTitle: string,
  ctx: IenYouTubeContext
): string | null {
  if (!rawTitle) return null;
  const subjectNorm = ctx.subjectName ? normalizeArabicForMatch(ctx.subjectName) : "";
  const segments = rawTitle
    .split(/[|｜–—\-:：«»]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const candidates = segments.filter((segment) => {
    const n = normalizeArabicForMatch(segment);
    if (n.length < 4) return false;
    if (subjectNorm && n.includes(subjectNorm)) return false;
    if (isChannelBrandingSegment(n)) return false;
    if (BOILERPLATE_SEGMENT_PATTERNS.some((re) => re.test(n))) return false;
    return true;
  });
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  // Several non-boilerplate segments: only trust a clearly dominant one.
  const sorted = [...candidates].sort((a, b) => b.length - a.length);
  return sorted[0].length >= sorted[1].length + 4 ? sorted[0] : null;
}

/** Normalize a raw YouTube Data API search response into plain items. */
export function parseYouTubeSearchResponse(json: any): YouTubeSearchItem[] {
  const items = Array.isArray(json?.items) ? json.items : [];
  const out: YouTubeSearchItem[] = [];
  for (const item of items) {
    const videoId = typeof item?.id?.videoId === "string" ? item.id.videoId : "";
    if (!videoId) continue;
    out.push({
      videoId,
      title: decodeHtmlEntities(String(item?.snippet?.title || "")),
      channelTitle: decodeHtmlEntities(String(item?.snippet?.channelTitle || "")),
    });
  }
  return out;
}

type FetchFn = (url: string, init?: any) => Promise<any>;

async function searchYouTube(
  query: string,
  apiKey: string,
  fetchFn: FetchFn,
  timeoutMs: number
): Promise<YouTubeSearchItem[] | null> {
  const url =
    "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5" +
    `&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), Math.max(400, timeoutMs))
    : null;
  try {
    const res = await fetchFn(url, controller ? { signal: controller.signal } : undefined);
    if (!res || !res.ok) return null;
    const json = await res.json();
    return parseYouTubeSearchResponse(json);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function toResult(ranked: RankedVideo, ctx: IenYouTubeContext): IenYouTubeResult {
  const title = ranked.official
    ? extractLessonTitleFromVideoTitle(ranked.title, ctx)
    : null;
  // A title surfaced by a bare coordinate search is verified ONLY when the
  // video title itself carries a matching unit/lesson coordinate. Without
  // that hit the extracted title stays an unverified candidate — the
  // caller must never present it as the lesson's real name (it may be a
  // different lesson from the same subject/grade that merely ranked first).
  const titleVerified = !!title && hasUnitOrLessonCoordinateHit(ranked, ctx);
  return {
    youtubeUrl: `https://www.youtube.com/watch?v=${ranked.videoId}`,
    youtubeVideoId: ranked.videoId,
    officialChannel: ranked.official,
    title,
    titleVerified,
  };
}

export interface IenYouTubeDeps {
  apiKey?: string;
  fetchFn?: FetchFn;
}

/**
 * Find the lesson video for a scanned IEN code on YouTube.
 * Returns null when the feature is off (no API key), when no usable video
 * is found, or on any error — the caller then keeps the coordinates-only
 * flow. Cached per code for the session.
 */
export async function lookupIenLessonOnYouTube(
  ctx: IenYouTubeContext,
  deps: IenYouTubeDeps = {}
): Promise<IenYouTubeResult | null> {
  const apiKey = (deps.apiKey ?? getYouTubeApiKey()).trim();
  if (!apiKey) return null; // feature off — Ahmed adds the secret himself

  const cacheKey =
    ctx.code ||
    [ctx.subjectName, ctx.gradeNumber, ctx.unit, ctx.chapter, ctx.lesson].join("|");
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

  const fetchFn: FetchFn = deps.fetchFn ?? ((url, init) => fetch(url, init));
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const queries = buildIenYouTubeQueries(ctx);
  let result: IenYouTubeResult | null = null;

  try {
    for (let i = 0; i < queries.length; i++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const items = await searchYouTube(queries[i], apiKey, fetchFn, remaining);
      if (!items) continue;
      const officials = rankVideos(items, ctx, true);
      for (const candidate of officials) {
        const evaluated = toResult(candidate, ctx);
        // Accept ONLY a strictly coordinate-verified official «عين دروس» video.
        // Never return an unverified video (it could be a different lesson from
        // the same subject/grade that merely ranked first).
        if (evaluated.titleVerified && evaluated.title) {
          result = evaluated;
          break;
        }
      }
      if (result) break;
    }
  } catch {
    result = null;
  }

  cache.set(cacheKey, result);
  return result;
}

/**
 * True when the video title's grade segment matches the scanned grade —
 * the full grade label («الصف الخامس الابتدائي»), its shortened form
 * («الخامس الابتدائي»), or the bare ordinal word («خامس») as it appears in
 * titles like «… - خامس ابتدائي». No grade information to check against
 * means NO match: an unverifiable grade is a failed verification.
 */
function titleGradeMatches(
  rawTitle: string,
  gradeLabel?: string,
  gradeNumber?: number | null
): boolean {
  const t = normalizeArabicForMatch(rawTitle);
  if (gradeLabel) {
    const label = normalizeArabicForMatch(gradeLabel);
    if (label && t.includes(label)) return true;
    const shortLabel = label.replace(/^الصف\s+/, "");
    if (shortLabel && t.includes(shortLabel)) return true;
  }
  if (gradeNumber != null) {
    for (const gender of ["m", "f"] as const) {
      const ordinalWord = arabicOrdinal(gradeNumber, gender).replace(/^ال/, "");
      if (ordinalWord && t.includes(ordinalWord)) return true;
    }
  }
  return false;
}

export interface IenTitleVerification {
  /** Lesson title extracted from the official video's own title. */
  title: string;
  youtubeUrl: string;
  officialChannel: true;
  /** True only when all provided unit/chapter/lesson coordinates matched with zero conflicts. */
  coordinatesVerified: boolean;
  /** True when the matched video satisfies subject matching. */
  subjectMatched: boolean;
  /** True when the matched video satisfies grade matching. */
  gradeMatched: boolean;
  /** Always false on returned results (conflicting videos are rejected). */
  hasConflictingCoords: false;
}

/**
 * Verify a lesson title extracted from an official `ien.edu.sa` page against
 * the official «عين دروس» YouTube channel.
 *
 * Strict rules:
 * - Official «عين دروس» channel only.
 * - Grade MUST match.
 * - Subject (when given) MUST match.
 * - Any conflicting unit/chapter/lesson coordinate in the video title rejects it.
 * - When `requireCoords` is true (default when `coords` is passed), ALL supplied
 *   unit/chapter/lesson coordinates must also appear in the video title.
 *   When `requireCoords` is false (dual-source mode where Source A already came
 *   from the exact `ien.edu.sa` page via Google Search grounding), titles that
 *   omit coordinates are allowed as long as they have ZERO conflicting coordinates.
 */
export async function verifyIenTitleOnYouTube(
  proposedTitle: string,
  gradeLabel?: string,
  gradeNumber?: number | null,
  subjectName?: string,
  deps: IenYouTubeDeps = {},
  coords?: {
    unit?: number | null;
    chapter?: number | null;
    lesson?: number | null;
    requireCoords?: boolean;
  }
): Promise<IenTitleVerification | null> {
  const apiKey = (deps.apiKey ?? getYouTubeApiKey()).trim();
  if (!apiKey) return null; // feature off
  const proposal = (proposedTitle || "").trim();
  if (!proposal) return null;

  const fetchFn: FetchFn = deps.fetchFn ?? ((url, init) => fetch(url, init));
  try {
    const items = await searchYouTube(
      `${proposal} عين دروس`,
      apiKey,
      fetchFn,
      7_000
    );
    if (!items) return null;
    const proposalNorm = normalizeArabicForMatch(proposal);
    if (!proposalNorm) return null;
    const hasCoords = Boolean(
      coords && (coords.unit != null || coords.chapter != null || coords.lesson != null)
    );
    const mustMatchAllCoords = hasCoords && (coords?.requireCoords !== false);
    for (const item of items) {
      if (!item.videoId || !isOfficialAinChannel(item.channelTitle)) continue;
      if (!titleGradeMatches(item.title, gradeLabel, gradeNumber)) continue;
      const normTitle = normalizeArabicForMatch(item.title);
      if (!titleSubjectMatches(normTitle, subjectName)) continue;
      if (coords && hasConflictingCoordinate(item.title, coords)) continue;
      if (mustMatchAllCoords && coords) {
        if (coords.unit != null && !coordinateHit(normTitle, "الوحدة", coords.unit)) continue;
        if (coords.chapter != null && !coordinateHit(normTitle, "الفصل", coords.chapter)) continue;
        if (coords.lesson != null && !coordinateHit(normTitle, "الدرس", coords.lesson)) continue;
      }
      const extracted = extractLessonTitleFromVideoTitle(item.title, {
        code: "",
        subjectName,
      });
      if (!extracted) continue;
      const extractedNorm = normalizeArabicForMatch(extracted);
      if (
        extractedNorm === proposalNorm ||
        extractedNorm.includes(proposalNorm) ||
        proposalNorm.includes(extractedNorm)
      ) {
        const allCoordsPresent = Boolean(
          hasCoords &&
          coords &&
          (coords.unit == null || coordinateHit(normTitle, "الوحدة", coords.unit)) &&
          (coords.chapter == null || coordinateHit(normTitle, "الفصل", coords.chapter)) &&
          (coords.lesson == null || coordinateHit(normTitle, "الدرس", coords.lesson))
        );
        return {
          title: extracted,
          youtubeUrl: `https://www.youtube.com/watch?v=${item.videoId}`,
          officialChannel: true,
          coordinatesVerified: allCoordsPresent,
          subjectMatched: true,
          gradeMatched: true,
          hasConflictingCoords: false,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Test/debug helper: forget cached lookups (e.g. after the key appears). */
export function clearIenYouTubeCache(): void {
  cache.clear();
}

// Re-exported so callers that already import the id extractor from the
// service layer keep working.
export { extractYouTubeVideoId };
