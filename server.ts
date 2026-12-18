import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { normalizeArabicForSpeech } from "./src/utils/arabicSpeechNormalizer";

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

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

const KOTTBY_DETAILED_LESSON_LINKS: { pattern: RegExp; url: string; title: string }[] = [
  { pattern: /مقارن|تصنيف/i, url: "https://www.kottby.net/tsnef-1/", title: "المقارنة والتصنيف" },
  { pattern: /أعداد.*حتى 5|اعداد.*حتى 5|أعداد.*حتى ٥/i, url: "https://www.kottby.net/hta-1/", title: "الأعداد حتى 5" },
  { pattern: /موقع|نمط|الأنماط/i, url: "https://www.kottby.net/nmd-1/", title: "الموقع والنمط" },
  { pattern: /أعداد.*حتى 10|اعداد.*حتى 10|أعداد.*حتى ١٠/i, url: "https://www.kottby.net/aladad-1/", title: "الأعداد حتى 10" },
  { pattern: /أعداد.*حتى 20|اعداد.*حتى 20|أعداد.*حتى ٢٠/i, url: "https://www.kottby.net/adad-1/", title: "الأعداد حتى 20" },
  { pattern: /جمع|طرح.*جمع|الفصل السادس.*رياضيات|حقائق الجمع/i, url: "https://www.kottby.net/%D8%AD%D9%84-%D8%A7%D9%84%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D8%B3%D8%A7%D8%AF%D8%B3-%D8%B1%D9%8A%D8%A7%D8%B6%D9%8A%D8%A7%D8%AA-%D9%81%D9%A1/", title: "درس الجمع وحل الفصل السادس رياضيات" },
];

function resolveOfficialKottbyUrl(grade?: string, title?: string, question?: string): string {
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
  // 2. Check detailed solutions list
  for (const item of KOTTBY_DETAILED_LESSON_LINKS) {
    if (item.pattern.test(combined)) {
      return item.url;
    }
  }

  // 3. Fallback to general kottby search
  return `https://www.kottby.net/?s=${encodeURIComponent(combined || "حلول الكتب المدرسية")}`;
}

// In-memory cache for synthesized audio to eliminate quota exhaustion and provide instant responses
const ttsServerCache = new Map<string, { audioBase64: string; mimeType: string }>();

// Body parser with 50mb limit for high-res textbook page photo uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Helper to get Gemini AI client
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Resilient multi-model sequence for high demand (503/429) fallback
const FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-flash-latest",
  "gemini-3.8-flash",
];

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
  const modelsToTry = [
    primary,
    ...FALLBACK_MODELS.filter((m) => m !== primary),
  ];

  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: params.config,
      });
      return response;
    } catch (err: any) {
      lastError = err;
      const status = err?.status || (err?.message?.includes("503") ? 503 : "error");
      console.log(`[Gemini Resilience] Model ${model} returned ${status}, automatically switching to next model.`);
      continue;
    }
  }

  console.error("[Gemini Resilience] All models exhausted:", lastError);
  throw lastError || new Error("جميع نماذج الذكاء الاصطناعي مشغولة مؤقتاً، يرجى إعادة المحاولة.");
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

// Fast Health check endpoints for Cloud Run & AI Studio URL validation
app.get(["/api/health", "/healthz", "/health", "/ping"], (_req, res) => {
  res.status(200).json({ status: "ok", app: "البروفيسور المُعلّم", timestamp: Date.now() });
});

app.get("/api/env-probe", (_req, res) => {
  const v = process.env.GEMINI_API_KEY || "";
  res.json({
    present: v.length > 0,
    length: v.length,
    trimmedLength: v.trim().length,
    looksLikeGoogleKey: v.trim().startsWith("AIza"),
  });
});

