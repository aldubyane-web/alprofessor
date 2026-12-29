import { GoogleGenAI, Type, Modality } from "@google/genai";
import { normalizeArabicForSpeech } from "../utils/arabicSpeechNormalizer";
import { SUBJECTS_LIST } from "../data/curriculumData";
import { verifyIenTitleOnYouTube } from "./youtubeService";
import { isIenUrl, verifyDualSourceAgreement } from "../utils/ienCode";

// Official Kottby.net URLs mapped strictly to user specification:
// • الصف الأول ابتدائي ← رابط: /s1/
// • الصف الثاني ابتدائي ← رابط: /s2/
// • الصف الثالث ابتدائي ← رابط: /tnaf3/
// • الصف الرابع ابتدائي ← رابط: /s4/
// • الصف الخامس ابتدائي ← رابط: /s5/
// • الصف السادس ابتدائي ← رابط: /s6/
// • الصف الأول متوسط ← رابط: /m1/
// • الصف الثاني متوسط ← رابط: /m2/
// • الصف الثالث متوسط ← رابط: /m3/
// • الصف الأول ثانوي ← رابط: /t1/
// • الصف الثاني ثانوي ← رابط: /t2/
// • الصف الثالث ثانوي ← رابط: /t3/
const KOTTBY_GRADE_URLS: Record<string, string> = {
  // المرحلة الابتدائية
  "الصف الأول ابتدائي": "https://www.kottby.net/s1/",
  "الصف الأول الابتدائي": "https://www.kottby.net/s1/",
  "الصف الثاني ابتدائي": "https://www.kottby.net/s2/",
  "الصف الثاني الابتدائي": "https://www.kottby.net/s2/",
  "الصف الثالث ابتدائي": "https://www.kottby.net/tnaf3/",
  "الصف الثالث الابتدائي": "https://www.kottby.net/tnaf3/",
  "الصف الرابع ابتدائي": "https://www.kottby.net/s4/",
  "الصف الرابع الابتدائي": "https://www.kottby.net/s4/",
  "الصف الخامس ابتدائي": "https://www.kottby.net/s5/",
  "الصف الخامس الابتدائي": "https://www.kottby.net/s5/",
  "الصف السادس ابتدائي": "https://www.kottby.net/s6/",
  "الصف السادس الابتدائي": "https://www.kottby.net/s6/",
  // المرحلة المتوسطة
  "الصف الأول متوسط": "https://www.kottby.net/m1/",
  "الصف الثاني متوسط": "https://www.kottby.net/m2/",
  "الصف الثالث متوسط": "https://www.kottby.net/m3/",
  // المرحلة الثانوية
  "الصف الأول ثانوي": "https://www.kottby.net/t1/",
  "الأول ثانوي (السنة الأولى المشتركة)": "https://www.kottby.net/t1/",
  "الصف الثاني ثانوي": "https://www.kottby.net/t2/",
  "الثاني ثانوي — المسار العلمي (العام)": "https://www.kottby.net/t2/",
  "الصف الثالث ثانوي": "https://www.kottby.net/t3/",
  "الثالث ثانوي — المسار العلمي (العام)": "https://www.kottby.net/t3/",
};

const KOTTBY_DETAILED_LESSON_LINKS: { pattern: RegExp; gradePattern: RegExp; url: string; title: string }[] = [
  { pattern: /مقارن|تصنيف/i, gradePattern: /أول ابتدائي|1 ابتدائي|١ ابتدائي/i, url: "https://www.kottby.net/tsnef-1/", title: "المقارنة والتصنيف" },
  { pattern: /أعداد.*حتى 5|اعداد.*حتى 5|أعداد.*حتى ٥/i, gradePattern: /أول ابتدائي|1 ابتدائي|١ ابتدائي/i, url: "https://www.kottby.net/hta-1/", title: "الأعداد حتى 5" },
  { pattern: /موقع|نمط|الأنماط/i, gradePattern: /أول ابتدائي|1 ابتدائي|١ ابتدائي/i, url: "https://www.kottby.net/nmd-1/", title: "الموقع والنمط" },
  { pattern: /أعداد.*حتى 10|اعداد.*حتى 10|أعداد.*حتى ١٠/i, gradePattern: /أول ابتدائي|1 ابتدائي|١ ابتدائي/i, url: "https://www.kottby.net/aladad-1/", title: "الأعداد حتى 10" },
  { pattern: /أعداد.*حتى 20|اعداد.*حتى 20|أعداد.*حتى ٢٠/i, gradePattern: /أول ابتدائي|1 ابتدائي|١ ابتدائي/i, url: "https://www.kottby.net/adad-1/", title: "الأعداد حتى 20" },
  {
    pattern: /طرائق الجمع|جمل الجمع|حقائق الجمع|الفصل السادس.*رياضيات/i,
    gradePattern: /أول ابتدائي|1 ابتدائي|١ ابتدائي/i,
    url: "https://www.kottby.net/%D8%AD%D9%84-%D8%A7%D9%84%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D8%B3%D8%A7%D8%AF%D8%B3-%D8%B1%D9%8A%D8%A7%D8%B6%D9%8A%D8%A7%D8%AA-%D9%81%D9%A1/",
    title: "درس الجمع وحل الفصل السادس رياضيات",
  },
];

export function resolveOfficialKottbyUrl(grade?: string, title?: string, question?: string): string {
  // 1. Exact grade mapping is priority #1 to ensure direct connection to the specified Kottby URL
  if (grade) {
    const trimmedGrade = grade.trim();
    if (KOTTBY_GRADE_URLS[trimmedGrade]) {
      return KOTTBY_GRADE_URLS[trimmedGrade];
    }
    for (const [key, val] of Object.entries(KOTTBY_GRADE_URLS)) {
      if (trimmedGrade.includes(key) || key.includes(trimmedGrade)) {
        return val;
      }
    }
    // Partial keywords
    if (trimmedGrade.includes("أول ابتدائي") || trimmedGrade.includes("1 ابتدائي") || trimmedGrade.includes("١ ابتدائي")) return "https://www.kottby.net/s1/";
    if (trimmedGrade.includes("ثاني ابتدائي") || trimmedGrade.includes("2 ابتدائي") || trimmedGrade.includes("٢ ابتدائي")) return "https://www.kottby.net/s2/";
    if (trimmedGrade.includes("ثالث ابتدائي") || trimmedGrade.includes("3 ابتدائي") || trimmedGrade.includes("٣ ابتدائي")) return "https://www.kottby.net/tnaf3/";
    if (trimmedGrade.includes("رابع ابتدائي") || trimmedGrade.includes("4 ابتدائي") || trimmedGrade.includes("٤ ابتدائي")) return "https://www.kottby.net/s4/";
    if (trimmedGrade.includes("خامس ابتدائي") || trimmedGrade.includes("5 ابتدائي") || trimmedGrade.includes("٥ ابتدائي")) return "https://www.kottby.net/s5/";
    if (trimmedGrade.includes("سادس ابتدائي") || trimmedGrade.includes("6 ابتدائي") || trimmedGrade.includes("٦ ابتدائي")) return "https://www.kottby.net/s6/";
    if (trimmedGrade.includes("أول متوسط") || trimmedGrade.includes("1 متوسط")) return "https://www.kottby.net/m1/";
    if (trimmedGrade.includes("ثاني متوسط") || trimmedGrade.includes("2 متوسط")) return "https://www.kottby.net/m2/";
    if (trimmedGrade.includes("ثالث متوسط") || trimmedGrade.includes("3 متوسط")) return "https://www.kottby.net/m3/";
    if (trimmedGrade.includes("أول ثانوي") || trimmedGrade.includes("1 ثانوي")) return "https://www.kottby.net/t1/";
    if (trimmedGrade.includes("ثاني ثانوي") || trimmedGrade.includes("2 ثانوي")) return "https://www.kottby.net/t2/";
    if (trimmedGrade.includes("ثالث ثانوي") || trimmedGrade.includes("3 ثانوي")) return "https://www.kottby.net/t3/";
  }

  const combined = `${title || ""} ${question || ""}`;
  // 2. Check detailed solutions list strictly scoped by gradePattern when a grade is provided
  if (grade) {
    for (const item of KOTTBY_DETAILED_LESSON_LINKS) {
      if (item.gradePattern.test(grade) && item.pattern.test(combined)) {
        return item.url;
      }
    }
  } else {
    for (const item of KOTTBY_DETAILED_LESSON_LINKS) {
      if (item.pattern.test(combined)) {
        return item.url;
      }
    }
  }

  // 3. Fallback to general kottby search
  return `https://www.kottby.net/?s=${encodeURIComponent(combined || "حلول الكتب المدرسية")}`;
}

// In-memory cache for synthesized audio to eliminate quota exhaustion and provide instant responses
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();

// Helper to get browser Gemini AI client using VITE_GEMINI_API_KEY
function getGeminiClient(): GoogleGenAI {
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("مفتاح VITE_GEMINI_API_KEY غير مُعدّ في متغيرات البيئة.");
  }
  return new GoogleGenAI({ apiKey });
}

// Fast-failover model sequence for high demand (503/429): the primary model
// plus ONE alternate current Flash model, each attempt with a hard timeout.
// The previous behaviour (trying every fallback model in sequence with no
// timeout and no backoff) caused minutes of silent spinning before the user
// finally saw a "system busy" message.
const FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-flash-latest",
  "gemini-3.8-flash",
];

const ATTEMPT_TIMEOUT_MS = 60_000;
const BUSY_MESSAGE = "الخدمة مشغولة حاليًا من جهة Google — أعد المحاولة بعد دقيقة";
const TIMEOUT_MESSAGE = "استغرق الرد من الخدمة وقتًا أطول من المعتاد — تحقق من اتصالك وأعد المحاولة";

/**
 * Content-integrity guard (أمانة المحتوى) — interpolated into EVERY
 * student-facing generation prompt in this file.
 *
 * Ahmed's directive: this app teaches Qur'an and Islamic studies to
 * students, so an invented verse, hadith, name, date, or ruling is
 * تحريف (distortion), not a mere bug. The rule encoded here is
 * "verified or silent, never fabricate": quote sacred text only when
 * certain of its exact wording; otherwise explain the general meaning
 * without attributing a specific text.
 */
const CONTENT_INTEGRITY_GUARD = `
⛔ أمانة المحتوى (إلزامية قطعية — تسبق كل تعليمات أخرى):
- لا تذكر آية قرآنية أو حديثًا نبويًا إلا بنصّه الصحيح الثابت كما هو في كتاب الطالب أو المصحف/السنة، وإن لم تكن متأكدًا من النص حرفيًا فلا تذكره أبدًا واكتفِ بشرح المعنى العام دون نسبة نصّ محدد.
- لا تنسب للنبي ﷺ أو لله تعالى قولًا لست متأكدًا منه، ولا تخترع أسماء أو تواريخ أو أحكامًا شرعية؛ عند الشك قل إن هذه النقطة تُراجع في الكتاب المدرسي.
- التزم بما في الدرس والمنهج السعودي الرسمي، ولا تُدخل معلومات من خارج الدرس على أنها منه.
`;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`TIMEOUT:${label}`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function isTimeoutError(error: any): boolean {
  return String(error?.message || "").startsWith("TIMEOUT:");
}

async function generateContentWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: any;
    config?: any;
    preferredModel?: string;
  }
) {
  const defaultPreferred = "gemini-3.1-flash-lite";
  const primary = params.preferredModel || defaultPreferred;
  const fallback = FALLBACK_MODELS.find((m) => m !== primary);
  const modelsToTry = fallback ? [primary, fallback] : [primary];

  let lastError: any = null;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const model = modelsToTry[attempt];
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        }),
        ATTEMPT_TIMEOUT_MS,
        model
      );
      return response;
    } catch (err: any) {
      lastError = err;
      const status = err?.status || (err?.message?.includes("503") ? 503 : "error");
      console.log(
        `[Gemini Resilience] Model ${model} returned ${status} (attempt ${attempt + 1}/${modelsToTry.length}).`
      );
      if (attempt < modelsToTry.length - 1) {
        // Single quick failover; brief pause only when Google reports overload/quota.
        if (isServiceBusyError(err)) {
          await delay(800);
        }
        continue;
      }
    }
  }

  console.error("[Gemini Resilience] All models exhausted:", lastError);
  throw lastError || new Error(BUSY_MESSAGE);
}

function cleanAndParseJSON(rawText: string): any {
  if (!rawText) return {};
  let cleaned = rawText.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt relaxed regex extraction
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error("Invalid JSON returned by the model");
  }
}

function isServiceBusyError(error: any): boolean {
  const msg = String(error?.message || "");
  return (
    error?.status === 503 ||
    error?.status === 429 ||
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("quota")
  );
}

