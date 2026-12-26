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

/** Western + Arabic-Indic digit spellings of a small number: ["2", "٢"]. */
function numberVariants(n: number): string[] {
  const western = String(n);
  const arabicIndic = western.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
  return western === arabicIndic ? [western] : [western, arabicIndic];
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

/** True when the normalized title carries «الوحدة N» or «الدرس N» in any spelling. */
function coordinateHit(
  normalizedTitle: string,
  kind: "الوحدة" | "الدرس",
  n: number,
  gender: "m" | "f"
): boolean {
  const forms = [
    `${kind} ${arabicOrdinal(n, gender)}`,
    ...numberVariants(n).map((v) => `${kind} ${v}`),
  ];
  return forms.some((f) => normalizedTitle.includes(normalizeArabicForMatch(f)));
}

/**
 * True when the video title itself carries a matching unit OR lesson
 * coordinate. This is the ONLY basis on which a title from a coordinate
 * search may be called verified: «عين دروس» titles usually omit the
 * coordinates entirely, so a title picked from a bare coordinate search
 * (where every official result ties on subject/grade) is just whichever
 * lesson happened to rank first — NOT this lesson's name.
 */
export function hasUnitOrLessonCoordinateHit(
  item: YouTubeSearchItem,
  ctx: IenYouTubeContext
): boolean {
  const t = normalizeArabicForMatch(item.title);
  if (ctx.unit != null && coordinateHit(t, "الوحدة", ctx.unit, "f")) return true;
  if (ctx.lesson != null && coordinateHit(t, "الدرس", ctx.lesson, "m")) return true;
  return false;
}

function titleMatchScore(item: YouTubeSearchItem, ctx: IenYouTubeContext): number {
  const t = normalizeArabicForMatch(item.title);
  let score = 0;
  if (ctx.subjectName && t.includes(normalizeArabicForMatch(ctx.subjectName))) score += 3;
  if (ctx.gradeLabel) {
    if (t.includes(normalizeArabicForMatch(ctx.gradeLabel))) score += 2;
    else if (ctx.gradeNumber != null) {
      // Titles often shorten «الصف الخامس» to «خامس ابتدائي».
      const ordinalWord = arabicOrdinal(ctx.gradeNumber, "m").replace(/^ال/, "");
      if (ordinalWord && t.includes(ordinalWord)) score += 2;
    }
  }
  if (ctx.unit != null && coordinateHit(t, "الوحدة", ctx.unit, "f")) score += 2;
  if (ctx.lesson != null && coordinateHit(t, "الدرس", ctx.lesson, "m")) score += 2;
  if (ctx.chapter != null) {
    const forms = [`الفصل ${arabicOrdinal(ctx.chapter, "m")}`, ...numberVariants(ctx.chapter).map((v) => `الفصل ${v}`)];
    if (forms.some((f) => t.includes(normalizeArabicForMatch(f)))) score += 1;
  }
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
  let reserve: RankedVideo | null = null;

  try {
    for (let i = 0; i < queries.length; i++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const items = await searchYouTube(queries[i], apiKey, fetchFn, remaining);
      if (!items) continue;
      if (i === 0) {
        const official = rankVideos(items, ctx, true)[0];
        if (official) {
          result = toResult(official, ctx);
          break;
        }
        // No official video for the specific query: keep the best overall
        // match as a reserve, then still try the broader query.
        reserve = rankVideos(items, ctx, false)[0] ?? null;
      } else {
        const best = rankVideos(items, ctx, false)[0];
        if (best) {
          result = toResult(best, ctx);
          break;
        }
      }
    }
    if (!result && reserve) result = toResult(reserve, ctx);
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
}

/**
 * Verify a PROPOSED lesson title against the official «عين دروس» channel.
 *
 * The coordinate search cannot identify a lesson (official titles carry no
 * unit/chapter/lesson coordinates, so every same-subject/grade lesson
 * ties). A title, once known, CAN be checked: search YouTube for the title
 * itself and accept only an official-channel video whose own title both
 * extracts to the proposed title (equal, or one contains the other, after
 * normalization) and carries the scanned grade. Anything else — a title
 * that exists only for other grades, a third-party upload, a near miss —
 * is rejected. Never throws; null on any failure or when the feature is
 * off (no API key).
 */
export async function verifyIenTitleOnYouTube(
  proposedTitle: string,
  gradeLabel?: string,
  gradeNumber?: number | null,
  subjectName?: string,
  deps: IenYouTubeDeps = {}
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
    for (const item of items) {
      if (!item.videoId || !isOfficialAinChannel(item.channelTitle)) continue;
      if (!titleGradeMatches(item.title, gradeLabel, gradeNumber)) continue;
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
        return {
          title: extracted,
          youtubeUrl: `https://www.youtube.com/watch?v=${item.videoId}`,
          officialChannel: true,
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