// Google Search Console / Domain Verification endpoint (supports both specific codes and any google verification file)
app.get(["/google1846a1ef8b25dc.html", "/google1846a1ef0b25dc.html"], (req, res) => {
  const filename = req.path.replace(/^\//, "");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(`google-site-verification: ${filename}`);
});

app.get(/^\/google[a-zA-Z0-9]+\.html$/, (req, res) => {
  const filename = req.path.replace(/^\//, "");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(`google-site-verification: ${filename}`);
});

// Search Engine Optimization & Crawlers (robots.txt & sitemap.xml)
app.get("/robots.txt", (_req, res) => {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.status(200).send("User-agent: *\nAllow: /\nSitemap: https://prof.alzubyani.com/sitemap.xml\n");
});

app.get("/sitemap.xml", (_req, res) => {
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://prof.alzubyani.com/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
});

// Text-to-Speech (TTS) Endpoint with Gemini 3.1 Flash TTS + Audio Normalizer
app.post("/api/professor/tts", async (req, res) => {
  try {
    const { text, lang = "ar", voiceGender = "male" } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "يرجى تزويد النص المطلوب قراءته صوتياً." });
    }

    const isEng = lang.startsWith("en");
    // Normalize text into pure pedagogical speech, converting numbers and symbols into spoken words
    const speechText = isEng
      ? text
          .replace(/[#*`_~[\](){}]/g, " ")
          .replace(/https?:\/\/[^\s]+/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 1500)
      : normalizeArabicForSpeech(text).slice(0, 1500);

    if (!speechText) {
      return res.status(400).json({ error: "النص المطلوب فارغ بعد المعالجة." });
    }

    // Check server in-memory cache
    const cacheKey = `${lang}_${voiceGender}_${speechText}`;
    if (ttsServerCache.has(cacheKey)) {
      const cached = ttsServerCache.get(cacheKey)!;
      return res.json({
        success: true,
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        cached: true,
      });
    }

    const ai = getGeminiClient();

    // Select natural prebuilt voices for Gemini 3.1 Flash TTS:
    // Male: Charon (Authoritative, eloquent Professor) or Puck
    // Female: Kore (Warm, crystal-clear, encouraging Teacher) or Zephyr
    let chosenVoice = "Charon";
    if (isEng) {
      chosenVoice = voiceGender === "female" ? "Zephyr" : "Puck";
    } else {
      chosenVoice = voiceGender === "female" ? "Kore" : "Charon";
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: speechText }] }],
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

      // Cache up to 150 audio items in memory to preserve quota
      if (ttsServerCache.size > 150) {
        const firstKey = ttsServerCache.keys().next().value;
        if (firstKey) ttsServerCache.delete(firstKey);
      }
      ttsServerCache.set(cacheKey, audioData);

      return res.json({
        success: true,
        audioBase64: audioData.audioBase64,
        mimeType: audioData.mimeType,
        voiceUsed: chosenVoice,
        normalizedText: speechText,
      });
    }

    return res.json({
      success: false,
      fallback: true,
      message: "لم يتم إنشاء ملف الصوت من النموذج، سيتم استخدام محرك الصوت المحلي كبديل فوري.",
      normalizedText: speechText,
    });
  } catch (error: any) {
    console.warn("TTS API fallback notification:", error?.message);
    return res.json({
      success: false,
      fallback: true,
      error: error?.message || "TTS error",
    });
  }
});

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
        description: "نص القراءة الصوتية التربوية المتقنة بصوت المعلم الفصيح: قراءة عربية فصيحة سليمة، خالية تماماً من الرموز المعقدة أو الأخطاء، مع كتابة الأرقام والمعادلات بعبارات عربية واضحة ومفهومة، وتقسيم الجمل بفواصل ونقاط واضحة لضبط الوقفات والإيقاع المتأني الدافئ، بأسلوب معلم متمكن وودود يشرح السؤال والمفهوم والخطوات والنتيجة.",
      },
      englishExplanation: {
        type: Type.OBJECT,
        properties: {
          detectedTitle: { type: Type.STRING, description: "Title in English" },
          subjectIdentified: { type: Type.STRING, description: "Subject in English" },
          extractedQuestion: { type: Type.STRING, description: "Extracted Question in English" },
          professorGreeting: { type: Type.STRING, description: "Professor Greeting in English" },
          conceptDefinition: { type: Type.STRING, description: "1. Comprehensive concept definition in English" },
          conceptExplanation: { type: Type.STRING, description: "Full expanded teacher explanation in English with clear sub-points and analogies (no short summaries)" },
          detailedLessonExplanation: { type: Type.STRING, description: "Deep lesson walkthrough in English covering all sub-ideas step by step" },
          rulesAndFormulas: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2. All rules and formulas in detail with symbol meanings and conditions" },
          illustrativeExamples: { type: Type.ARRAY, items: illustrativeExampleSchema, description: "4. At least 2 complete worked examples with full step-by-step solutions" },
          stepByStepSolution: { type: Type.ARRAY, items: stepItemSchema, description: "3. Detailed sequential steps with sub-steps and reasoning" },
          finalAnswer: { type: Type.STRING, description: "Final Answer in English" },
          howWeReachedResult: { type: Type.STRING, description: "Detailed reasoning and pathway in English" },
          realWorldConnection: { type: Type.STRING, description: "Real world Saudi context in English" },
          commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING }, description: "5. At least 3 common mistakes with explanations on how to avoid them" },
          lessonSummary: { type: Type.STRING, description: "5. Clear closing summary at the very end after the full explanation" },
          keyTermsSimplified: { type: Type.ARRAY, items: keyTermSchema },
          professorTip: { type: Type.STRING, description: "Professor exam tip in English" },
          practiceQuestion: practiceQuestionSchema,
          audioScript: { type: Type.STRING, description: "English speech narration script for audio player" },
        },
        required: [
          "detectedTitle",
          "extractedQuestion",
          "professorGreeting",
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
          "audioScript",
        ],
        description: "Complete English counterpart of the expanded AI explanation aligned with the Saudi curriculum",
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