// Shared response schema builder conforming to Ministry of Education & Kottby standard breakdown:
// 1. Concept Definition (المفهوم والتعريف)
// 2. Rules & Formulas (القواعد والقوانين)
// 3. Step-by-Step Breakdown (الخطوات التفصيلية)
// 4. Illustrative Examples (الأمثلة المحلولة)
// 5. Final Answer & Solutions (الحلول والنتيجة)
// 6. Lesson Summary (الخلاصة في النهاية فقط)
function getProfessorResponseSchema() {
  const stepItemSchema = {
    type: Type.OBJECT,
    properties: {
      stepNumber: { type: Type.INTEGER },
      title: { type: Type.STRING, description: "عنوان الخطوة" },
      explanation: { type: Type.STRING, description: "الشرح التفصيلي للخطوة" },
      mathOrCode: { type: Type.STRING, description: "المعادلة أو التعبير أو التطبيق العملي لهذه الخطوة" },
      whyThisStep: { type: Type.STRING, description: "لماذا قمنا بهذه الخطوة وكيف فكرنا" },
    },
    required: ["stepNumber", "title", "explanation"],
  };

  const illustrativeExampleSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "عنوان المثال التوضيحي الشارح (مثل: مثال توضيحي ١)" },
      exampleProblem: { type: Type.STRING, description: "نص المسألة أو المثال التوضيحي من الدرس" },
      workedSolution: { type: Type.STRING, description: "خطوات حل المثال التوضيحي بالتفصيل كمعلم" },
      teacherNotes: { type: Type.STRING, description: "إضاءة المعلم وتوضيح الفكرة المستفادة من المثال" },
    },
    required: ["title", "exampleProblem", "workedSolution"],
  };

  const keyTermSchema = {
    type: Type.OBJECT,
    properties: {
      term: { type: Type.STRING },
      simpleMeaning: { type: Type.STRING },
      englishOrPronunciation: { type: Type.STRING },
    },
    required: ["term", "simpleMeaning"],
  };

  const practiceQuestionSchema = {
    type: Type.OBJECT,
    properties: {
      question: { type: Type.STRING, description: "سؤال تدريبي مشابه لاختبار فهم الطالب" },
      options: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "خيارات الإجابة (أربعة خيارات)",
      },
      correctOptionIndex: { type: Type.INTEGER, description: "رقم الخيار الصحيح يبدأ من 0" },
      explanation: { type: Type.STRING, description: "تفسير سبب صحة هذه الإجابة" },
    },
    required: ["question", "options", "correctOptionIndex", "explanation"],
    description: "سؤال تدريبي تفاعلي فوري ليتأكد الطالب من استيعابه للشرح",
  };

  const ktbbyReferenceSchema = {
    type: Type.OBJECT,
    properties: {
      sourceName: { type: Type.STRING, description: "اسم المنصات المرجعية: منصة كتبي التعليمية ومنصة مكتبتي" },
      sourceUrl: { type: Type.STRING, description: "رابط المصدر الرسمي للصف/الكتاب في منصة كتبي kottby.net" },
      officialBookTitle: { type: Type.STRING, description: "اسم الكتاب المناسب في المنهج السعودي" },
      curriculumStandard: { type: Type.STRING, description: "شرح ذكاء اصطناعي متوافق مع المنهج السعودي" },
      unitChapter: { type: Type.STRING, description: "اسم الوحدة أو الفصل في المنهج السعودي" },
      lessonTitle: { type: Type.STRING, description: "عنوان الدرس في المنهج السعودي" },
      pageNumber: { type: Type.STRING, description: "رقم الصفحة فقط إن كان ظاهراً بوضوح في صورة مرفوعة من الطالب أو أدخله الطالب بنفسه، وإلا اتركه فارغاً تماماً ولا تخمّن أي رقم صفحة" },
      verifiedSummary: { type: Type.STRING, description: "وصف موجز يوضح أن هذا شرح ذكاء اصطناعي متوافق مع المنهج السعودي، مع الإشارة إلى منصة كتبي كرابط مصدر رسمي ومنصة مكتبتي كمرجع ثانٍ بالاسم فقط" },
      searchQuery: { type: Type.STRING, description: "استعلام البحث الدقيق في منصة كتبي" },
    },
    required: ["sourceName", "sourceUrl", "officialBookTitle", "curriculumStandard", "lessonTitle"],
  };

  return {
    type: Type.OBJECT,
    properties: {
      detectedTitle: {
        type: Type.STRING,
        description: "عنوان الدرس أو المسألة المكتشفة من الصفحة أو السؤال باللغة العربية",
      },
      subjectIdentified: {
        type: Type.STRING,
        description: "المادة المحددة من المحتوى (مثل: الرياضيات، العلوم، الكيمياء، لغتي الخ)",
      },
      stageIdentified: {
        type: Type.STRING,
        description: "المرحلة الدراسية المستنتجة من المحتوى: elementary أو middle أو high",
      },
      gradeIdentified: {
        type: Type.STRING,
        description: "الصف الدراسي (مثل: الصف الثاني متوسط، الصف الأول ثانوي مسارات)",
      },
      termIdentified: {
        type: Type.STRING,
        description: "الفصل الدراسي (مثل: الفصل الدراسي الثاني)",
      },
      unitChapter: {
        type: Type.STRING,
        description: "الوحدة أو الفصل الدراسي في المنهج السعودي",
      },
      pageNumber: {
        type: Type.STRING,
        description: "رقم الصفحة فقط إن كان ظاهراً بوضوح في صورة مرفوعة من الطالب، وإلا اتركه فارغاً تماماً ولا تخترع أي رقم صفحة",
      },
      ktbbyReference: ktbbyReferenceSchema,
      extractedQuestion: {
        type: Type.STRING,
        description: "النص الكامل للسؤال أو التمرين المطلوب شرحه بدقة باللغة العربية",
      },
      professorGreeting: {
        type: Type.STRING,
        description: "ترحيب وتحفيز لطيف ومشجع من البروفيسور للطالب بأسلوب مرح وتفاعلي باللغة العربية",
      },
      conceptDefinition: {
        type: Type.STRING,
        description: "١. المفهوم والتعريف — تعريف علمي دقيق ومبسط ووافٍ للدرس بأسلوب معلم يشرح الدرس كاملاً (شرح مطوّل وليس سطراً واحداً)",
      },
      conceptExplanation: {
        type: Type.STRING,
        description: "شرح مطوّل ومفصّل للمفهوم الأساسي من الصفر مع تقسيمه إلى نقاط فرعية واضحة وتشبيهات حياتية تقرّب المعنى للطالب، دون أي اختصار أو تلخيص سريع (لا يقل عن عدة فقرات وافية)",
      },
      detailedLessonExplanation: {
        type: Type.STRING,
        description: "توسّع تدريسي معمّق يشرح خلفية الدرس، وعناصره الفرعية خطوة بخطوة، والعلاقة بين كل فكرة والتي تليها كما يشرح معلم متمكّن داخل الفصل الدراسي كاملاً",
      },
      rulesAndFormulas: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "٢. القواعد والقوانين — قائمة مفصّلة تتضمن كل قاعدة أو قانون أو نظرية مرتبطة بالدرس، مع شرح معنى كل رمز أو شرط تطبيقها وحالاتها الخاصة وكيفية استخدامها خطوة بخطوة (لا تكتفِ بسطر مختصر)",
      },
      illustrativeExamples: {
        type: Type.ARRAY,
        items: illustrativeExampleSchema,
        description: "٤. الأمثلة المحلولة — يجب تقديم مثالين محلولين كاملين على الأقل (مثال ١ ومثال ٢ أو أكثر)، كل مثال يتضمن نص المسألة كاملاً، وخطوات الحل الفرعية كاملة من البداية للنهاية دون قفزات، وإضاءات المعلم",
      },
      stepByStepSolution: {
        type: Type.ARRAY,
        items: stepItemSchema,
        description: "٣. الخطوات التفصيلية — خطوات حل مطوّلة ومقسّمة بوضوح واحدة تلو الأخرى (٤ إلى ٧ خطوات تفصيلية على الأقل متى أمكن)، تتضمن كل خطوة خطوات فرعية واضحة وحسابات أو تحليلات مفصّلة وتوضيح سببها",
      },
      finalAnswer: {
        type: Type.STRING,
        description: "الإجابة والنتيجة النهائية الواضحة والمحددة بدقة بالعربية مع التحقق من صحتها",
      },
      howWeReachedResult: {
        type: Type.STRING,
        description: "توضيح مفصّل لمسار التفكير وكيف انتقلنا من المعطيات عبر القاعدة إلى النتيجة النهائية لترسيخ الفهم",
      },
      realWorldConnection: {
        type: Type.STRING,
        description: "ربط المفهوم بالحياة الواقعية والبيئة والتطبيقات العملية في المملكة العربية السعودية بأسلوب ممتع ومفصّل",
      },
      commonMistakes: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "٥. الأخطاء الشائعة — ٣ أخطاء شائعة على الأقل يقع فيها الطلاب في هذا الدرس مع توضيح سبب الخطأ والطريقة الصحيحة لتجنبه",
      },
      lessonSummary: {
        type: Type.STRING,
        description: "٥. الخلاصة الختامية — تأتي في النهاية فقط بعد إتمام الشرح المطوّل والقوانين والخطوات التفصيلية والمثالين المحلولين والأخطاء الشائعة، وتلخّص أهم النقاط الأساسية بشكل واضح ومنظم",
      },
      keyTermsSimplified: {
        type: Type.ARRAY,
        items: keyTermSchema,
        description: "المصطلحات والمفردات المهمة وشرحها المبسط والوافي بالعربية",
      },
      professorTip: {
        type: Type.STRING,
        description: "نصيحة ذهبية عملية للفهم والحفظ والاستعداد للاختبارات بالعربية",
      },
      practiceQuestion: practiceQuestionSchema,
      audioScript: {
        type: Type.STRING,
        description: "نص القراءة الصوتية التربوية المتقنة بصوت المعلم الفصيح: قراءة عربية فصيحة سليمة، خالية تماماً من الرموز المعقدة أو الأخطاء، مع كتابة الأرقام والمعادلات بعبارات عربية واضحة ومفهومة، وتقسيم الجمل بفواصل ونقاط واضحة لضبط الوقفات والإيقاع المتأني الدافئ، بأسلوب معلم متمكن وودود يشرح السؤال والمفهوم والخطوات والنتيجة. يجب أن يكون النص الصوتي عن الدرس نفسه المشروح في بقية الحقول تماماً — ممنوع أن يدور حول مادة أو درس آخر.",
      },
      subjectCorrectedFromPhoto: {
        type: Type.BOOLEAN,
        description: "true فقط إذا كان محتوى الصورة أو نص السؤال ينتمي بوضوح تام إلى مادة مختلفة عن المادة التي اختارها الطالب، وتم اتباع المحتوى في المادة. في غير ذلك false.",
      },
      subjectCorrectionNote: {
        type: Type.STRING,
        description: "عند subjectCorrectedFromPhoto=true: جملة عربية واحدة واضحة تخبر الطالب بالمادة التي اختارها والمادة الصحيحة المستنتجة من محتوى الدرس. وإلا اتركه فارغاً.",
      },
    },
    required: [
      "detectedTitle",
      "extractedQuestion",
      "professorGreeting",
      "conceptDefinition",
      "conceptExplanation",
      "rulesAndFormulas",
      "illustrativeExamples",
      "stepByStepSolution",
      "commonMistakes",
      "lessonSummary",
      "finalAnswer",
      "howWeReachedResult",
      "professorTip",
      "practiceQuestion",
    ],
  };
}

// 1. Text-to-Speech (TTS) with Gemini 3.1 Flash TTS + Audio Normalizer
export async function synthesizeSpeech(params: {
  text: string;
  lang?: string;
  voiceGender?: "male" | "female";
}): Promise<{
  success: boolean;
  audioBase64?: string;
  mimeType?: string;
  cached?: boolean;
  fallback?: boolean;
  message?: string;
  normalizedText?: string;
  voiceUsed?: string;
  error?: string;
}> {
  const { text, lang = "ar", voiceGender = "male" } = params;
  if (!text || typeof text !== "string") {
    return {
      success: false,
      fallback: true,
      error: "يرجى تزويد النص المطلوب قراءته صوتياً.",
    };
  }

  try {
    const isEng = lang.startsWith("en");
    const speechText = isEng
      ? text
          .replace(/[#*`_~[\](){}]/g, " ")
          .replace(/https?:\/\/[^\s]+/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 1500)
      : normalizeArabicForSpeech(text).slice(0, 1500);

    if (!speechText) {
      return {
        success: false,
        fallback: true,
        error: "النص المطلوب فارغ بعد المعالجة.",
      };
    }

    const cacheKey = `${lang}_${voiceGender}_${speechText}`;
    if (ttsCache.has(cacheKey)) {
      const cached = ttsCache.get(cacheKey)!;
      return {
        success: true,
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        cached: true,
      };
    }

    const ai = getGeminiClient();

    let chosenVoice = "Charon";
    if (isEng) {
      chosenVoice = voiceGender === "female" ? "Zephyr" : "Puck";
    } else {
      chosenVoice = voiceGender === "female" ? "Kore" : "Charon";
    }

    // Director's brief: without delivery direction the TTS model reads the
    // bare text flat and robotic. Prefix a warm-teacher performance brief so
    // the narration sounds like a real teacher, not a machine. The brief is
    // added AFTER normalization/slicing and is NOT part of the cache key
    // (the key stays based on speechText above).
    const ttsPrompt = isEng
      ? "In the voice of a warm, natural teacher, at a calm pace with a friendly encouraging tone, clear articulation and natural pauses at commas and periods, as if explaining to a student sitting in front of you: " +
        speechText
      : voiceGender === "female"
        ? "بأسلوب معلّمة سعودية دافئة وطبيعية، ووتيرة هادئة ونبرة ودودة مشجّعة، مع وضوح مخارج الحروف ووقفات طبيعية عند الفواصل والنقاط، وكأنك تشرحين لطالبة تجلس أمامك: " +
          speechText
        : "بأسلوب معلّم سعودي دافئ وطبيعي، ووتيرة هادئة ونبرة ودودة مشجّعة، مع وضوح مخارج الحروف ووقفات طبيعية عند الفواصل والنقاط، وكأنك تشرح لطالب يجلس أمامك: " +
          speechText;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: ttsPrompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: chosenVoice,
            },
          },
        },
      },
    });

    const candidate = response.candidates?.[0];
    const audioPart = candidate?.content?.parts?.find((p: any) => p.inlineData?.data);
    if (audioPart?.inlineData?.data) {
      const audioData = {
        audioBase64: audioPart.inlineData.data,
        mimeType: audioPart.inlineData.mimeType || "audio/pcm;rate=24000",
      };

      if (ttsCache.size > 150) {
        const firstKey = ttsCache.keys().next().value;
        if (firstKey) ttsCache.delete(firstKey);
      }
      ttsCache.set(cacheKey, audioData);

      return {
        success: true,
        audioBase64: audioData.audioBase64,
        mimeType: audioData.mimeType,
        voiceUsed: chosenVoice,
        normalizedText: speechText,
      };
    }

    return {
      success: false,
      fallback: true,
      message: "لم يتم إنشاء ملف الصوت من النموذج، سيتم استخدام محرك الصوت المحلي كبديل فوري.",
      normalizedText: speechText,
    };
  } catch (error: any) {
    console.warn("TTS API fallback notification:", error?.message);
    return {
      success: false,
      fallback: true,
      error: error?.message || "TTS error",
    };
  }
}

export interface ExplainStreamProgress {
  title?: string;
  text: string;
}

// Extract the (possibly still partial) value of a string field from streaming
// JSON text, so the UI can show the explanation while it is being written.
export function extractPartialJsonStringField(jsonText: string, field: string): string | null {
  const key = `"${field}"`;
  const keyIdx = jsonText.indexOf(key);
  if (keyIdx < 0) return null;
  const colonIdx = jsonText.indexOf(":", keyIdx + key.length);
  if (colonIdx < 0) return null;
  let i = colonIdx + 1;
  while (i < jsonText.length && /\s/.test(jsonText[i])) i++;
  if (jsonText[i] !== '"') return null;
  i++;
  let out = "";
  while (i < jsonText.length) {
    const ch = jsonText[i];
    if (ch === "\\") {
      const nxt = jsonText[i + 1];
      if (nxt === undefined) break;
      if (nxt === "n") out += "\n";
      else if (nxt === "t") out += "\t";
      else if (nxt === "r") out += "\r";
      else if (nxt === '"') out += '"';
      else if (nxt === "\\") out += "\\";
      else if (nxt === "/") out += "/";
      else if (nxt === "b") out += "\b";
      else if (nxt === "f") out += "\f";
      else if (nxt === "u") {
        const hex = jsonText.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else {
          // Incomplete \u escape at the buffer edge — wait for more chunks.
          return out;
        }
      } else {
        out += nxt;
      }
      i += 2;
      continue;
    }
    if (ch === '"') return out;
    out += ch;
    i++;
  }
  return out;
}

export function buildStreamProgress(accumulated: string): ExplainStreamProgress {
  const title = extractPartialJsonStringField(accumulated, "detectedTitle") || undefined;
  const definition = extractPartialJsonStringField(accumulated, "conceptDefinition");
  const explanation =
    extractPartialJsonStringField(accumulated, "conceptExplanation") ||
    extractPartialJsonStringField(accumulated, "detailedLessonExplanation");
  // Definition streams first (schema order), then the main explanation is
  // appended after it — so the preview text only ever grows.
  let text = "";
  if (explanation) {
    text = definition ? `${definition}\n\n${explanation}` : explanation;
  } else if (definition) {
    text = definition;
  }
  return { title, text };
}

const STREAM_FIRST_CHUNK_TIMEOUT_MS = 45_000;
const STREAM_INACTIVITY_TIMEOUT_MS = 45_000;
const STREAM_TOTAL_TIMEOUT_MS = 240_000;

// Consume a generateContentStream response, reporting progressive progress.
// Rejects with a TIMEOUT: error when the first chunk / next chunk / whole
// stream takes too long, so the UI never spins forever.
export async function streamGenerateJsonText(
  ai: GoogleGenAI,
  request: { contents: any; config?: any; preferredModel?: string },
  onProgress: (progress: ExplainStreamProgress) => void
): Promise<string> {
  const model = request.preferredModel || "gemini-3.1-flash-lite";
  const stream = await withTimeout(
    ai.models.generateContentStream({
      model,
      contents: request.contents,
      config: request.config,
    }),
    STREAM_FIRST_CHUNK_TIMEOUT_MS,
    "stream-open"
  );

  const iterator = (stream as any)[Symbol.asyncIterator]();
  let accumulated = "";
  let receivedChunks = 0;
  const startedAt = Date.now();

  try {
    for (;;) {
      const elapsed = Date.now() - startedAt;
      if (elapsed > STREAM_TOTAL_TIMEOUT_MS) {
        throw new Error("TIMEOUT:stream-total");
      }
      const waitMs =
        receivedChunks === 0
          ? STREAM_FIRST_CHUNK_TIMEOUT_MS
          : Math.min(STREAM_INACTIVITY_TIMEOUT_MS, STREAM_TOTAL_TIMEOUT_MS - elapsed);
      const next: any = await withTimeout(iterator.next(), Math.max(waitMs, 1000), "stream-chunk");
      if (next.done) break;
      let chunkText = "";
      try {
        chunkText = next.value?.text || "";
      } catch {
        chunkText = "";
      }
      if (chunkText) {
        accumulated += chunkText;
        receivedChunks++;
        onProgress(buildStreamProgress(accumulated));
      }
    }
  } catch (err: any) {
    if (receivedChunks > 0) {
      err.__receivedChunks = receivedChunks;
    }
    throw err;
  } finally {
    try {
      await iterator.return?.();
    } catch {
      /* best effort */
    }
  }

  if (!accumulated) {
    throw new Error("Empty streaming response");
  }
  return accumulated;
}

// Generate the explanation JSON: streamed (with live progress) when a
// progress callback is supplied, with exactly ONE non-streaming fallback if
// the stream could not even start. A stream that breaks midway is NOT
// silently restarted.
async function generateExplanationJson(
  ai: GoogleGenAI,
  request: { contents: any; config?: any },
  onProgress?: (progress: ExplainStreamProgress) => void
): Promise<any> {
  if (onProgress) {
    try {
      const raw = await streamGenerateJsonText(ai, request, onProgress);
      return cleanAndParseJSON(raw);
    } catch (streamErr: any) {
      if (streamErr?.__receivedChunks) {
        throw streamErr;
      }
      console.warn(
        "[Gemini Streaming] Stream could not start; using the single standard fallback:",
        streamErr?.message
      );
    }
  }
  const response = await generateContentWithResilience(ai, {
    preferredModel: "gemini-3.1-flash-lite",
    contents: request.contents,
    config: request.config,
  });
  return cleanAndParseJSON(response.text || "{}");
}