// Main Explanation Endpoint - Analyzes Image/Text and delivers the Professor's structured teaching
app.post("/api/professor/explain", async (req, res) => {
  try {
    const {
      image, // base64 data url or base64 string
      text, // student query or typed question
      stage = "middle", // 'elementary' | 'middle' | 'high'
      grade = "الصف الثاني متوسط",
      subject = "الرياضيات",
      division = "عام",
      gender = "boy", // 'boy' | 'girl'
      mode = "comprehensive", // 'simplified' | 'detailed' | 'examples' | 'engaging' | 'exam_prep' | 'step_by_step' | 'concept_only'
      term = "الفصل الدراسي الثاني",
      pageNumber,
      isManualConfirmed = false,
    } = req.body;

    if (!image && !text) {
      return res.status(400).json({ error: "يرجى تزويد صورة للصفحة/السؤال أو كتابة نص المسألة." });
    }

    const ai = getGeminiClient();

    // Build specialized pedagogical system instruction
    const genderSalutation = gender === "girl" ? "يا بنيتي المبدعة / يا بطلة" : "يا بني الرائع / يا بطل";
    const stageTitle = stage === "elementary" ? "المرحلة الابتدائية" : stage === "middle" ? "المرحلة المتوسطة" : "المرحلة الثانوية";

    const manualPrioritySection = isManualConfirmed
      ? `
⚠️ أولوية الاختيار اليدوي المعتمدة قطعيّاً (Strict Manual Override Mandate):
المستخدم قام باعتماد وتعديل البيانات يدوياً، وتُعطى الأولوية الكاملة والمطلقة لهذه البيانات دون أي تغيير:
- المرحلة الدراسية المعتمدة: ${stageTitle}
- الصف الدراسي المعتمد: ${grade}
- الفرع / المسار المعتمد: ${division}
- المادة الدراسية المعتمدة: ${subject}
- الفصل الدراسي المعتمد: ${term}
${pageNumber ? `- رقم الصفحة المعتمد من الطالب: ${pageNumber}` : ""}
أنت ملتزم بهذه البيانات كمرجع نهائي للحل والشرح، ولا تغيّرها. اشرح المسألة أو الدرس شرحاً مطوّلاً ومفصّلاً متوافقاً مع المنهج السعودي لهذا الصف وهذه المادة تحديداً، ولا تختلق أبداً أي رقم صفحة غير موجود في الصورة أو مدخلات الطالب.
`
      : `
إذا ظهرت في الصورة أو الصفحة مرحلة أو صف أو مادة محددة، يمكنك التعرف عليها تلقائياً بدقة، وتقديم شرح ذكاء اصطناعي متوافق مع المنهج السعودي مع الإشارة إلى رابط المصدر الرسمي للصف/الكتاب في منصة كتبي (www.kottby.net) ومنصة مكتبتي كمرجع ثانٍ بالاسم فقط. لا تخمّن أي رقم صفحة ما لم يكن ظاهراً بوضوح في الصورة المرفوعة.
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
- شرح ذكاء اصطناعي متوافق مع المنهج السعودي باللغتين العربية والإنجليزية.
- اترك pageNumber فارغاً "" ما لم يظهر رقم صفحة واضح في صورة مرفوعة من الطالب أو أدخله الطالب.
- اذكر في verifiedSummary بوضوح أن هذا «شرح ذكاء اصطناعي متوافق مع المنهج السعودي» مع الإشارة إلى منصة كتبي كرابط مصدر رسمي ومنصة مكتبتي بالاسم فقط (دون اختراع أي رابط لها).
`;

    const contents: any = [];

    // If an image was supplied
    if (image) {
      // Clean base64 string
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

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: getProfessorResponseSchema(),
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");

    // Ensure ktbbyReference fallback with honest AI attribution & no invented page numbers
    const detectedSubj = parsed.subjectIdentified || subject;
    const detectedGrd = parsed.gradeIdentified || grade;
    const detectedTtl = parsed.detectedTitle || "الدرس";
    const exactOfficialKottbyUrl = resolveOfficialKottbyUrl(detectedGrd, detectedTtl, parsed.extractedQuestion || text);
    const verifiedPageNumber = pageNumber ? String(pageNumber).trim() : (image && parsed.pageNumber ? String(parsed.pageNumber).trim() : "");

    parsed.pageNumber = verifiedPageNumber;
    parsed.ktbbyReference = {
      sourceName: "منصة كتبي التعليمية • منصة مكتبتي",
      sourceUrl: exactOfficialKottbyUrl,
      officialBookTitle: `مقرر ${detectedSubj} - ${detectedGrd} - ${term}`,
      curriculumStandard: "شرح ذكاء اصطناعي متوافق مع المنهج السعودي",
      unitChapter: parsed.ktbbyReference?.unitChapter || parsed.unitChapter || "الوحدة الدراسية المقررة",
      lessonTitle: parsed.ktbbyReference?.lessonTitle || detectedTtl,
      pageNumber: verifiedPageNumber,
      verifiedSummary: `هذا الشرح هو شرح ذكاء اصطناعي متوافق مع المنهج السعودي لدرس «${detectedTtl}». رابط المصدر الرسمي للصف/الكتاب متوفر في منصة كتبي التعليمية (www.kottby.net)، مع الإشارة إلى منصة مكتبتي كمرجع ثانٍ.`,
      searchQuery: `${detectedTtl} ${detectedGrd} ${detectedSubj} كتبي`,
    };

    return res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error("Error in /api/professor/explain:", error);
    const msg = String(error?.message || "");
    const is503 = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand") || error?.status === 503;
    return res.status(is503 ? 503 : 500).json({
      success: false,
      isServerBusy: is503,
      error: is503
        ? "النظام مشغول حالياً نظراً لارتفاع الضغط على خوادم الذكاء الاصطناعي، يرجى المحاولة بعد قليل."
        : error.message || "حدث خطأ أثناء معالجة طلب الشرح مع البروفيسور.",
    });
  }
});

// Dedicated Lesson Explanation Endpoint linked with Official Kottby Grade/Book URL
// Produces a comprehensive AI explanation aligned with the Saudi curriculum
// (Never claims verbatim fetching from Kottby or invents page numbers)
app.post("/api/kottby/fetch-lesson", async (req, res) => {
  try {
    const {
      stage = "middle",
      grade = "الصف الثاني متوسط",
      subject = "الرياضيات",
      term = "الفصل الدراسي الثاني",
      division = "عام",
      gender = "boy",
      lessonTitle = "",
      customQuestion = "",
    } = req.body;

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
        systemInstruction: `أنت «البروفيسور المُعلّم» تقدّم شرح ذكاء اصطناعي مطوّلاً ومفصّلاً متوافقاً مع المنهج السعودي (وليس ملخصاً مختصراً أبداً). وسّع المراحل الخمس بخطوات فرعية واضحة وقدّم مثالين محلولين كاملين على الأقل وأخطاء شائعة وخلاصة ختامية. التزم بالأمانة العلمية: لا تدّعِ جلب النص حرفياً من كتبي، ولا تخترع أرقام صفحات، ولا تخترع رابطاً لمنصة مكتبتي.`,
        responseMimeType: "application/json",
        responseSchema: getProfessorResponseSchema(),
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");

    parsed.pageNumber = "";
    parsed.ktbbyReference = {
      sourceName: "منصة كتبي التعليمية • منصة مكتبتي",
      sourceUrl: exactOfficialKottbyUrl,
      officialBookTitle: `مقرر ${subject} - ${grade} - ${term}`,
      curriculumStandard: "شرح ذكاء اصطناعي متوافق مع المنهج السعودي",
      unitChapter: parsed.ktbbyReference?.unitChapter || parsed.unitChapter || "الوحدة الدراسية المقررة",
      lessonTitle: parsed.detectedTitle || lessonTitle || "درس المقرر",
      pageNumber: "",
      verifiedSummary: `هذا الشرح هو شرح ذكاء اصطناعي متوافق مع المنهج السعودي لدرس «${parsed.detectedTitle || lessonTitle}». يمكنك الرجوع إلى رابط المصدر الرسمي للصف/الكتاب في منصة كتبي التعليمية (www.kottby.net)، وكذلك منصة مكتبتي كمرجع ثانٍ.`,
      searchQuery: `${parsed.detectedTitle || lessonTitle} ${grade} ${subject} كتبي`,
    };

    return res.json({
      success: true,
      data: parsed,
      kottbyUrl: exactOfficialKottbyUrl,
    });
  } catch (error: any) {
    console.error("Error in /api/kottby/fetch-lesson:", error);
    const msg = String(error?.message || "");
    const is503 = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand") || error?.status === 503;
    return res.status(is503 ? 503 : 500).json({
      success: false,
      isServerBusy: is503,
      error: is503
        ? "خوادم معالجة المحتوى مشغولة حالياً، يرجى المحاولة بعد لحظات."
        : error.message || "حدث خطأ أثناء إعداد شرح الدرس.",
    });
  }
});

// Dedicated Image Analysis & OCR Endpoint - Fast OCR & Smart Metadata extraction
app.post("/api/professor/analyze-image", async (req, res) => {
  try {
    const { image, manualHints } = req.body;
    if (!image) {
      return res.status(400).json({ error: "يرجى تزويد صورة للصفحة للتعرف عليها." });
    }

    const ai = getGeminiClient();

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
أنت خبير تحليل وتصنيف صفحات المنهج السعودي لوزارة التعليم، مع توجيه الطالب إلى رابط المصدر الرسمي للصف/الكتاب في منصة كتبي التعليمية (https://www.kottby.net) وذكر منصة مكتبتي كمرجع ثانٍ بالاسم فقط (دون اختراع أي رابط).
مهمتك: التعرف التلقائي الدقيق على صورة الصفحة المرفوعة. لا تخمّن أي رقم صفحة أبداً — اترك pageNumber فارغاً "" ما لم يكن الرقم ظاهراً بوضوح في الصورة نفسها.

1. تحديد المرحلة الدراسية بدقة تامة:
   - 'elementary': المرحلة الابتدائية (الصفوف 1 إلى 6)
   - 'middle': المرحلة المتوسطة (الأول إلى الثالث متوسط)
   - 'high': المرحلة الثانوية (مسارات أو مشترك)

2. تحديد الصف الدراسي بدقة قطعية بدون أي خطأ أو خلط:
   - "الصف الأول الابتدائي"
   - "الصف الثاني الابتدائي"
   - "الصف الثالث الابتدائي"
   - "الصف الرابع الابتدائي"
   - "الصف الخامس الابتدائي"
   - "الصف السادس الابتدائي"
   - "الصف الأول متوسط"
   - "الصف الثاني متوسط"
   - "الصف الثالث متوسط"
   - "الصف الأول ثانوي (مسارات)"
   - "الصف الثاني ثانوي"
   - "الصف الثالث ثانوي"

⛔ قواعد التفريق الحاسم بين الصفوف المتتالية (ممنوع منعاً باتاً الخلط بين الصف الخامس والسادس أو غيرهما):
- الصف الخامس الابتدائي ≠ الصف السادس الابتدائي! لكل صف محتواه المستقل في منصة كتبي kottby.net.
- قواعد مادة اللغة الإنجليزية:
  * كتب We Can 3 (أو We Can 5): خاص بالصف الخامس الابتدائي حصراً.
  * كتب We Can 4 أو Top Goal 1 / Top Goal 2: خاص بالصف السادس الابتدائي حصراً.
  * كتب Super Goal 1: خاص بالصف الأول متوسط حصراً.
  * كتب Super Goal 2: خاص بالصف الثاني متوسط حصراً.
  * كتب Super Goal 3: خاص بالصف الثالث متوسط حصراً.
  * كتب Mega Goal: المرحلة الثانوية (مسارات).
- قواعد مادة الرياضيات:
  * الصف الخامس: القيمة المنزلية، الجمع والطرح، الضرب والقسمة، الكسور الاعتيادية، القواسم والمضاعفات، جمع الكسور وطرحها، المحيط والمساحة للمجسمات البسيطة.
  * الصف السادس: الأنماط العددية والدوال، العمليات على الكسور العشرية، ضرب وقسمة الكسور الاعتيادية، النسبة والتناسب، النسبة المئوية والاحتمالات، الزوايا والمضلعات، القياس الإحصائي (المتوسط الحسابي، الوسيط، المنوال).
- قواعد مادة العلوم:
  * الصف الخامس: ممالك المخلوقات والآباء والأبناء، العلاقات في الأنظمة البيئية والتغيرات، معالم الأرض والطقس، الفضاء، المركبات والتغيرات الكيميائية، الصوت والضوء.
  * الصف السادس: نظرية الخلية، الوراثة والصفات ومربعات بانيت، أجهزة جسم الحيوان والإنسان (الهضم، التنفس، الدوران)، السلاسل والشبكات والمحافظة على الموارد، نظام الأرض والشمس والقمر والكسوف والخسوف، الكهرباء والمغناطيسية والآلات البسيطة.
- قواعد مادة لغتي:
  * الصف الخامس (لغتي الجميلة): أخلاق وفضائل، البيئة والصحة، أجسامنا وصحتها، مخترعون ومكتشفون. الفاعل والمفعول به، المبتدأ والخبر بعلامات فرعية، الهمزة المتوسطة.
  * الصف السادس (لغتي الجميلة): قدوات ومثل عليا، الصيد والمحميات، الوعي الصحي والقرائي. الأفعال الخمسة، الأسماء الخمسة، كان وأخواتها، إن وأخواتها، جزم ونصب الفعل المضارع، اسم الفاعل واسم المفعول.
  * المرحلة المتوسطة: لغتي الخالدة (قيم، أعلام، وطن، تقنيات، نوادر، ثقافة).

3. تحديد المادة الدراسية الرسمية بدقة:
   (الرياضيات، العلوم، اللغة الإنجليزية، لغتي الجميلة، لغتي الخالدة، الكفايات اللغوية، الدراسات الاجتماعية، الدراسات الإسلامية، المهارات الرقمية، التفكير الناقد، الكيمياء، الفيزياء، الأحياء، علم البيئة، علوم الأرض والفضاء).

4. تحديد الفصل الدراسي:
   "الفصل الدراسي الأول" أو "الفصل الدراسي الثاني" أو "الفصل الدراسي الثالث".

5. صياغة نص التأكيد للمستخدم (confirmationMessage) بالضبط بصيغة:
   "تم تحديد [الصف] — [المادة] — [الفصل]"
   مثال: "تم تحديد الصف الخامس الابتدائي — اللغة الإنجليزية — الفصل الدراسي الأول"

6. توضيح التوافق المنهجي (kottbyMatchingEvidence):
   جملة صادقة توضّح أن التحليل تم بالذكاء الاصطناعي بناءً على ما يظهر في الصورة وهو متوافق مع المنهج السعودي، مع الإشارة إلى منصة كتبي (www.kottby.net) كرابط المصدر الرسمي للصف/الكتاب وإلى منصة مكتبتي كمرجع ثانٍ بالاسم فقط (دون ادعاء جلب النص حرفياً).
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
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            stageIdentified: { type: Type.STRING, description: "elementary | middle | high" },
            gradeIdentified: { type: Type.STRING, description: "اسم الصف بالعربية بدقة تامة" },
            divisionIdentified: { type: Type.STRING, description: "علمي | أدبي | عام | مسارات" },
            subjectIdentified: { type: Type.STRING, description: "اسم المادة بالعربية" },
            termIdentified: { type: Type.STRING, description: "الفصل الدراسي الأول | الفصل الدراسي الثاني | الفصل الدراسي الثالث" },
            detectedTitle: { type: Type.STRING, description: "عنوان الدرس" },
            pageNumber: { type: Type.STRING, description: "رقم الصفحة فقط إن كان ظاهراً بوضوح في الصورة، وإلا اتركه فارغاً" },
            extractedQuestion: { type: Type.STRING, description: "نص السؤال أو المسألة المستخرجة" },
            confidence: { type: Type.STRING, description: "نسبة الثقة التقديرية مثل 92%" },
            confirmationMessage: { type: Type.STRING, description: "صيغة: تم تحديد [الصف] — [المادة] — [الفصل]" },
            kottbyMatchingEvidence: { type: Type.STRING, description: "توضيح أن هذا تحليل ذكاء اصطناعي متوافق مع المنهج السعودي مع الإشارة إلى كتبي ومنصة مكتبتي" },
          },
          required: [
            "stageIdentified",
            "gradeIdentified",
            "subjectIdentified",
            "termIdentified",
            "detectedTitle",
            "extractedQuestion",
            "confirmationMessage",
          ],
        },
      },
    });

    const parsed = cleanAndParseJSON(response.text || "{}");
    parsed.suggestedKtbbyUrl = resolveOfficialKottbyUrl(
      parsed.gradeIdentified,
      parsed.detectedTitle,
      parsed.extractedQuestion
    );

    if (!parsed.confirmationMessage) {
      parsed.confirmationMessage = `تم تحديد ${parsed.gradeIdentified || "الصف الدراسي"} — ${parsed.subjectIdentified || "المادة"} — ${parsed.termIdentified || "الفصل الدراسي"}`;
    }

    return res.json({ success: true, data: parsed });
  } catch (err: any) {
    console.error("Error in analyze-image:", err);
    const msg = String(err?.message || "");
    const is503 = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("high demand") || err?.status === 503;
    return res.status(is503 ? 503 : 500).json({
      success: false,
      isServerBusy: is503,
      error: is503
        ? "النظام مشغول حالياً نظراً لارتفاع الضغط على الخوادم، يرجى المحاولة بعد قليل."
        : err.message || "حدث خطأ أثناء فحص وقراءة الصورة.",
    });
  }
});