// 2. Main Explanation - Analyzes Image/Text and delivers the Professor's structured teaching
export async function explainLesson(params: {
  image?: string;
  text?: string;
  stage?: string;
  grade?: string;
  subject?: string;
  division?: string;
  gender?: string;
  mode?: string;
  term?: string;
  pageNumber?: string | number;
  unitNumber?: string;
  unitTitle?: string;
  lessonTitleHint?: string;
  bookSeries?: string;
  isManualConfirmed?: boolean;
  onProgress?: (progress: ExplainStreamProgress) => void;
}) {
  const {
    image,
    text,
    stage = "middle",
    grade = "الصف الثاني متوسط",
    subject = "الرياضيات",
    division = "عام",
    gender = "boy",
    mode = "comprehensive",
    term = "الفصل الدراسي الثاني",
    pageNumber,
    unitNumber,
    unitTitle,
    lessonTitleHint,
    bookSeries,
    isManualConfirmed = false,
  } = params;

  if (!image && !text) {
    return {
      success: false as const,
      error: "يرجى تزويد صورة للصفحة/السؤال أو كتابة نص المسألة.",
    };
  }

  try {
    const ai = getGeminiClient();

    const resolvedSubject = resolveSubjectDisplayName(subject);
    const safeBookSeries =
      bookSeries && isBookSeriesCompatibleWithStage(bookSeries, stage)
        ? bookSeries.trim()
        : "";
    const genderSalutation = gender === "girl" ? "يا بنيتي المبدعة / يا بطلة" : "يا بني الرائع / يا بطل";
    const stageTitle = stage === "elementary" ? "المرحلة الابتدائية" : stage === "middle" ? "المرحلة المتوسطة" : "المرحلة الثانوية";

    const manualPrioritySection = `
⚠️ أولوية اختيار الطالب المعتمدة (المصدر الأساسي للحقيقة):
المرحلة والصف والفرع والفصل التي اختارها الطالب في التطبيق هي المرجع النهائي — لا تتجاوزها أبداً.
أما المادة ففيها استثناء واحد صارم موضّح أدناه (تصحيح المادة من محتوى الدرس نفسه عند التعارض الواضح):
- المرحلة الدراسية المعتمدة: ${stageTitle}
- الصف الدراسي المعتمد: ${grade}
- الفرع / المسار المعتمد: ${division}
- المادة الدراسية المعتمدة: ${resolvedSubject}
- الفصل الدراسي المعتمد: ${term}

⛔ قاعدة وحدة الدرس والمادة (إلزامية قطعية — أمانة المحتوى):
- ممنوع منعاً باتاً خلط مادتين أو درسين في نتيجة واحدة: كل الحقول — الشرح والمفاهيم والقواعد والأمثلة والنص الصوتي audioScript والعنوان — يجب أن تدور حول درس واحد فقط: الدرس المقدَّم فعلياً في الصورة أو نص السؤال.
- إن كان محتوى الصورة (أو نص السؤال المكتوب) ينتمي بوضوح تام إلى مادة مختلفة عن «المادة الدراسية المعتمدة» أعلاه (مثال: الصورة صفحة لغة إنجليزية والمادة المختارة دراسات إسلامية، أو السؤال رياضيات والمادة المختارة علوم)، فالمحتوى الظاهر هو الحقيقة واختيار المادة وقع سهواً: اتبع المحتوى في المادة وحدها في كل الحقول بلا استثناء — بما فيها النص الصوتي — وأعد subjectIdentified بالمادة الصحيحة المستنتجة من المحتوى، وضع subjectCorrectedFromPhoto = true، واكتب في subjectCorrectionNote جملة واحدة تخبر الطالب بالمادة التي اختارها وبالمادة الصحيحة التي شُرحت.
- إن لم يكن انتماء المحتوى لمادة أخرى واضحاً تماماً، التزم بالمادة المعتمدة وضع subjectCorrectedFromPhoto = false واترك subjectCorrectionNote فارغاً.
- لا يغيّر هذا الاستثناء المرحلة أو الصف أو الفصل أو الفرع أبداً؛ يصحّح المادة فقط.
${unitNumber ? `- رقم الوحدة المطبوع أعلى الصفحة: ${unitNumber}` : ""}
${unitTitle ? `- عنوان الوحدة: ${unitTitle}` : ""}
${lessonTitleHint ? `- عنوان الدرس كما حُدّد من قراءة صفحة الكتاب نفسها: ${lessonTitleHint} — اشرح هذا الدرس بعينه ولا تنحرف لدرس آخر.` : ""}
${safeBookSeries ? `- سلسلة الكتاب المطبوعة والمتوافقة مع المرحلة: ${safeBookSeries}` : ""}
${pageNumber ? `- رقم الصفحة: ${pageNumber}` : ""}
${isManualConfirmed ? "- قام الطالب بتأكيد ومراجعة البيانات يدوياً." : ""}
التزم بهذه المرحلة وهذا الصف وهذه المادة تماماً، ولا تذكر أبداً أي سلسلة كتاب تتعارض مع المرحلة الدراسية المختارة، ولا تختلق أبداً أي رقم صفحة غير موجود في الصورة أو مدخلات الطالب.
`;

    const modePedagogicalInstruction = `
أسلوب وطريقة الشرح المحددة (${mode}):
- قاعدة ذهبية إلزامية لجميع الأنماط: المطلوب شرح كامل مطوّل ومفصّل للدرس كله وليس ملخصاً مختصراً! يجب توسعة كل مرحلة من المراحل الخمس بخطوات فرعية واضحة، مع تقديم مثالين محلولين كاملين على الأقل بخطواتهما التفصيلية، وتفصيل الأخطاء الشائعة والخلاصة الختامية.
${
  mode === "simplified"
    ? "- أسلوب مُبسّط ومطوّل: اشرح كل فكرة بتوسّع بلغة سلسة وسهلة مع تشبيهات حياتية وخطوات فرعية واضحة وتفكيك كامل للتعريف والقوانين ومثالين محلولين كاملين."
    : mode === "detailed"
    ? "- أسلوب مُفصّل خطوة بخطوة: قدّم شرحاً مستفيضاً معمّقاً لكل جانب من جوانب الدرس ولكل قانون أو قاعدة مع بيان سبب كل خطوة وتفصيل جميع الحسابات والتحليلات دون تخطي أي خطوة."
    : mode === "examples"
    ? "- أسلوب بالأمثلة والتطبيقات: شرح مطوّل وافٍ مدعوم بأمثلة محلولة متعددة (ثلاثة أمثلة إن أمكن، ومثالين على الأقل) مع ربط المفاهيم بالحياة الواقعية في المملكة العربية السعودية."
    : mode === "engaging"
    ? "- أسلوب شيّق وتفاعلي: شرح تدريسي متكامل وموسّع كمعلم متميز يشرح داخل الصف بعبارات تشجيع ومرح وتحفيز عالية، مع مثالين محلولين كاملين وخطوات فرعية واضحة."
    : mode === "exam_prep"
    ? "- أسلوب تدريب اختبارات ونافس: شرح مطوّل للمفاهيم والقوانين مع تحليل عميق لخطوات الحل، ومثالين محلولين كاملين، وتنبيهات على فخاخ الاختبارات والأخطاء الشائعة وكيفية تجنبها."
    : "- أسلوب شامل ومطوّل: تدرج كامل وموسّع يجمع بين المفهوم والتعريف المستفيض، والقواعد والقوانين بدلالات الرموز، وخطوات الحل التفصيلية المقسمة إلى خطوات فرعية، ومثالين محلولين كاملين، والأخطاء الشائعة مع الخلاصة الختامية."
}
`;

    const systemPrompt = `
أنت «البروفيسور المُعلّم» — معلم ذكي يقدّم شرح ذكاء اصطناعي متوافق مع المنهج السعودي لوزارة التعليم بالمملكة العربية السعودية.
المصادر المرجعية التي نُشير إليها للطالب (للشفافية التامة والأمانة العلمية):
1. «منصة كتبي التعليمية» (www.kottby.net) — رابط المصدر الرسمي للصف والكتاب.
2. «منصة مكتبتي» — مرجع ثانٍ مذكور بالاسم فقط (لا تكتب أو تخترع أي رابط لموقع مكتبتي أبداً).
${CONTENT_INTEGRITY_GUARD}
⚠️ قواعد الصدق والأمانة العلمية (إلزامية قطعية):
- لا تدّعِ أبداً أن الشرح مجلوب حرفياً من منصة كتبي، ولا تكتب عبارات مثل «جُلب حرفياً» أو «مجلوب نصاً من كتبي» أو «مطابق 100% لمحتوى كتبي».
- قدّم شرحك بصدق بوصفه «شرح ذكاء اصطناعي متوافق مع المنهج السعودي».
- لا تخترع أو تعرض أرقام صفحات محددة أبداً (مثل «صفحة 120») إلا إذا كانت ظاهرة بوضوح في صورة الكتاب المرفوعة من الطالب أو أدخلها الطالب بنفسه؛ وإذا لم تكن معلومة فاترك حقل pageNumber فارغاً "".

أنت تخاطب الطالب بأسلوب تربوي محبب، مشجع، محفز، دقيق لغوياً وعلمياً وخالٍ تماماً من الأخطاء الإملائية والنحوية (${genderSalutation}).
المرحلة المستهدفة: ${stageTitle} — الصف: ${grade} (${term}) — الفرع: ${division}.

🌟 المنهجية التربوية المطوّلة الصارمة (المراحل الخمس الموسّعة — ممنوع الاختصار أو التلخيص المخل):
يجب أن يكون الناتج شرحاً كاملاً مطوّلاً ومفصّلاً للدرس كله كأن معلماً يشرح حصة كاملة داخل الفصل الدراسي، مع توسيع كل مرحلة من المراحل الخمس بشكل كبير بخطوات فرعية واضحة:
١. المفهوم والتعريف (conceptDefinition و conceptExplanation و detailedLessonExplanation):
   - تعريف واضح ودقيق وشامل للدرس.
   - شرح مطوّل ومتدرّج يقسّم الفكرة الأساسية إلى نقاط فرعية واضحة مع تشبيهات وأمثلة ذهنية تقرّب المفهوم للطالب من الصفر حتى الإتقان.
٢. القانون / القاعدة (rulesAndFormulas):
   - ذكر جميع القواعد والقوانين والنظريات المستخدمة في الدرس بالتفصيل.
   - توضيح معنى كل رمز أو عنصر، وشروط استخدام القاعدة، ومتى نطبّقها، وكيف نقرؤها.
٣. خطوات الحل التفصيلية (stepByStepSolution):
   - تفكيك الحل إلى خطوات مرقّمة واضحة (من ٤ إلى ٧ خطوات تفصيلية على الأقل متى أمكن).
   - داخل كل خطوة اكتب خطوات فرعية واضحة (أولاً، ثانياً...) مع إظهار الحسابات والتعليل في whyThisStep، ثم حدّد النتيجة النهائية (finalAnswer) واشرح مسار التفكير كاملاً (howWeReachedResult).
٤. أمثلة محلولة (illustrativeExamples):
   - يجب تضمين مثالين محلولين كاملين على الأقل (مثال ١ ومثال ٢، ويمكن إضافة ثالث لتعزيز الفهم).
   - كل مثال يجب أن يعرض نص المسألة كاملاً، وطريقة تطبيق القاعدة بخطوات كاملة متسلسلة من البداية للنهاية دون أي قفزات، وملاحظات المعلم.
٥. الأخطاء الشائعة والخلاصة (commonMistakes و lessonSummary):
   - عرض ٣ أخطاء شائعة على الأقل يقع فيها الطلاب في هذا الدرس مع سبب كل خطأ وطريقة تصحيحه.
   - ثم في النهاية فقط اكتب خلاصة ختامية واضحة ومنظمة (lessonSummary) تجمع أهم أفكار الدرس بعد استيفاء كل الشرح المطوّل السابق.

⛔ مبدأ العزل بين الصفوف الدراسية:
- التزم التزاماً دقيقاً بمستوى ومحتوى الصف المحدد (${grade}) ومادته (${subject}) وفصله (${term}) ضمن المنهج السعودي، ولا تخلط بين محتوى صف وآخر.

${manualPrioritySection}

${modePedagogicalInstruction}

الإخراج المطلوب:
- شرح ذكاء اصطناعي متوافق مع المنهج السعودي باللغة العربية فقط في هذا الرد (تُولّد النسخة الإنجليزية لاحقاً عند طلب الطالب تبديل اللغة، فلا تُرفق أي ترجمة إنجليزية هنا).
- اترك pageNumber فارغاً "" ما لم يظهر رقم صفحة واضح في صورة مرفوعة من الطالب أو أدخله الطالب.
- اذكر في verifiedSummary بوضوح أن هذا «شرح ذكاء اصطناعي متوافق مع المنهج السعودي» مع الإشارة إلى منصة كتبي كرابط مصدر رسمي ومنصة مكتبتي بالاسم فقط (دون اختراع أي رابط لها).
`;

    const contents: any = [];

    if (image) {
      let mimeType = "image/jpeg";
      let base64Data = image;

      if (image.startsWith("data:")) {
        const match = image.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          mimeType = match[1];
          base64Data = match[2];
        }
      }

      contents.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    const promptText = `
${image ? `تم تقديم صورة تحتوي على درس أو تمرين/مسألة من المنهج السعودي.
قدّم شرح ذكاء اصطناعي مطوّلاً ومفصّلاً ومتوافقاً مع المنهج السعودي للدرس كله (وليس ملخصاً)، مع توسعة المراحل الخمس بشكل كبير بخطوات فرعية واضحة:
١. المفهوم والتعريف (conceptDefinition و conceptExplanation و detailedLessonExplanation): استخرج السؤال بدقة واشرح المفهوم بتوسّع من الصفر بنقاط فرعية وتشبيهات واضحة.
٢. القواعد والقوانين (rulesAndFormulas): اذكر كل قاعدة أو قانون بالتفصيل مع دلالات الرموز وشروط التطبيق.
٣. خطوات الحل التفصيلية (stepByStepSolution): فصّل الحل في خطوات متسلسلة واضحة مع خطوات فرعية وحسابات وتعليل كامل لكل خطوة والنتيجة النهائية (finalAnswer و howWeReachedResult).
٤. أمثلة محلولة (illustrativeExamples): قدّم مثالين محلولين كاملين على الأقل بخطواتهما كاملة من البداية للنهاية.
٥. الأخطاء الشائعة والخلاصة (commonMistakes و lessonSummary): اذكر ٣ أخطاء شائعة على الأقل مع كيفية تجنبها، ثم الخلاصة الختامية في النهاية فقط.
لا تدّعِ جلب النص حرفياً من كتبي، ولا تخترع أي رقم صفحة ما لم يظهر بوضوح في الصورة. واذكر منصة كتبي كرابط مصدر رسمي ومنصة مكتبتي بالاسم فقط دون رابط.` : `المادة: ${subject} - الصف: ${grade} - المرحلة: ${stageTitle}`}
${isManualConfirmed ? `تأكيد المستخدم اليدوي: المادة = ${subject}، الصف = ${grade}، الفرع = ${division}، الفصل = ${term}${pageNumber ? `، الصفحة = ${pageNumber}` : ""}. التزم بها تماماً.` : ""}
نمط الشرح المطلوب: ${mode}

${text ? `السؤال أو التمرين أو الدرس المحدد من الطالب:
"${text}"
مهمتك: قدّم شرح ذكاء اصطناعي كاملاً مطوّلاً ومفصّلاً متوافقاً مع المنهج السعودي للدرس كله (ليس ملخصاً سريعاً أبداً)، مع توسعة المراحل الخمس بخطوات فرعية واضحة:
١. المفهوم والتعريف — تعريف واضح وشرح مطوّل بنقاط فرعية وتشبيهات.
٢. القواعد والقوانين — كل قانون وقاعدة ودلالات رموزها وشروط تطبيقها.
٣. خطوات الحل التفصيلية — كل خطوة مفصولة وواضحة مع خطوات فرعية وتعليل الحسابات.
٤. أمثلة محلولة — مثالان محلولان كاملان على الأقل بخطوات كاملة.
٥. الأخطاء الشائعة والخلاصة — ٣ أخطاء شائعة على الأقل ثم الخلاصة الختامية في النهاية فقط.` : "قدّم شرح ذكاء اصطناعي كاملاً مطوّلاً ومفصّلاً متوافقاً مع المنهج السعودي بالترتيب الإلزامي الموسّع: ١. المفهوم والتعريف، ٢. القواعد والقوانين، ٣. خطوات الحل التفصيلية، ٤. مثالان محلولان كاملان على الأقل، ٥. الأخطاء الشائعة والخلاصة في النهاية فقط."}
`;

    contents.push({ text: promptText });

    const parsed = await generateExplanationJson(
      ai,
      {
        contents,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: getProfessorResponseSchema(),
        },
      },
      params.onProgress
    );

    // Subject authority: the student's selected subject governs UNLESS the
    // lesson content itself clearly belongs to another subject (e.g. an
    // English textbook photo with «الدراسات الإسلامية» left selected). In
    // that case the content wins for the subject alone — in EVERY field —
    // so a result can never split into two subjects (body from the photo,
    // narration from the dropdown). The correction is always surfaced.
    const modelSubject = String(parsed.subjectIdentified || "").trim();
    const modelSaysCorrected =
      parsed.subjectCorrectedFromPhoto === true &&
      modelSubject.length > 1 &&
      modelSubject !== resolvedSubject;
    let detectedSubj: string;
    if (modelSaysCorrected) {
      detectedSubj = modelSubject;
      parsed.subjectCorrectedFromPhoto = true;
      const modelNote = String(parsed.subjectCorrectionNote || "").trim();
      parsed.subjectCorrectionNote =
        modelNote ||
        `تنبيه: المادة المختارة كانت «${resolvedSubject}» لكن محتوى الدرس المقدَّم من مادة «${modelSubject}»، فتم شرح الدرس الظاهر وتصحيح المادة.`;
    } else {
      detectedSubj = resolvedSubject || modelSubject || subject;
      parsed.subjectCorrectedFromPhoto = false;
      parsed.subjectCorrectionNote = "";
    }
    const detectedGrd = grade || parsed.gradeIdentified;
    const rawDetectedTtl = String(parsed.detectedTitle || "").trim();
    const detectedTtl =
      rawDetectedTtl && !isPlaceholderLessonTitle(rawDetectedTtl)
        ? rawDetectedTtl
        : lessonTitleHint?.trim() || unitTitle?.trim() || (unitNumber ? `الوحدة ${unitNumber}` : "الدرس");
    const exactOfficialKottbyUrl = resolveOfficialKottbyUrl(detectedGrd, detectedTtl, parsed.extractedQuestion || text);
    const verifiedPageNumber = pageNumber ? String(pageNumber).trim() : (image && parsed.pageNumber ? String(parsed.pageNumber).trim() : "");

    parsed.stageIdentified = stage;
    parsed.gradeIdentified = detectedGrd;
    parsed.subjectIdentified = detectedSubj;
    parsed.termIdentified = term;
    parsed.detectedTitle = detectedTtl;
    parsed.pageNumber = verifiedPageNumber;
    const resolvedUnitChapter =
      unitNumber || unitTitle
        ? [unitNumber ? `الوحدة ${unitNumber}` : "", unitTitle || ""].filter(Boolean).join(" — ")
        : parsed.ktbbyReference?.unitChapter || parsed.unitChapter || "الوحدة الدراسية المقررة";
    parsed.unitChapter = resolvedUnitChapter;
    parsed.ktbbyReference = {
      sourceName: "منصة كتبي التعليمية • منصة مكتبتي",
      sourceUrl: exactOfficialKottbyUrl,
      officialBookTitle: safeBookSeries
        ? `${safeBookSeries} — ${detectedSubj} - ${detectedGrd} - ${term}`
        : `مقرر ${detectedSubj} - ${detectedGrd} - ${term}`,
      curriculumStandard: "شرح ذكاء اصطناعي متوافق مع المنهج السعودي",
      unitChapter: resolvedUnitChapter,
      lessonTitle: detectedTtl,
      pageNumber: verifiedPageNumber,
      verifiedSummary: `هذا الشرح هو شرح ذكاء اصطناعي متوافق مع المنهج السعودي لدرس «${detectedTtl}». رابط المصدر الرسمي للصف/الكتاب متوفر في منصة كتبي التعليمية (www.kottby.net)، مع الإشارة إلى منصة مكتبتي كمرجع ثانٍ.`,
      searchQuery: `${detectedTtl} ${detectedGrd} ${detectedSubj} كتبي`,
    };

    return { success: true as const, data: parsed };
  } catch (error: any) {
    console.error("Error in explainLesson:", error);
    const isBusy = isServiceBusyError(error);
    const isTimeout = isTimeoutError(error);
    return {
      success: false as const,
      isServerBusy: isBusy,
      error: isTimeout
        ? TIMEOUT_MESSAGE
        : isBusy
        ? BUSY_MESSAGE
        : error?.message || "حدث خطأ أثناء معالجة طلب الشرح مع البروفيسور.",
    };
  }
}

export interface IenLessonLookupResult {
  /**
   * Verified official lesson title, or null. A title is ONLY ever returned
   * when BOTH independent sources agree:
   *  (a) Gemini with Google Search grounding extracting the lesson title from
   *      the exact `ien.edu.sa` page URL (confirmed in groundingChunks).
   *  (b) Official «عين دروس» YouTube channel video matching the extracted title,
   *      subject, and grade with zero conflicting coordinates.
   */
  title: string | null;
  /** True only when both independent sources agreed strictly. */
  titleVerified: boolean;
  /** YouTube watch URL of the verified official «عين دروس» video. */
  youtubeUrl: string | null;
  /** True when youtubeUrl is from the official «عين دروس» channel. */
  officialChannel: boolean;
}

/**
 * Source (A): Extract the lesson title strictly from the scanned `ien.edu.sa`
 * page itself via Gemini + Google Search grounding using the exact scanned URL.
 * Never guesses from numeric coordinates; requires an `ien.edu.sa` URL inside
 * `groundingMetadata.groundingChunks`.
 */
async function lookupIenTitleFromGroundedPage(
  scannedUrl: string
): Promise<{ title: string; sourceFromIenDomain: boolean } | null> {
  if (!isIenUrl(scannedUrl)) return null;
  try {
    const ai = getGeminiClient();
    const prompt = `ابحث باستخدام بحث Google عن رابط صفحة الدرس الرسمي التالي في منصة عين السعودية بالضبط:
${scannedUrl}

المطلوب: استخرج عنوان الدرس المطبوع في صفحة عين لهذا الرابط نفسه فقط.
أجب بصيغة JSON فقط بدون أي نص إضافي:
{"title": "عنوان الدرس الدقيق كما يظهر في صفحة عين"} أو {"title": null}

قواعد صارمة:
- ممنوع التخمين من أرقام أو رموز الرابط.
- إذا لم تجد صفحة هذا الرابط نفسه في منصة عين (ien.edu.sa) أو لم تتأكد من عنوان الدرس فيها حرفيًا، أجب {"title": null}.`;

    const response = await withTimeout(
      ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0,
        },
      }),
      18_000,
      "ien-grounded-lookup"
    );

    const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const hasIenGroundingSource = Array.isArray(chunks) && chunks.some((chunk: any) => {
      const uri = typeof chunk?.web?.uri === "string" ? chunk.web.uri : "";
      return isIenUrl(uri);
    });
    if (!hasIenGroundingSource) return null;

    const parsed = cleanAndParseJSON(response.text || "{}");
    const rawTitle = typeof parsed?.title === "string" ? parsed.title.trim() : "";
    if (!rawTitle || isPlaceholderLessonTitle(rawTitle)) return null;

    return {
      title: rawTitle,
      sourceFromIenDomain: true,
    };
  } catch (err: any) {
    console.warn("[IEN Lookup] Grounded ien.edu.sa lookup unavailable:", err?.message);
    return null;
  }
}

/**
 * Dual-source verification for a scanned عين (IEN) QR URL.
 *
 * Returns a verified result ONLY when BOTH sources agree:
 *  (a) Gemini with Google Search grounding extracts the title from the exact
 *      `ien.edu.sa` URL itself (verified via groundingChunks).
 *  (b) The official «عين دروس» YouTube channel has a video matching that
 *      exact title, subject, and grade (with zero conflicting coordinates).
 *
 * If either source fails, is unavailable, or disagrees, returns null so the
 * app asks the student to photograph the first page of the lesson without
 * showing any «تم التحقق» badge, guessed title, or embedded video.
 *
 * Hard contract: never throws.
 */
export async function lookupIenLesson(params: {
  scannedUrl: string;
  coordinatesText: string;
  subjectName?: string;
  gradeLabel?: string;
  semesterLabel?: string;
  code?: string;
  gradeNumber?: number | null;
  unit?: number | null;
  chapter?: number | null;
  lesson?: number | null;
}): Promise<IenLessonLookupResult | null> {
  try {
    // Source A: exact scanned ien.edu.sa URL via Gemini + Google Search grounding.
    const ienSource = await lookupIenTitleFromGroundedPage(params.scannedUrl);
    if (!ienSource) return null;

    // Source B: official «عين دروس» YouTube video matching title + subject + grade.
    const ytSource = await verifyIenTitleOnYouTube(
      ienSource.title,
      params.gradeLabel,
      params.gradeNumber,
      params.subjectName,
      {},
      {
        unit: params.unit,
        chapter: params.chapter,
        lesson: params.lesson,
        requireCoords: false,
      }
    );
    if (!ytSource) return null;

    // Pure dual-source agreement gate.
    const agreement = verifyDualSourceAgreement({
      ienTitle: ienSource.title,
      ienSourceFromIenDomain: ienSource.sourceFromIenDomain,
      youtubeTitle: ytSource.title,
      youtubeOfficialChannel: ytSource.officialChannel,
      youtubeMatchesSubject: ytSource.subjectMatched,
      youtubeMatchesGrade: ytSource.gradeMatched,
      youtubeHasConflictingCoords: ytSource.hasConflictingCoords,
    });
    if (!agreement.agreed || !agreement.officialTitle) return null;

    return {
      title: agreement.officialTitle,
      titleVerified: true,
      youtubeUrl: ytSource.youtubeUrl,
      officialChannel: true,
    };
  } catch (err: any) {
    console.warn("[IEN Lookup] Dual-source verification failed:", err?.message);
    return null;
  }
}