// Dedicated Translation Endpoint to convert any Arabic explanation to English or vice versa
app.post("/api/professor/translate-explanation", async (req, res) => {
  try {
    const { explanation, targetLang = "en" } = req.body;
    if (!explanation) {
      return res.status(400).json({ error: "Explanation data is required." });
    }

    const ai = getGeminiClient();
    const prompt = `
Translate and adapt the following Saudi curriculum AI educational explanation into ${targetLang === "en" ? "English" : "Arabic"}.
Preserve ALL full details, sub-steps, rules, worked examples, common mistakes, and summary without shortening or summarizing anything.
Ensure clear pedagogical tone, accurate scientific/mathematical terminology, and a lively spoken audio script (audioScript).
Do not invent any page numbers or claim verbatim fetching from external websites.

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
    return res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error("Error in /api/professor/translate-explanation:", error);
    return res.status(500).json({ error: error.message });
  }
});

// Follow-up Q&A with the Professor ("اسأل البروفيسور")
app.post("/api/professor/ask", async (req, res) => {
  try {
    const {
      question,
      contextData, // context from previous explanation
      conversationHistory = [],
      stage = "middle",
      grade = "الثاني متوسط",
      subject = "math",
      gender = "boy",
    } = req.body;

    if (!question) {
      return res.status(400).json({ error: "يرجى كتابة سؤالك للبروفيسور." });
    }

    const ai = getGeminiClient();
    const genderSalutation = gender === "girl" ? "يا بنيتي الذكية" : "يا بني البطل";

    const systemPrompt = `
أنت «البروفيسور المُعلّم» — المعلم الذكي الشخصي للطالب (${genderSalutation}) في سياق المنهج السعودي.
المرحلة: ${stage} — الصف: ${grade} — المادة: ${subject}.
السياق الكامل للدرس والشرح الحالي المعروض للطالب:
${JSON.stringify(contextData || {})}

قواعد الإجابة في المحادثة الذكية «اسأل البروفيسور»:
- ابقَ مرتبطاً ارتباطاً مباشراً بالدرس الحالي والسؤال الموضح في السياق أعلاه، وفي إطار المنهج السعودي.
- أجب ببساطة ودفء وصبر وبأسلوب مشجع مناسب لعمر الطالب، واشرح خطوة بخطوة مع خطوات فرعية واضحة وأمثلة إضافية محلولة إن لزم الأمر.
- إن طلب الطالب تبسيطاً أكثر، استخدم تشبيهات يومية وقصصية قريبة من حياته.
- إن طلب طريقة حل بديلة أو أسرع أو التحقق من خطوة محددة، وضّحها خطوة بخطوة بالتفصيل.
- إن كان السؤال عن قاعدة إنجليزية أو مصطلح علمي أو إعراب، وضّحه كاملاً بأمثلة تطبيقية.
- التزم بالأمانة العلمية: هذا شرح ذكاء اصطناعي متوافق مع المنهج السعودي، فلا تدّعِ جلب النص حرفياً من كتبي ولا تخترع أرقام صفحات.
- استخدم التنسيق العربي الواضح والأنيق (عناوين قصيرة، نقاط، خطوات مرقّمة، وأمثلة واضحة).
`;

    const formattedHistory = conversationHistory.map((item: any) => ({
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

    return res.json({
      success: true,
      answer: response.text,
    });
  } catch (error: any) {
    console.error("Error in /api/professor/ask:", error);
    return res.status(500).json({
      error: error.message || "حدث خطأ أثناء إجابة البروفيسور.",
    });
  }
});

// Interactive Quiz Generation on the current concept
app.post("/api/professor/generate-quiz", async (req, res) => {
  try {
    const { topic, context, grade, subject, count = 3 } = req.body;
    const ai = getGeminiClient();

    const systemPrompt = `
أنت «البروفيسور المُعلّم» المتخصص في صياغة تدريبات ذكاء اصطناعي متوافقة مع المنهج السعودي ومهارات نافس والقدرات والتحصيلي.
قم بإنشاء اختبار قصير وتفاعلي مكون من ${count} أسئلة اختيار من متعدد بناءً على موضوع: "${topic || "المفهوم الحالي"}"
السياق: ${JSON.stringify(context || {})}
المادة: ${subject} — الصف: ${grade}.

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
    return res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error("Error in /api/professor/generate-quiz:", error);
    return res.status(500).json({
      error: error.message || "حدث خطأ أثناء إنشاء الاختبار.",
    });
  }
});

// Flashcards & Summary generation
app.post("/api/professor/flashcards", async (req, res) => {
  try {
    const { topic, context, subject } = req.body;
    const ai = getGeminiClient();

    const response = await generateContentWithResilience(ai, {
      preferredModel: "gemini-3.1-flash-lite",
      contents: `أنشئ 4 بطاقات تعليمية ذكية (Flashcards) للمراجعة السريعة لموضوع: ${topic}. السياق: ${JSON.stringify(context || {})}`,
      config: {
        systemInstruction: "أنت البروفيسور المعلم. أنشئ بطاقات مراجعة تعليمية شاملة ومبسطة متوافقة مع المنهج السعودي، مع شرح واضح في ظهر كل بطاقة ومثال قصير عند الحاجة. لا تخترع أرقام صفحات.",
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
    return res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error("Error in /api/professor/flashcards:", error);
    return res.status(500).json({ error: error.message });
  }
});

// Setup Vite middleware or static serving
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const cwdDist = path.join(process.cwd(), "dist");
    const dirDist = path.join(__dirname, "dist");
    const selfDist = __dirname;

    let distPath = cwdDist;
    if (fs.existsSync(path.join(cwdDist, "index.html"))) {
      distPath = cwdDist;
    } else if (fs.existsSync(path.join(dirDist, "index.html"))) {
      distPath = dirDist;
    } else if (fs.existsSync(path.join(selfDist, "index.html"))) {
      distPath = selfDist;
    }

    app.use(
      express.static(distPath, {
        maxAge: "1d",
        immutable: false,
        index: "index.html",
      })
    );

    app.get("*", (_req, res) => {
      const indexPath = path.join(distPath, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(200).send("<!DOCTYPE html><html><head><title>البروفيسور المُعلّم</title></head><body><h1>البروفيسور المُعلّم</h1><p>جارٍ تجهيز التطبيق...</p></body></html>");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🎓 خادم «البروفيسور المُعلّم» يعمل بنجاح على المنفذ http://localhost:${PORT}`);
  });
}

setupVite().catch((err) => {
  console.error("Failed to start server:", err);
});