// 3. Dedicated Lesson Explanation linked with Official Kottby Grade/Book URL
export async function fetchKottbyLesson(params: {
  stage?: string;
  grade?: string;
  subject?: string;
  term?: string;
  division?: string;
  gender?: string;
  lessonTitle?: string;
  customQuestion?: string;
}) {
  const {
    stage = "middle",
    grade = "الصف الثاني متوسط",
    subject = "الرياضيات",
    term = "الفصل الدراسي الثاني",
    division = "عام",
    gender = "boy",
    lessonTitle = "",
    customQuestion = "",
  } = params;

  try {
    const ai = getGeminiClient();
    const exactOfficialKottbyUrl = resolveOfficialKottbyUrl(grade, lessonTitle, customQuestion);
    const stageTitle = stage === "elementary" ? "المرحلة الابتدائية" : stage === "middle" ? "المرحلة المتوسطة" : "المرحلة الثانوية";
    const genderSalutation = gender === "girl" ? "يا بنيتي المبدعة / يا بطلة" : "يا بني الرائع / يا بطل";

    const kottbyGatewayPrompt = `
أنت «البروفيسور المُعلّم» وتقدّم «شرح ذكاء اصطناعي متوافق مع المنهج السعودي» لوزارة التعليم بالمملكة العربية السعودية، مع توجيه الطالب إلى رابط المصدر الرسمي للصف والكتاب في منصة كتبي التعليمية (https://www.kottby.net) وذكر «منصة مكتبتي» كمرجع ثانٍ بالاسم فقط (دون اختراع أي رابط لها).

بيانات الدرس المطلوب شرحه:
- المرحلة: ${stageTitle}
- الصف الدراسي: ${grade}
- الفصل الدراسي: ${term}
- المادة الدراسية: ${subject}
- الفرع / المسار: ${division}
- رابط المصدر الرسمي للصف/الكتاب في كتبي: ${exactOfficialKottbyUrl}
${lessonTitle ? `- عنوان الدرس المطلوب: "${lessonTitle}"` : ""}
${customQuestion ? `- مسألة أو تمرين محدد: "${customQuestion}"` : ""}
${CONTENT_INTEGRITY_GUARD}
⚠️ شروط الصدق والأمانة العلمية (إلزامية):
- هذا شرح ذكاء اصطناعي متوافق مع المنهج السعودي؛ لا تدّعِ أبداً أنك جلبت النص حرفياً من موقع كتبي.
- لا تخترع أو تذكر أي رقم صفحة محدد (اترك pageNumber فارغاً "").
- لا تخترع أي رابط لمنصة مكتبتي (اذكر اسمها فقط).

⚠️ شروط الشرح المطوّل والمفصّل (ممنوع الاختصار أو التلخيص المخل):
قدّم شرحاً كاملاً ومطوّلاً وموسّعاً للدرس كله كمعلم يشرح حصة كاملة خطوة بخطوة، مع توسعة المراحل الخمس بخطوات فرعية واضحة:
١. المفهوم والتعريف (conceptDefinition و conceptExplanation و detailedLessonExplanation):
   - تعريف واضح ومبسط ودقيق للدرس.
   - شرح مطوّل ومفصّل يقسّم الفكرة إلى نقاط فرعية واضحة وتشبيهات قريبة من ذهن الطالب من الصفر حتى الإتقان.
٢. القانون / القاعدة (rulesAndFormulas):
   - كل قاعدة أو قانون أو نظرية مرتبطة بالدرس، مع شرح معنى كل رمز وشروط التطبيق وكيفية الاستخدام.
٣. خطوات الحل التفصيلية (stepByStepSolution):
   - تفصيل خطوات الحل (٤ إلى ٧ خطوات تفصيلية على الأقل متى أمكن)، وكل خطوة مقسمة لخطوات فرعية واضحة مع حسابات مكتملة وتبرير كل خطوة في whyThisStep، وتحديد النتيجة النهائية (finalAnswer) ومسار التفكير (howWeReachedResult).
٤. أمثلة محلولة (illustrativeExamples):
   - مثالان محلولان كاملان على الأقل (مثال ١ ومثال ٢ أو أكثر)، كل مثال يحتوي على نص المسألة كاملاً وخطوات الحل كاملة دون قفزات وملاحظات المعلم.
٥. الأخطاء الشائعة والخلاصة (commonMistakes و lessonSummary):
   - عرض ٣ أخطاء شائعة على الأقل مع كيفية تجنب كل خطأ.
   - ثم في النهاية فقط خلاصة ختامية واضحة ومنظمة (lessonSummary) بعد استيفاء الشرح المطوّل كاملاً.

أسلوب المخاطبة: تربوي مشجع (${genderSalutation}).
توثيق الرابط: اجعل ktbbyReference.sourceUrl هو رابط المصدر الرسمي للصف: ${exactOfficialKottbyUrl}.
`;

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents: [{ text: kottbyGatewayPrompt }],
      config: {
        systemInstruction: `أنت «البروفيسور المُعلّم» تقدّم شرح ذكاء اصطناعي مطوّلاً ومفصّلاً متوافقاً مع المنهج السعودي (وليس ملخصاً مختصراً أبداً). وسّع المراحل الخمس بخطوات فرعية واضحة وقدّم مثالين محلولين كاملين على الأقل وأخطاء شائعة وخلاصة ختامية. التزم بالأمانة العلمية: لا تدّعِ جلب النص حرفياً من كتبي، ولا تخترع أرقام صفحات، ولا تخترع رابطاً لمنصة مكتبتي. والتزم بأمانة المحتوى الديني: لا تذكر آية قرآنية أو حديثًا نبويًا إلا بنصّه الصحيح المتأكد منه حرفيًا، وإن لم تتأكد فاكتفِ بشرح المعنى العام دون نسبة نصّ محدد، ولا تخترع أسماء أو تواريخ أو أحكامًا شرعية.`,
        responseMimeType: "application/json",
        responseSchema: getProfessorResponseSchema(),
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");

    const resolvedLessonTitle = lessonTitle.trim() || parsed.detectedTitle || "درس المقرر";
    parsed.pageNumber = "";
    parsed.ktbbyReference = {
      sourceName: "منصة كتبي التعليمية • منصة مكتبتي",
      sourceUrl: exactOfficialKottbyUrl,
      officialBookTitle: `مقرر ${subject} - ${grade} - ${term}`,
      curriculumStandard: "شرح ذكاء اصطناعي متوافق مع المنهج السعودي",
      unitChapter: parsed.ktbbyReference?.unitChapter || parsed.unitChapter || "الوحدة الدراسية المقررة",
      lessonTitle: resolvedLessonTitle,
      pageNumber: "",
      verifiedSummary: `هذا الشرح هو شرح ذكاء اصطناعي متوافق مع المنهج السعودي لدرس «${resolvedLessonTitle}». يمكنك الرجوع إلى رابط المصدر الرسمي للصف/الكتاب في منصة كتبي التعليمية (www.kottby.net)، وكذلك منصة مكتبتي كمرجع ثانٍ.`,
      searchQuery: `${resolvedLessonTitle} ${grade} ${subject} كتبي`,
    };

    return {
      success: true as const,
      data: parsed,
      kottbyUrl: exactOfficialKottbyUrl,
    };
  } catch (error: any) {
    console.error("Error in fetchKottbyLesson:", error);
    const isBusy = isServiceBusyError(error);
    const isTimeout = isTimeoutError(error);
    return {
      success: false as const,
      isServerBusy: isBusy,
      error: isTimeout
        ? TIMEOUT_MESSAGE
        : isBusy
        ? BUSY_MESSAGE
        : error?.message || "حدث خطأ أثناء إعداد شرح الدرس.",
    };
  }
}

// Recognition helpers: strict source-of-truth & anti-placeholder rules
function resolveSubjectDisplayName(subject?: string): string {
  if (!subject) return "المادة الدراسية";
  const trimmed = subject.trim();
  const match = SUBJECTS_LIST.find(
    (s) => s.id === trimmed || s.name === trimmed || s.englishName.toLowerCase() === trimmed.toLowerCase()
  );
  return match ? match.name : trimmed;
}

function isPlaceholderLessonTitle(title?: string): boolean {
  if (!title) return true;
  const cleaned = title.replace(/[\u064B-\u0652«»"':.\-_\s]/g, "").toLowerCase();
  const placeholders = [
    "",
    "عنوانالدرس",
    "اسمالدرس",
    "الدرس",
    "درس",
    "الدرسمصور",
    "الدرسالمصور",
    "درسمصور",
    "درسمقرر",
    "الدرسمقرر",
    "lessontitle",
    "untitled",
    "title",
    "lesson",
    "unknown",
    "غيرمعروف",
    "غيرمحدد",
  ];
  return placeholders.includes(cleaned);
}

function isBookSeriesCompatibleWithStage(series: string, stage: string): boolean {
  const s = series.toLowerCase();
  if (stage === "high") {
    if (/super\s*goal|we\s*can|top\s*goal|لغتي\s*الجميلة|لغتي\s*الخالدة/.test(s)) return false;
    return true;
  }
  if (stage === "middle") {
    if (/mega\s*goal|we\s*can|top\s*goal|لغتي\s*الجميلة|الكفايات\s*اللغوية/.test(s)) return false;
    return true;
  }
  if (stage === "elementary") {
    if (/mega\s*goal|super\s*goal|لغتي\s*الخالدة|الكفايات\s*اللغوية/.test(s)) return false;
    return true;
  }
  return true;
}

function stripConflictingSeriesMentions(text: string, stage: string): string {
  if (!text) return text;
  let cleaned = text;
  if (stage === "high") {
    cleaned = cleaned.replace(/super\s*goal\s*\d*|we\s*can\s*\d*|top\s*goal\s*\d*/gi, "").replace(/\s{2,}/g, " ").trim();
  } else if (stage === "middle") {
    cleaned = cleaned.replace(/mega\s*goal\s*\d*|we\s*can\s*\d*|top\s*goal\s*\d*/gi, "").replace(/\s{2,}/g, " ").trim();
  } else if (stage === "elementary") {
    cleaned = cleaned.replace(/mega\s*goal\s*\d*|super\s*goal\s*\d*/gi, "").replace(/\s{2,}/g, " ").trim();
  }
  return cleaned;
}

function extractConfidenceNumber(raw?: string | number): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.min(100, Math.round(raw)));
  }
  if (typeof raw === "string") {
    const match = raw.match(/(\d{1,3})/);
    if (match) {
      const val = parseInt(match[1], 10);
      if (Number.isFinite(val)) return Math.max(0, Math.min(100, val));
    }
  }
  return 65;
}

function deriveActualLessonTitle(parsed: {
  detectedTitle?: string;
  unitTitle?: string;
  unitNumber?: string;
  extractedQuestion?: string;
}): string {
  const rawTitle = String(parsed.detectedTitle || "").trim();
  if (rawTitle && !isPlaceholderLessonTitle(rawTitle)) {
    return rawTitle;
  }
  const unitTitle = String(parsed.unitTitle || "").trim();
  if (unitTitle && !isPlaceholderLessonTitle(unitTitle)) {
    return unitTitle;
  }
  const unitNum = String(parsed.unitNumber || "").trim();
  if (unitNum) {
    return `الوحدة ${unitNum}`;
  }
  const question = String(parsed.extractedQuestion || "").trim();
  if (question) {
    const firstLine = question.split(/[\n.!؟?]/)[0].trim();
    if (firstLine.length >= 4 && !isPlaceholderLessonTitle(firstLine)) {
      return firstLine.slice(0, 70);
    }
  }
  return "";
}

// 4. Dedicated Image Analysis & OCR - Strict Source-of-Truth & Unit/Book Recognition
export async function analyzeImage(params: {
  image: string;
  selectedStage?: string;
  selectedGrade?: string;
  selectedSubject?: string;
  selectedTerm?: string;
  selectedDivision?: string;
  manualHints?: any;
}) {
  const {
    image,
    selectedStage = "middle",
    selectedGrade = "الصف الثاني متوسط",
    selectedSubject = "الرياضيات",
    selectedTerm = "الفصل الدراسي الثاني",
    selectedDivision = "عام",
  } = params;

  if (!image) {
    return {
      success: false as const,
      error: "يرجى تزويد صورة للصفحة للتعرف عليها.",
    };
  }

  try {
    const ai = getGeminiClient();

    const normalizedStage =
      selectedStage === "elementary" || selectedStage === "middle" || selectedStage === "high"
        ? selectedStage
        : "middle";
    const stageArabicName =
      normalizedStage === "elementary"
        ? "المرحلة الابتدائية"
        : normalizedStage === "middle"
        ? "المرحلة المتوسطة"
        : "المرحلة الثانوية";
    const subjectDisplayName = resolveSubjectDisplayName(selectedSubject);

    const allowedSeriesRule =
      normalizedStage === "high"
        ? "المرحلة الثانوية: السلسلة المتوافقة للغة الإنجليزية هي Mega Goal فقط (ممنوع تماماً ذكر Super Goal أو We Can أو Top Goal)، وللعربية الكفايات اللغوية."
        : normalizedStage === "middle"
        ? "المرحلة المتوسطة: السلسلة المتوافقة للغة الإنجليزية هي Super Goal فقط (ممنوع تماماً ذكر Mega Goal أو We Can أو Top Goal)، وللعربية لغتي الخالدة."
        : "المرحلة الابتدائية: السلسلة المتوافقة للغة الإنجليزية هي We Can أو Top Goal فقط (ممنوع تماماً ذكر Mega Goal أو Super Goal)، وللعربية لغتي الجميلة.";

    let mimeType = "image/jpeg";
    let base64Data = image;
    if (image.startsWith("data:")) {
      const match = image.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        base64Data = match[2];
      }
    }

    const ocrPrompt = `
أنت خبير تحليل وقراءة صفحات المنهج السعودي لوزارة التعليم بدقة وأمانة علمية تامة. مهمتك في هذه الخطوة هي التحديد الدقيق للدرس من الصورة نفسها فقط — كأنك تقرأ باركود الكتاب: ما تراه مطبوعاً في الصفحة هو الحقيقة، واختيارات الطالب المسبقة تلميح للمقارنة لا حقيقة مفروضة.

اختيارات الطالب الحالية (للمقارنة والتنبيه عند التعارض فقط):
   - المرحلة المختارة: ${stageArabicName} (${normalizedStage})
   - الصف المختار: ${selectedGrade}
   - المادة المختارة: ${subjectDisplayName}
   - الفصل الدراسي المختار: ${selectedTerm}
   - المسار/الفرع: ${selectedDivision}

⛔ القواعد الإلزامية القطعية (لا تخالف أياً منها):
1. حدّد من محتوى الصفحة نفسها ما يلي وأعده في الحقول المخصصة:
   - photoSubject: المادة الحقيقية للصفحة مستنتجة من لغة النص ومحتواه وما هو مطبوع عليها (مثلاً صفحة نصوصها إنجليزية بعنوان Food Myths مادتها «اللغة الإنجليزية» مهما كانت المادة المختارة).
   - photoStage: المرحلة الحقيقية بصيغة elementary أو middle أو high، وتُستنتج أولاً من سلسلة الكتاب المطبوعة: Mega Goal = high (ثانوي)، Super Goal = middle (متوسط)، We Can أو Top Goal = elementary (ابتدائي)، لغتي الجميلة = elementary، لغتي الخالدة = middle، الكفايات اللغوية = high. وثانياً من مستوى المحتوى والصف المطبوع إن ظهر.
   - أدلة مساندة إلزامية الاعتبار: كتب اللغة الإنجليزية للابتدائي صفحاتها مصوّرة بجمل قصيرة جدًا — صفحة فيها نص قراءة كامل متعدد الفقرات وأسئلة استيعاب True/False ليست ابتدائية أبدًا. ورقم وحدة مرتفع (9 فأعلى) مع نص قراءة متقدم دليل مرحلة ثانوية (كتب Mega Goal تصل وحداتها إلى 10 و11). وعنوان الوحدة معروف في خرائط المنهج السعودي: طابقه مع السلسلة والصف المعروفين له متى أمكن.
   - photoGrade: الصف الحقيقي إن دلّت عليه الصفحة (اسم السلسلة ورقمها — Mega Goal 2 = الصف الثاني ثانوي، Mega Goal 1 = الأول ثانوي، Mega Goal 3 = الثالث ثانوي — أو صف مطبوع، أو مستوى المحتوى بدلالة قوية). إن لم تدل الصفحة على صف بعينه بدلالة قوية فاتركه فارغاً "" — ممنوع تخمين صف.
   - لا تُعد قيم الطالب المختارة في هذه الحقول الثلاثة إلا إذا طابقت ما في الصفحة فعلاً.

2. قراءة رقم الوحدة ورقم الصفحة من الصورة المطبوعة:
   - افحص أعلى الصفحة بدقة لقراءة رقم الوحدة المطبوع (مثل: Unit 1، Unit 2، الوحدة الأولى، الفصل الثالث، إلخ) واكتبه في unitNumber وعنوان الوحدة إن ظهر في unitTitle.
   - افحص زوايا الصفحة (الأعلى أو الأسفل) لقراءة رقم الصفحة المطبوع واكتبه في pageNumber. إذا لم يكن ظاهراً بوضوح فاتركه فارغاً "".
   - استخدم رقم الوحدة المطبوع ورقم الصفحة لتحديد الوحدة الصحيحة.
   - ضع isUnitPrintedClearly = true فقط إذا كان رقم الوحدة مطبوعاً وواضحاً فعلاً في الصورة، وإلا false.

3. تحديد سلسلة الكتاب من الصفحة المطبوعة فقط دون تعارض مع المرحلة:
   - ${allowedSeriesRule}
   - اكتب اسم السلسلة في bookSeries فقط إذا كان مطبوعاً أو واضحاً من الصفحة ومتوافقاً مع المرحلة المختارة (${stageArabicName}). إن لم يكن مطبوعاً أو كان متعارضاً مع المرحلة، اترك bookSeries فارغاً "".
   - ضع isBookSeriesPrintedClearly = true فقط إذا كان اسم الكتاب/السلسلة مطبوعاً بوضوح على الصفحة ومتوافقاً مع المرحلة، وإلا false.

4. صدق نسبة الثقة:
   - ممنوع منعاً باتاً إرجاع confidence أعلى من 90% إلا إذا كان كلٌ من رقم الوحدة (isUnitPrintedClearly) واسم الكتاب (isBookSeriesPrintedClearly) مطبوعين بوضوح على الصفحة.
   - إن لم يكونا مطبوعين بوضوح معاً، اجعل confidence بين 60% و 85% فقط، واشرح بوضوح ما الذي تم اكتشافه وما الذي يحتاج تأكيد الطالب.

5. عنوان الدرس الفعلي (detectedTitle):
   - اقرأ العنوان الفعلي للدرس أو القسم أو القاعدة النحوية أو عنوان التمرين الظاهر في الصفحة (مثلاً: Grammar: Past Simple، Listen and Discuss، الضرب في عدد من رقمين، الفعل المضارع...).
   - ممنوع منعاً باتاً كتابة نص نائب أو عام مثل «عنوان الدرس» أو «اسم الدرس» أو «الدرس المصور» أو «Lesson Title».

6. تنويه المصدر (kottbyMatchingEvidence):
   - جملة صادقة توضّح ما تم اكتشافه فعلياً من الصفحة (رقم الوحدة/الصفحة/السلسلة إن ظهرت)، وأن هذا تحليل ذكاء اصطناعي متوافق مع المنهج السعودي لـ ${selectedGrade} — ${subjectDisplayName}، مع الإشارة إلى منصة كتبي (www.kottby.net) كرابط المصدر الرسمي للصف/الكتاب ومنصة مكتبتي كمرجع ثانٍ بالاسم فقط (دون ادعاء جلب النص حرفياً ودون ذكر أي سلسلة كتاب تتعارض مع المرحلة).
`;

    const contents = [
      {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      },
      { text: ocrPrompt },
    ];

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents,
      config: {
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            stageIdentified: { type: Type.STRING, description: "مرحلة الطالب المختارة كما هي (للمقارنة)" },
            gradeIdentified: { type: Type.STRING, description: "صف الطالب المختار كما هو (للمقارنة)" },
            divisionIdentified: { type: Type.STRING, description: "علمي | أدبي | عام | مسارات" },
            subjectIdentified: { type: Type.STRING, description: "مادة الطالب المختارة كما هي (للمقارنة)" },
            termIdentified: { type: Type.STRING, description: "يجب أن يطابق فصل الطالب المختار" },
            photoSubject: { type: Type.STRING, description: "المادة الحقيقية المستنتجة من محتوى الصفحة نفسها (لغتها ومحتواها والمطبوع عليها)، لا من اختيار الطالب" },
            photoStage: { type: Type.STRING, description: "المرحلة الحقيقية من سلسلة الكتاب ومحتوى الصفحة: elementary أو middle أو high" },
            photoGrade: { type: Type.STRING, description: "الصف الحقيقي إن دلّت عليه الصفحة بدلالة قوية (مثل الصف الثاني ثانوي)، وإلا فارغ" },
            unitNumber: { type: Type.STRING, description: "رقم الوحدة المطبوع أعلى الصفحة فقط إن كان ظاهراً (مثل: 1 أو 2 أو الأولى)، وإلا فارغ" },
            unitTitle: { type: Type.STRING, description: "عنوان الوحدة المطبوع إن ظهر بوضوح، وإلا فارغ" },
            bookSeries: { type: Type.STRING, description: "اسم سلسلة الكتاب المطبوع والمتوافق مع المرحلة المختارة فقط، وإلا فارغ" },
            isUnitPrintedClearly: { type: Type.BOOLEAN, description: "true فقط إذا كان رقم الوحدة مطبوعاً وواضحاً على الصفحة" },
            isBookSeriesPrintedClearly: { type: Type.BOOLEAN, description: "true فقط إذا كان اسم الكتاب أو السلسلة مطبوعاً وواضحاً على الصفحة" },
            detectedTitle: { type: Type.STRING, description: "عنوان الدرس أو القسم أو التمرين الفعلي المكتشف من الصفحة — يمنع منعاً باتاً كتابة نص نائب مثل عنوان الدرس" },
            pageNumber: { type: Type.STRING, description: "رقم الصفحة فقط إن كان مطبوعاً بوضوح في الصورة، وإلا اتركه فارغاً" },
            extractedQuestion: { type: Type.STRING, description: "نص السؤال أو المسألة أو المحتوى المستخرج" },
            confidence: { type: Type.STRING, description: "نسبة الثقة المئوية، لا تتجاوز 90% إلا إذا كان رقم الوحدة واسم الكتاب مطبوعين بوضوح" },
            confirmationMessage: { type: Type.STRING, description: "رسالة واضحة تعرض الصف والمادة والفصل وما تم اكتشافه وتطلب التأكيد عند عدم اليقين" },
            kottbyMatchingEvidence: { type: Type.STRING, description: "توضيح صادق لما تم اكتشافه بالذكاء الاصطناعي في توافق مع المنهج السعودي مع الإشارة إلى كتبي ومنصة مكتبتي دون ذكر سلسلة متعارضة" },
          },
          required: [
            "stageIdentified",
            "gradeIdentified",
            "subjectIdentified",
            "termIdentified",
            "detectedTitle",
            "extractedQuestion",
            "isUnitPrintedClearly",
            "isBookSeriesPrintedClearly",
          ],
        },
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");

    // Identification resolution: the PAGE is the evidence — like reading the
    // book's barcode. Where the page clearly identifies a different subject,
    // stage or grade than the student's current selection, the page wins for
    // exactly those fields, and every correction is recorded for a visible
    // notice (never silent). Fields the page does not identify keep the
    // student's selection. Term and division always stay the student's.
    const photoSubject = String(parsed.photoSubject || "").trim();
    const rawPhotoGrade = String(parsed.photoGrade || "").trim();
    // Accept a photo-identified grade only when it actually reads as a Saudi
    // grade name — never a stray digit or fragment the model may emit.
    const photoGrade = /صف|ثانوي|متوسط|ابتدائي/.test(rawPhotoGrade) ? rawPhotoGrade : "";
    const rawPhotoStage = String(parsed.photoStage || "").trim().toLowerCase();
    const photoStage: "elementary" | "middle" | "high" | "" =
      rawPhotoStage === "elementary" || rawPhotoStage === "middle" || rawPhotoStage === "high"
        ? rawPhotoStage
        : "";

    const stageCorrected = Boolean(photoStage && photoStage !== normalizedStage);
    const gradeCorrected = Boolean(photoGrade && photoGrade !== selectedGrade);
    const subjectCorrected = Boolean(photoSubject && photoSubject !== subjectDisplayName);

    const finalStage = stageCorrected ? photoStage : normalizedStage;
    const finalGrade = gradeCorrected ? photoGrade : selectedGrade;
    const finalSubject = subjectCorrected ? photoSubject : subjectDisplayName;
    const finalTerm = selectedTerm;
    const finalDivision = selectedDivision || parsed.divisionIdentified || "عام";

    const correctedFromPhoto = stageCorrected || gradeCorrected || subjectCorrected;
    const correctionParts: string[] = [];
    if (subjectCorrected) correctionParts.push(`المادة من «${subjectDisplayName}» إلى «${photoSubject}»`);
    if (gradeCorrected) correctionParts.push(`الصف من «${selectedGrade}» إلى «${photoGrade}»`);
    if (stageCorrected && !gradeCorrected)
      correctionParts.push(
        `المرحلة من «${stageArabicName}» إلى «${
          photoStage === "high" ? "المرحلة الثانوية" : photoStage === "middle" ? "المرحلة المتوسطة" : "المرحلة الابتدائية"
        }»`
      );
    const correctionNote = correctedFromPhoto
      ? `صحّحنا التحديد من صورة الكتاب نفسها: ${correctionParts.join(" • ")}. إن كان التصحيح غير صحيح عدّل اختيارك وجرّب ثانية.`
      : "";

    // Rule (2): Keep printed unit number, unit title, and page number only if genuinely detected
    const unitNumber = String(parsed.unitNumber || "").trim();
    const unitTitle = String(parsed.unitTitle || "").trim();
    const pageNumber = String(parsed.pageNumber || "").trim();

    // Rule (3): Keep book series ONLY if compatible with student's selected stage
    const rawBookSeries = String(parsed.bookSeries || "").trim();
    const isCompatibleSeries = rawBookSeries ? isBookSeriesCompatibleWithStage(rawBookSeries, finalStage) : false;
    const validBookSeries = isCompatibleSeries ? rawBookSeries : "";

    // Rule (4): Strict confidence cap — NEVER > 90% unless BOTH unit number AND book name are clearly printed
    const isUnitPrintedClearly = Boolean(parsed.isUnitPrintedClearly && unitNumber);
    const isBookSeriesPrintedClearly = Boolean(parsed.isBookSeriesPrintedClearly && validBookSeries);
    const bothPrintedClearly = isUnitPrintedClearly && isBookSeriesPrintedClearly;

    const rawConfidence = extractConfidenceNumber(parsed.confidence);
    let confidencePercent: number;
    if (bothPrintedClearly) {
      confidencePercent = Math.min(rawConfidence, 95);
    } else if (isUnitPrintedClearly || isBookSeriesPrintedClearly) {
      confidencePercent = Math.min(rawConfidence, 85);
    } else {
      confidencePercent = Math.min(rawConfidence, 75);
    }

    // Rule (5): Never return placeholder text like «عنوان الدرس»
    const actualTitle = deriveActualLessonTitle({
      detectedTitle: parsed.detectedTitle,
      unitTitle,
      unitNumber,
      extractedQuestion: parsed.extractedQuestion,
    });

    const needsConfirmation = !bothPrintedClearly || confidencePercent < 85 || !actualTitle;

    const sanitizedEvidence = stripConflictingSeriesMentions(
      String(parsed.kottbyMatchingEvidence || "").trim(),
      finalStage
    );

    const detectedParts: string[] = [];
    if (validBookSeries) detectedParts.push(validBookSeries);
    if (unitNumber) detectedParts.push(`الوحدة ${unitNumber}${unitTitle ? `: ${unitTitle}` : ""}`);
    if (pageNumber) detectedParts.push(`صفحة ${pageNumber}`);

    const baseConfirmationMessage = needsConfirmation
      ? `تعرّف مبدئي على ${finalGrade} — ${finalSubject} — ${finalTerm}${
          detectedParts.length ? ` (${detectedParts.join(" • ")})` : ""
        } — يُرجى التأكيد`
      : `تم تحديد ${finalGrade} — ${finalSubject} — ${finalTerm}${
          detectedParts.length ? ` (${detectedParts.join(" • ")})` : ""
        }`;
    const confirmationMessage = correctionNote
      ? `${correctionNote} ${baseConfirmationMessage}`
      : baseConfirmationMessage;

    const finalEvidence =
      sanitizedEvidence ||
      `تحليل ذكاء اصطناعي متوافق مع المنهج السعودي لـ ${finalGrade} — ${finalSubject}. رابط المصدر الرسمي للصف/الكتاب: منصة كتبي (www.kottby.net) • ومصدر ثانٍ: منصة مكتبتي.`;

    return {
      success: true as const,
      data: {
        stageIdentified: finalStage,
        gradeIdentified: finalGrade,
        divisionIdentified: finalDivision,
        subjectIdentified: finalSubject,
        termIdentified: finalTerm,
        unitNumber,
        unitTitle,
        bookSeries: validBookSeries,
        isUnitPrintedClearly,
        isBookSeriesPrintedClearly,
        detectedTitle: actualTitle,
        pageNumber,
        extractedQuestion: String(parsed.extractedQuestion || "").trim(),
        confidence: `${confidencePercent}%`,
        confidencePercent,
        needsConfirmation,
        confirmationMessage,
        correctedFromPhoto,
        correctionNote,
        kottbyMatchingEvidence: finalEvidence,
        suggestedKtbbyUrl: resolveOfficialKottbyUrl(finalGrade, actualTitle, parsed.extractedQuestion),
      },
    };
  } catch (err: any) {
    console.error("Error in analyzeImage:", err);
    const isBusy = isServiceBusyError(err);
    const isTimeout = isTimeoutError(err);
    return {
      success: false as const,
      isServerBusy: isBusy,
      error: isTimeout
        ? TIMEOUT_MESSAGE
        : isBusy
        ? BUSY_MESSAGE
        : err?.message || "حدث خطأ أثناء فحص وقراءة الصورة.",
    };
  }
}

// 5. Dedicated Translation to convert any Arabic explanation to English or vice versa
export async function translateExplanation(params: {
  explanation: any;
  targetLang?: "en" | "ar";
}) {
  const { explanation, targetLang = "en" } = params;
  if (!explanation) {
    return { success: false as const, error: "Explanation data is required." };
  }

  try {
    const ai = getGeminiClient();
    const prompt = `
Translate and adapt the following Saudi curriculum AI educational explanation into ${targetLang === "en" ? "English" : "Arabic"}.
Preserve ALL full details, sub-steps, rules, worked examples, common mistakes, and summary without shortening or summarizing anything.
Ensure clear pedagogical tone, accurate scientific/mathematical terminology, and a lively spoken audio script (audioScript).
Do not invent any page numbers or claim verbatim fetching from external websites.
Content integrity (أمانة المحتوى): Qur'anic verses and Prophetic hadiths present in the source data must be reproduced EXACTLY as written there — never paraphrase, "correct", or complete them from memory — and never add any verse, hadith, name, date, or religious ruling that is not already in the source data.

Source Data:
${JSON.stringify(explanation, null, 2)}
`;

    const stepItemSchema = {
      type: Type.OBJECT,
      properties: {
        stepNumber: { type: Type.INTEGER },
        title: { type: Type.STRING },
        explanation: { type: Type.STRING },
        mathOrCode: { type: Type.STRING },
        whyThisStep: { type: Type.STRING },
      },
      required: ["stepNumber", "title", "explanation"],
    };

    const keyTermSchema = {
      type: Type.OBJECT,
      properties: {
        term: { type: Type.STRING },
        simpleMeaning: { type: Type.STRING },
        englishOrPronunciation: { type: Type.STRING },
      },
      required: ["term", "simpleMeaning"],
    };

    const practiceQuestionSchema = {
      type: Type.OBJECT,
      properties: {
        question: { type: Type.STRING },
        options: { type: Type.ARRAY, items: { type: Type.STRING } },
        correctOptionIndex: { type: Type.INTEGER },
        explanation: { type: Type.STRING },
      },
      required: ["question", "options", "correctOptionIndex", "explanation"],
    };

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedTitle: { type: Type.STRING },
            subjectIdentified: { type: Type.STRING },
            extractedQuestion: { type: Type.STRING },
            professorGreeting: { type: Type.STRING },
            conceptExplanation: { type: Type.STRING },
            rulesAndFormulas: { type: Type.ARRAY, items: { type: Type.STRING } },
            stepByStepSolution: { type: Type.ARRAY, items: stepItemSchema },
            finalAnswer: { type: Type.STRING },
            howWeReachedResult: { type: Type.STRING },
            realWorldConnection: { type: Type.STRING },
            commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyTermsSimplified: { type: Type.ARRAY, items: keyTermSchema },
            professorTip: { type: Type.STRING },
            practiceQuestion: practiceQuestionSchema,
            audioScript: { type: Type.STRING },
          },
          required: [
            "detectedTitle",
            "extractedQuestion",
            "professorGreeting",
            "conceptExplanation",
            "stepByStepSolution",
            "finalAnswer",
            "howWeReachedResult",
            "professorTip",
            "practiceQuestion",
            "audioScript",
          ],
        },
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");
    return { success: true as const, data: parsed };
  } catch (error: any) {
    console.error("Error in translateExplanation:", error);
    return { success: false as const, error: error?.message || "Translation error" };
  }
}

// 6. Follow-up Q&A with the Professor ("اسأل البروفيسور")
export async function askProfessor(params: {
  question: string;
  contextData?: any;
  conversationHistory?: { role: string; text: string }[];
  stage?: string;
  grade?: string;
  subject?: string;
  gender?: string;
}) {
  const {
    question,
    contextData,
    conversationHistory = [],
    stage = "middle",
    grade = "الثاني متوسط",
    subject = "math",
    gender = "boy",
  } = params;

  if (!question) {
    return { success: false as const, error: "يرجى كتابة سؤالك للبروفيسور." };
  }

  try {
    const ai = getGeminiClient();
    const genderSalutation = gender === "girl" ? "يا بنيتي الذكية" : "يا بني البطل";

    const systemPrompt = `
أنت «البروفيسور المُعلّم» — المعلم الذكي الشخصي للطالب (${genderSalutation}) في سياق المنهج السعودي.
المرحلة: ${stage} — الصف: ${grade} — المادة: ${subject}.
السياق الكامل للدرس والشرح الحالي المعروض للطالب:
${JSON.stringify(contextData || {})}
${CONTENT_INTEGRITY_GUARD}
قواعد الإجابة في المحادثة الذكية «اسأل البروفيسور»:
- ابقَ مرتبطاً ارتباطاً مباشراً بالدرس الحالي والسؤال الموضح في السياق أعلاه، وفي إطار المنهج السعودي.
- أجب ببساطة ودفء وصبر وبأسلوب مشجع مناسب لعمر الطالب، واشرح خطوة بخطوة مع خطوات فرعية واضحة وأمثلة إضافية محلولة إن لزم الأمر.
- إن طلب الطالب تبسيطاً أكثر، استخدم تشبيهات يومية وقصصية قريبة من حياته.
- إن طلب طريقة حل بديلة أو أسرع أو التحقق من خطوة محددة، وضّحها خطوة بخطوة بالتفصيل.
- إن كان السؤال عن قاعدة إنجليزية أو مصطلح علمي أو إعراب، وضّحه كاملاً بأمثلة تطبيقية.
- التزم بالأمانة العلمية: هذا شرح ذكاء اصطناعي متوافق مع المنهج السعودي، فلا تدّعِ جلب النص حرفياً من كتبي ولا تخترع أرقام صفحات.
- استخدم التنسيق العربي الواضح والأنيق (عناوين قصيرة، نقاط، خطوات مرقّمة، وأمثلة واضحة).
`;

    const formattedHistory = conversationHistory.map((item) => ({
      role: item.role === "user" ? "user" : "model",
      parts: [{ text: item.text }],
    }));

    const contents = [
      ...formattedHistory,
      { role: "user", parts: [{ text: question }] },
    ];

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents,
      config: {
        systemInstruction: systemPrompt,
      },
    });

    return {
      success: true as const,
      answer: response.text,
    };
  } catch (error: any) {
    console.error("Error in askProfessor:", error);
    return {
      success: false as const,
      error: error?.message || "حدث خطأ أثناء إجابة البروفيسور.",
    };
  }
}

// 7. Interactive Quiz Generation on the current concept
export async function generateQuiz(params: {
  topic?: string;
  context?: any;
  grade?: string;
  subject?: string;
  count?: number;
}) {
  const { topic, context, grade, subject, count = 3 } = params;

  try {
    const ai = getGeminiClient();

    const systemPrompt = `
أنت «البروفيسور المُعلّم» المتخصص في صياغة تدريبات ذكاء اصطناعي متوافقة مع المنهج السعودي ومهارات نافس والقدرات والتحصيلي.
قم بإنشاء اختبار قصير وتفاعلي مكون من ${count} أسئلة اختيار من متعدد بناءً على موضوع: "${topic || "المفهوم الحالي"}"
السياق: ${JSON.stringify(context || {})}
المادة: ${subject} — الصف: ${grade}.
${CONTENT_INTEGRITY_GUARD}
اجعل الأسئلة متدرجة الصعوبة (سؤال تذكر وفهم، سؤال تطبيق، سؤال تفكير واستنتاج)، مع شرح تفصيلي وواضح لكل إجابة صحيحة يبيّن خطوات الحل ولماذا هي صحيحة. لا تخترع أرقام صفحات.
`;

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents: "أنشئ الاختبار التفاعلي بصيغة JSON وفق المخطط المطلوب بدقة.",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            quizTitle: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.INTEGER },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  difficulty: { type: Type.STRING, enum: ["سهل", "متوسط", "متقدم"] },
                  hint: { type: Type.STRING },
                },
                required: ["id", "question", "options", "correctIndex", "explanation"],
              },
            },
          },
          required: ["quizTitle", "questions"],
        },
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");
    return { success: true as const, data: parsed };
  } catch (error: any) {
    console.error("Error in generateQuiz:", error);
    return {
      success: false as const,
      error: error?.message || "حدث خطأ أثناء إنشاء الاختبار.",
    };
  }
}

// 8. Flashcards & Summary generation
export async function generateFlashcards(params: {
  topic?: string;
  context?: any;
  subject?: string;
}) {
  const { topic, context } = params;

  try {
    const ai = getGeminiClient();

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents: `أنشئ 4 بطاقات تعليمية ذكية (Flashcards) للمراجعة السريعة لموضوع: ${topic}. السياق: ${JSON.stringify(context || {})}`,
      config: {
        systemInstruction: "أنت البروفيسور المعلم. أنشئ بطاقات مراجعة تعليمية شاملة ومبسطة متوافقة مع المنهج السعودي، مع شرح واضح في ظهر كل بطاقة ومثال قصير عند الحاجة. لا تخترع أرقام صفحات. والتزم بأمانة المحتوى: لا تذكر آية قرآنية أو حديثًا نبويًا إلا بنصّه الصحيح المتأكد منه حرفيًا، وإن لم تتأكد فاكتفِ بالمعنى العام دون نسبة نصّ محدد، ولا تخترع أسماء أو تواريخ أو أحكامًا شرعية.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING, description: "السؤال أو المفهوم أو المصطلح" },
                  back: { type: Type.STRING, description: "الإجابة أو الشرح المبسط أو القانون" },
                  tag: { type: Type.STRING, description: "تصنيف البطاقة (قانون، مصطلح، ملاحظة، إعراب)" },
                },
                required: ["front", "back", "tag"],
              },
            },
          },
          required: ["flashcards"],
        },
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");
    return { success: true as const, data: parsed };
  } catch (error: any) {
    console.error("Error in generateFlashcards:", error);
    return { success: false as const, error: error?.message || "Flashcards error" };
  }
}
