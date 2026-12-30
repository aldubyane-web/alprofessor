import React, { useState, useRef, useMemo } from 'react';
import {
  Camera,
  Upload,
  Send,
  Trash2,
  Mic,
  MicOff,
  Sparkles,
  CheckCircle2,
  RotateCw,
  Wand2,
  ScanBarcode,
  Info,
  X,
  ExternalLink,
  Smartphone,
} from 'lucide-react';
import { BarcodeScanner } from './BarcodeScanner';
import { StageKey, ExtractedImageMetadata, IenScanInfo } from '../types';
import { lookupIenLesson, IenLessonLookupResult } from '../services/geminiService';
import { verifyIenTitleOnYouTube } from '../services/youtubeService';
import { findIenBookLessonAsync, applyIenBookEntryToInfo } from '../utils/ienBookIndex';
import {
  STAGES_CONFIG,
  GRADES_LIST,
  SUBJECTS_LIST,
  getKottbyLessonsForSelection,
} from '../data/curriculumData';
import { rotateImage, autoEnhanceImage, downscaleImageForUpload } from '../utils/imageProcess';
import {
  isIenUrl,
  parseIenLessonCode,
  composeIenLessonQuery,
  arabicOrdinal,
  gradeLabelAr,
  semesterLabelAr,
  buildIenVerifiedLine,
  extractYouTubeVideoId,
  buildIenYoutubeSearchUrl,
  isAndroidDevice,
  openIenLessonInApp,
  IenLessonInfo,
} from '../utils/ienCode';

// Clean one URL segment / param value into a readable lesson query, or return
// null when it looks like an opaque id (digits only, long hex, generic word).
const cleanCodeSegment = (segment: string): string | null => {
  let s = segment.replace(/\.[a-z0-9]{2,5}$/i, '');
  s = s.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 3) return null;
  if (!/[\p{L}]/u.test(s)) return null;
  if (/^[a-f0-9\s]{16,}$/i.test(s)) return null;
  if (
    /^(index|default|home|page|view|lesson|lessons|unit|book|books|content|item|details|ar|en|sa|edu)$/i.test(s)
  ) {
    return null;
  }
  return s;
};

// Turn a scanned barcode / QR payload into a lesson search query.
// - Plain readable text → used as-is.
// - URL → first readable query param (lesson/title/name/...) or path segment.
// - Opaque payload (bare numbers, unparseable ids) → null.
const extractLessonQueryFromCode = (raw: string): string | null => {
  const text = (raw || '').trim();
  if (!text) return null;

  if (!/^https?:\/\//i.test(text)) {
    return /[\p{L}]/u.test(text) ? text : null;
  }

  try {
    const url = new URL(text);
    const paramKeys = ['lesson', 'title', 'name', 'q', 'query', 'text', 'search', 'subject', 'unit', 'chapter'];
    for (const key of paramKeys) {
      const value = url.searchParams.get(key);
      if (value) {
        const cleaned = cleanCodeSegment(value);
        if (cleaned) return cleaned;
      }
    }
    const segments = url.pathname
      .split('/')
      .map((seg) => {
        try {
          return decodeURIComponent(seg);
        } catch {
          return seg;
        }
      })
      .filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i--) {
      const cleaned = cleanCodeSegment(segments[i]);
      if (cleaned) return cleaned;
    }
    return null;
  } catch {
    return null;
  }
};

interface QuestionInputSectionProps {
  stage: StageKey;
  grade: string;
  subject: string;
  term?: string;
  division?: string;
  explanationMode: string;
  onSelectStage: (stage: StageKey) => void;
  onSelectGrade: (grade: string) => void;
  onSelectSubject: (subjectId: string) => void;
  onSubmit: (data: {
    image?: string;
    text?: string;
    mode: string;
    metadata?: ExtractedImageMetadata;
    isManualConfirmed?: boolean;
    ienScan?: IenScanInfo;
  }) => void;
  isLoading: boolean;
}

export const QuestionInputSection: React.FC<QuestionInputSectionProps> = ({
  stage,
  grade,
  subject,
  term = 'الفصل الدراسي الثاني',
  division = 'عام',
  explanationMode,
  onSelectStage,
  onSelectGrade,
  onSelectSubject,
  onSubmit,
  isLoading,
}) => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState<string>('');
  const [isRecording, setIsRecording] = useState<boolean>(false);

  // OCR Metadata state (kept for the manual text flow; the photo flow now
  // goes straight to the explanation in a single AI call)
  const [extractedMetadata, setExtractedMetadata] = useState<ExtractedImageMetadata | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [scanSuccess, setScanSuccess] = useState<string | null>(null);
  const [scannedIenUrl, setScannedIenUrl] = useState<string | null>(null);
  const [isIenLookupRunning, setIsIenLookupRunning] = useState<boolean>(false);
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  // Resolve consistent lists strictly for the active stage
  const availableGrades = useMemo(
    () => GRADES_LIST.filter((g) => g.stage === stage),
    [stage]
  );

  const availableSubjects = useMemo(
    () => SUBJECTS_LIST.filter((s) => s.stages.includes(stage)),
    [stage]
  );

  const activeSubjectId = useMemo(() => {
    const match = SUBJECTS_LIST.find((s) => s.id === subject || s.name === subject);
    if (match && match.stages.includes(stage)) return match.id;
    return availableSubjects[0]?.id || 'math';
  }, [subject, stage, availableSubjects]);

  // Suggested lesson chips strictly matching the selected (stage, subject)
  const suggestedLessons = useMemo(
    () => getKottbyLessonsForSelection(stage, activeSubjectId),
    [stage, activeSubjectId]
  );

  const resolveSubjectName = (subj: string): string => {
    const match = SUBJECTS_LIST.find((s) => s.id === subj || s.name === subj);
    return match ? match.name : subj;
  };

  // Clear lesson input and recognition metadata immediately when the track changes
  const resetLessonAndSuggestions = () => {
    setQuestionText('');
    setExtractedMetadata(null);
    setImagePreview(null);
    setScanNotice(null);
    setScanSuccess(null);
    stopCamera();
  };

  const handleStageSelect = (newStage: StageKey) => {
    resetLessonAndSuggestions();
    onSelectStage(newStage);
    const firstGrade = GRADES_LIST.find((g) => g.stage === newStage);
    if (firstGrade) {
      onSelectGrade(firstGrade.name);
    }
    const matchingSubject = SUBJECTS_LIST.find(
      (s) => (s.id === activeSubjectId || s.name === subject) && s.stages.includes(newStage)
    );
    if (matchingSubject) {
      onSelectSubject(matchingSubject.id);
    } else {
      const firstSubj = SUBJECTS_LIST.find((s) => s.stages.includes(newStage));
      if (firstSubj) onSelectSubject(firstSubj.id);
    }
  };

  const handleGradeSelect = (newGrade: string) => {
    resetLessonAndSuggestions();
    const matched = GRADES_LIST.find((g) => g.name === newGrade);
    if (matched && matched.stage !== stage) {
      onSelectStage(matched.stage);
    }
    onSelectGrade(newGrade);
  };

  const handleSubjectSelect = (newSubjectId: string) => {
    resetLessonAndSuggestions();
    onSelectSubject(newSubjectId);
  };

  // Photo flow: the photo is submitted as-is; App first runs the dedicated
  // identification step (analyzeImage) that reads the lesson from the page
  // itself — subject, stage, grade, series, unit, title — then runs ONE
  // explanation locked to that identification. (An earlier merged single
  // call let one result split across two subjects/grades; exactness of
  // identification wins over the saved seconds.)
  const submitPhotoForExplanation = (imgData: string) => {
    onSubmit({
      image: imgData,
      text: questionText.trim() || undefined,
      mode: explanationMode,
      isManualConfirmed: false,
    });
  };

  // Handle file upload: downscale first (fast upload + fast model response),
  // then send the photo straight to the single identify+explain call.
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const result = event.target?.result as string;
        const downscaled = await downscaleImageForUpload(result);
        setImagePreview(downscaled);
        submitPhotoForExplanation(downscaled);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // Rotate photo 90 degrees
  const handleRotateImage = async () => {
    if (!imagePreview) return;
    try {
      const rotated = await rotateImage(imagePreview, 90);
      setImagePreview(rotated);
    } catch (e) {
      console.warn(e);
    }
  };

  // Enhance image contrast & clarity automatically
  const handleEnhanceImage = async () => {
    if (!imagePreview) return;
    try {
      const enhanced = await autoEnhanceImage(imagePreview);
      setImagePreview(enhanced);
    } catch (e) {
      console.warn(e);
    }
  };

  // Start real Camera
  const startCamera = async () => {
    try {
      setIsCameraOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn('Camera access error:', err);
      fileInputRef.current?.click();
      setIsCameraOpen(false);
    }
  };

  // Snap photo from camera: capture already downscaled (max 1280px, JPEG
  // 0.82) so it uploads fast, then send it straight to the single
  // identify+explain call.
  const capturePhoto = () => {
    if (videoRef.current) {
      const srcW = videoRef.current.videoWidth || 640;
      const srcH = videoRef.current.videoHeight || 480;
      const maxDim = 1280;
      let width = srcW;
      let height = srcH;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        setImagePreview(dataUrl);
        stopCamera();
        submitPhotoForExplanation(dataUrl);
      }
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setIsCameraOpen(false);
  };

  // Voice dictation (Web Speech Recognition if available)
  const toggleSpeechRecognition = () => {
    if (isRecording) {
      setIsRecording(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('التعرف على الصوت غير مدعوم في متصفحك الحالي، يمكنك كتابة السؤال مباشرة.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'ar-SA';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsRecording(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setQuestionText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsRecording(false);
      };
      recognition.onerror = () => setIsRecording(false);
      recognition.onend = () => setIsRecording(false);

      recognition.start();
    } catch (err) {
      console.error(err);
      setIsRecording(false);
    }
  };

  // Handle Form Submit. Callers may pass an explicit metadata override
  // (e.g. an IEN barcode parse); App treats metadata grade/subject/stage/term
  // as the authoritative constraints for the explanation prompt.
  const handleFormSubmit = (
    e?: React.FormEvent,
    overrideText?: string,
    overrideMetadata?: ExtractedImageMetadata | null,
    overrideIenScan?: IenScanInfo | null
  ) => {
    if (e) e.preventDefault();
    const finalText = (overrideText !== undefined ? overrideText : questionText).trim();
    if (!imagePreview && !finalText) return;

    const effectiveMetadata =
      overrideMetadata !== undefined ? overrideMetadata : extractedMetadata;

    onSubmit({
      image: imagePreview || undefined,
      text: finalText || undefined,
      mode: explanationMode,
      metadata: effectiveMetadata || undefined,
      isManualConfirmed: effectiveMetadata?.isManuallyEdited || false,
      ienScan: overrideIenScan || undefined,
    });
  };

  const handleChipClick = (lessonTitle: string) => {
    setQuestionText(lessonTitle);
    handleFormSubmit(undefined, lessonTitle);
  };

  // Build the authoritative metadata override for an IEN barcode parse:
  // resolve the code's grade to a real app grade entry (K05 → الصف الخامس
  // الابتدائي, K08 → الصف الثاني متوسط, ...) and its subject to an app
  // subject id valid for that stage. Returns null when neither resolves —
  // the composed query text still carries the full lesson identity.
  const buildIenMetadata = (
    info: IenLessonInfo,
    query: string
  ): ExtractedImageMetadata | null => {
    let gradeEntry: (typeof GRADES_LIST)[number] | undefined;
    if (info.gradeNumber !== null) {
      const derivedStage: StageKey =
        info.gradeNumber <= 6 ? 'elementary' : info.gradeNumber <= 9 ? 'middle' : 'high';
      const withinStage =
        info.gradeNumber <= 6
          ? info.gradeNumber
          : info.gradeNumber <= 9
            ? info.gradeNumber - 6
            : info.gradeNumber - 9;
      const ordinal = arabicOrdinal(withinStage, 'm');
      gradeEntry = GRADES_LIST.find(
        (g) => g.stage === derivedStage && g.name.includes(ordinal)
      );
    }
    const effectiveStage: StageKey = gradeEntry?.stage ?? stage;
    const subjectEntry = info.subjectAppId
      ? SUBJECTS_LIST.find(
          (s) => s.id === info.subjectAppId && s.stages.includes(effectiveStage)
        )
      : undefined;
    if (!gradeEntry && !subjectEntry) return null;
    return {
      stage: effectiveStage,
      grade: gradeEntry?.name ?? grade,
      division,
      subject: subjectEntry?.id ?? subject,
      term: info.semester !== null ? semesterLabelAr(info.semester) : term,
      unitNumber: info.unit !== null ? String(info.unit) : undefined,
      detectedTitle: query,
      isManuallyEdited: false,
    };
  };

  // IEN (عين) scan flow. The printed code holds only coordinates (subject /
  // unit / chapter / lesson numbers), never the lesson title — explaining
  // from coordinates alone made the model guess a DIFFERENT lesson. So:
  // 1) show the coordinates recognition immediately, marked as "verifying";
  // 2) run ONE YouTube Data API lookup (~12s cap, failure-proof) for the
  //    official «عين دروس» video of this lesson — its title also verifies
  //    the real lesson name when parseable (the earlier Gemini-grounding
  //    design died on a permanently exhausted grounding quota);
  // 3) explain the FOUND title when verified (coordinates kept as
  //    supporting context). When NOT verified, NEVER explain from the
  //    coordinates — that is exactly what made the model teach the wrong
  //    lesson. Submit nothing; show the recognized coordinates in a
  //    persistent notice and ask for a photo of the lesson's first page,
  //    whose printed title the photo flow reads accurately.
  // On the verified path the scanned URL + outcome travel with the submit
  // as `ienScan`, so the official lesson link and video stay attached to
  // the result board.
  const handleIenScan = async (scannedUrl: string, info: IenLessonInfo) => {
    const fallbackSubjectName = resolveSubjectName(subject);
    const coordinates = composeIenLessonQuery(info);
    const gradeLbl = gradeLabelAr(info.gradeNumber);
    const semLbl = semesterLabelAr(info.semester);
    const extras: string[] = [gradeLbl, semLbl];
    const codeSubjectDiffers =
      info.subjectName !== null &&
      info.subjectAppId !== activeSubjectId &&
      fallbackSubjectName !== info.subjectName;

    setScanNotice(null);
    setScannedIenUrl(scannedUrl);
    setScanSuccess(
      `تم التعرّف من الباركود: ${coordinates} (${gradeLbl}، ${semLbl}) — جارٍ التحقق من عنوان الدرس الرسمي…`
    );
    setIsIenLookupRunning(true);

    const bookEntry = await findIenBookLessonAsync(scannedUrl);
    const effectiveInfo = bookEntry ? applyIenBookEntryToInfo(info, bookEntry) : info;
    const effectiveCoordinates = composeIenLessonQuery(effectiveInfo);
    const effectiveGradeLbl = gradeLabelAr(effectiveInfo.gradeNumber);
    const effectiveSemLbl = semesterLabelAr(effectiveInfo.semester);
    const effectiveExtras: string[] = [effectiveGradeLbl, effectiveSemLbl];
    const effectiveSubjectName = effectiveInfo.subjectName || effectiveInfo.subjectCode;
    const effectiveCodeSubjectDiffers =
      effectiveInfo.subjectName !== null &&
      effectiveInfo.subjectAppId !== activeSubjectId &&
      fallbackSubjectName !== effectiveInfo.subjectName;

    let lookup: IenLessonLookupResult | null = null;
    if (bookEntry) {
      let ytVideoUrl: string | null = null;
      let ytOfficial = false;
      try {
        const yt = await verifyIenTitleOnYouTube(
          bookEntry.printed_title,
          effectiveGradeLbl,
          effectiveInfo.gradeNumber,
          effectiveSubjectName,
          {},
          {
            unit: effectiveInfo.unit,
            chapter: effectiveInfo.chapter,
            lesson: effectiveInfo.lesson,
            requireCoords: false,
          }
        );
        if (yt) {
          ytVideoUrl = yt.youtubeUrl;
          ytOfficial = yt.officialChannel;
        }
      } catch {
        ytVideoUrl = null;
        ytOfficial = false;
      }
      lookup = {
        title: bookEntry.printed_title,
        titleVerified: true,
        youtubeUrl: ytVideoUrl,
        officialChannel: ytOfficial,
      };
    } else {
      try {
        lookup = await lookupIenLesson({
          scannedUrl,
          coordinatesText: coordinates,
          subjectName: info.subjectName || info.subjectCode,
          gradeLabel: gradeLbl,
          semesterLabel: semLbl,
          code: info.code,
          gradeNumber: info.gradeNumber,
          unit: info.unit,
          chapter: info.chapter,
          lesson: info.lesson,
        });
      } catch {
        lookup = null;
      }
    }
    setIsIenLookupRunning(false);

    const isVerified = Boolean(lookup?.title && lookup?.titleVerified);
    const verifiedTitle = isVerified ? lookup!.title! : null;
    const youtubeVideoId =
      isVerified && lookup?.youtubeUrl
        ? extractYouTubeVideoId(lookup.youtubeUrl)
        : null;
    const ienScan: IenScanInfo = {
      scannedUrl,
      code: effectiveInfo.code,
      subjectName: effectiveSubjectName,
      gradeLabel: effectiveGradeLbl,
      semesterLabel: effectiveSemLbl,
      coordinatesText: effectiveCoordinates,
      officialTitle: verifiedTitle || undefined,
      titleVerified: isVerified,
      youtubeUrl: youtubeVideoId && lookup?.youtubeUrl ? lookup.youtubeUrl : undefined,
      youtubeVideoId: youtubeVideoId || undefined,
      officialVideo: youtubeVideoId ? !!lookup?.officialChannel : undefined,
      youtubeSearchUrl: buildIenYoutubeSearchUrl({
        title: verifiedTitle,
        subjectName: effectiveSubjectName,
        gradeLabel: effectiveGradeLbl,
        coordinatesText: effectiveCoordinates,
      }),
    };

    if (verifiedTitle) {
      let line = buildIenVerifiedLine(verifiedTitle, effectiveInfo, undefined, effectiveExtras);
      if (effectiveCodeSubjectDiffers) line += ' — المادة مأخوذة من الباركود';
      const submitText = `${verifiedTitle} (${effectiveCoordinates}، ${effectiveGradeLbl}، ${effectiveSemLbl})`;
      const metadata = buildIenMetadata(effectiveInfo, verifiedTitle);
      if (metadata && bookEntry?.start_page) {
        metadata.pageNumber = String(bookEntry.start_page);
      }
      setScanSuccess(line);
      setQuestionText(submitText);
      handleFormSubmit(undefined, submitText, metadata, ienScan);
      return;
    }

    // Dual-source verification did not confirm an official title — submit nothing,
    // keep the exact coordinates decoded from the URL, and request a photo of the
    // lesson's first page.
    const resolved = buildIenMetadata(info, coordinates);
    if (resolved) {
      if (resolved.stage !== stage) onSelectStage(resolved.stage);
      if (resolved.grade !== grade) onSelectGrade(resolved.grade);
      if (info.subjectAppId && resolved.subject !== subject && resolved.subject !== activeSubjectId) {
        onSelectSubject(resolved.subject);
      }
    }
    setScanSuccess(null);
    setQuestionText('');
    setScanNotice(
      `تم تحليل رابط عين (${coordinates} — ${gradeLbl}، ${semLbl})، لكن لم يُتحقَّق من عنوان الدرس الرسمي من المصدرين معًا. عشان أشرح لك الدرس الصحيح بدقة، صوّر أول صفحة من الدرس (عنوان الدرس مطبوع عليها) من أزرار التصوير/الرفع تحت 👇`
    );
  };

  // Barcode / QR scanned from the printed textbook: identify the lesson and
  // explain it right away through the same submit path as the lesson chips.
  const handleBarcodeScanned = (rawText: string) => {
    setIsScannerOpen(false);
    const raw = (rawText || '').trim();
    if (!raw) return;

    // Saudi «عين» (IEN) lesson QR: parse strictly from the URL positionally.
    const ien = parseIenLessonCode(raw);
    if (ien) {
      void handleIenScan(raw, ien);
      return;
    }

    // Explicit parse failure for any ien.edu.sa URL that does not match the
    // strict pattern — never guess coordinates or fall back to generic parsing.
    if (isIenUrl(raw)) {
      setScanSuccess(null);
      setScannedIenUrl(null);
      setQuestionText('');
      setScanNotice(
        'تعذّر تحليل رابط منصة عين لأن صيغته لا تطابق نمط رمز الدرس المعتمد (K{الصف}-SM{الفصل الدراسي}-{المادة}-CH{الفصل}-L{الدرس}). يرجى تصوير أول صفحة من الدرس (عنوان الدرس مطبوع عليها) من أزرار التصوير/الرفع تحت 👇'
      );
      return;
    }

    setScannedIenUrl(null);
    const lessonQuery = extractLessonQueryFromCode(raw);
    if (lessonQuery) {
      setScanNotice(null);
      setScanSuccess(null);
      setQuestionText(lessonQuery);
      handleFormSubmit(undefined, lessonQuery);
    } else {
      // Code was read but holds no readable lesson name (e.g. an opaque link).
      setScanSuccess(null);
      setQuestionText(raw);
      setScanNotice(
        'تمت قراءة الباركود بنجاح، لكن لم نتمكّن من تحديد اسم الدرس منه تلقائيًا. يمكنك الضغط على «اشرح الدرس»، أو تصوير صفحة الدرس من كتابك ليتعرّف عليها البروفيسور.'
      );
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#BAE6FD] shadow-sm p-4 sm:p-6 space-y-5 max-w-3xl mx-auto">
      {/* (1) Single compact row: Stage, Grade, Subject */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <select
          id="select_stage_home"
          aria-label="المرحلة الدراسية"
          value={stage}
          onChange={(e) => handleStageSelect(e.target.value as StageKey)}
          className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] cursor-pointer"
        >
          {(Object.keys(STAGES_CONFIG) as StageKey[]).map((key) => (
            <option key={key} value={key}>
              {STAGES_CONFIG[key].name}
            </option>
          ))}
        </select>

        <select
          id="select_grade_home"
          aria-label="الصف الدراسي"
          value={availableGrades.some((g) => g.name === grade) ? grade : availableGrades[0]?.name || grade}
          onChange={(e) => handleGradeSelect(e.target.value)}
          className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] cursor-pointer"
        >
          {availableGrades.map((g) => (
            <option key={g.id} value={g.name}>
              {g.name}
            </option>
          ))}
        </select>

        <select
          id="select_subject_home"
          aria-label="المادة الدراسية"
          value={activeSubjectId}
          onChange={(e) => handleSubjectSelect(e.target.value)}
          className="w-full bg-[#F5F3FF] border border-[#DDD6FE] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#5B21B6] focus:outline-hidden focus:ring-2 focus:ring-[#8B5CF6] cursor-pointer"
        >
          {availableSubjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Hidden file input for photo upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />

      {/* (2) One big clear photo button (or active camera / preview) */}
      {isCameraOpen ? (
        <div className="relative rounded-2xl overflow-hidden bg-[#0F2A43] aspect-video max-h-80 mx-auto flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3 z-10">
            <button
              type="button"
              onClick={capturePhoto}
              className="px-5 py-2.5 bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] hover:from-[#0284C7] hover:to-[#7C3AED] text-white font-bold rounded-xl shadow-lg active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              التقاط الصورة الآن
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="px-4 py-2.5 bg-[#0F2A43]/80 hover:bg-[#0F2A43] text-white font-bold rounded-xl backdrop-blur cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      ) : !imagePreview ? (
        <div className="space-y-2 text-center">
          <button
            type="button"
            id="btn_take_photo"
            onClick={startCamera}
            className="w-full flex flex-col items-center justify-center gap-2.5 py-7 px-6 rounded-3xl bg-gradient-to-l from-[#0284C7] via-[#0EA5E9] to-[#8B5CF6] hover:from-[#0369A1] hover:to-[#7C3AED] text-white shadow-md hover:shadow-lg transition-all active:scale-[0.99] cursor-pointer"
          >
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Camera className="w-8 h-8 text-[#FACC15]" />
            </div>
            <span className="text-lg sm:text-xl font-black font-['Readex_Pro',sans-serif]">
              صوّر صفحة من كتابك
            </span>
          </button>
          <button
            type="button"
            id="btn_upload_image"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] hover:text-[#7C3AED] cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>أو اختر صورة من الجهاز</span>
          </button>
          <div className="pt-1.5">
            <button
              type="button"
              id="btn_scan_barcode"
              onClick={() => setIsScannerOpen(true)}
              disabled={isLoading || isIenLookupRunning}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl border-2 border-dashed border-[#0EA5E9] bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0284C7] text-sm font-black transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <ScanBarcode className="w-5 h-5" />
              <span>امسح باركود الدرس</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-3 flex flex-col sm:flex-row items-center gap-3">
            <div className="w-full sm:w-40 h-36 rounded-xl overflow-hidden bg-[#0F2A43] border border-[#BAE6FD] shrink-0 relative flex items-center justify-center">
              <img
                src={imagePreview}
                alt="صورة الصفحة"
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setImagePreview(null);
                  setExtractedMetadata(null);
                }}
                className="absolute top-2 left-2 p-1.5 bg-[#FF7A59] hover:bg-red-600 text-white rounded-lg shadow-sm transition-all cursor-pointer"
                title="حذف الصورة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 flex items-center gap-2 flex-wrap justify-center sm:justify-start">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#065F46] bg-[#ECFDF5] px-2.5 py-1 rounded-full border border-[#A7F3D0]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                تم تحميل الصورة
              </span>

              <button
                type="button"
                onClick={handleEnhanceImage}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F2A43] bg-white hover:bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-lg transition-all cursor-pointer shadow-2xs"
              >
                <Wand2 className="w-3 h-3 text-[#F59E0B]" />
                <span>تحسين</span>
              </button>

              <button
                type="button"
                onClick={handleRotateImage}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F2A43] bg-white hover:bg-[#E0F2FE] border border-[#BAE6FD] px-2.5 py-1 rounded-lg transition-all cursor-pointer shadow-2xs"
              >
                <RotateCw className="w-3 h-3 text-[#0284C7]" />
                <span>تدوير</span>
              </button>
            </div>
          </div>

          {isLoading && (
            <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-4 text-center space-y-2">
              <div className="w-7 h-7 border-3 border-[#0EA5E9] border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs sm:text-sm font-bold text-[#0F2A43]">
                جارٍ قراءة الصورة وتحديد الدرس… والبروفيسور يكتب الشرح الآن بالأسفل
              </p>
            </div>
          )}
        </div>
      )}

      {/* Recognition line after a successful IEN (عين) barcode parse */}
      {scanSuccess && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl px-4 py-3 flex items-start gap-2">
          <CheckCircle2 className="w-4.5 h-4.5 text-[#059669] shrink-0 mt-0.5" />
          <p className="flex-1 text-xs sm:text-sm font-bold text-[#065F46] leading-relaxed">
            {scanSuccess}
          </p>
          <button
            type="button"
            onClick={() => setScanSuccess(null)}
            className="p-1 rounded-lg hover:bg-[#A7F3D0]/60 text-[#065F46] cursor-pointer shrink-0"
            aria-label="إغلاق رسالة التعرّف"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Notice after a barcode scan that carried no readable lesson name */}
      {scanNotice && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-4 py-3 space-y-2.5">
          <div className="flex items-start gap-2">
            <Info className="w-4.5 h-4.5 text-[#D97706] shrink-0 mt-0.5" />
            <p className="flex-1 text-xs sm:text-sm font-bold text-[#92400E] leading-relaxed">
              {scanNotice}
            </p>
            <button
              type="button"
              onClick={() => {
                setScanNotice(null);
                setScannedIenUrl(null);
              }}
              className="p-1 rounded-lg hover:bg-[#FDE68A]/60 text-[#92400E] cursor-pointer shrink-0"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {scannedIenUrl && (
            <div className="flex flex-wrap gap-2 pr-6">
              <a
                href={scannedIenUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:from-[#B45309] hover:to-[#D97706] text-white text-sm font-black shadow-sm transition-all active:scale-95"
              >
                <ExternalLink className="w-4 h-4" />
                افتح الدرس في منصة عين
              </a>
              <a
                href={scannedIenUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isAndroidDevice()) {
                    e.preventDefault();
                    openIenLessonInApp(scannedIenUrl);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-sm font-black shadow-sm transition-all active:scale-95"
              >
                <Smartphone className="w-4 h-4" />
                افتح الدرس في تطبيق عين
              </a>
            </div>
          )}
        </div>
      )}

      {/* (3) Single text field for lesson name / question */}
      <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <input
            type="text"
            id="input_question_text"
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="اكتب اسم الدرس أو السؤال..."
            className="w-full bg-[#F0F9FF]/70 border border-[#BAE6FD] rounded-2xl pr-4 pl-11 py-3 text-sm font-medium text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] focus:bg-white transition-all placeholder:text-[#64748B]"
          />
          <button
            type="button"
            onClick={toggleSpeechRecognition}
            className={`absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-xl transition-all cursor-pointer ${
              isRecording
                ? 'bg-[#FF7A59] text-white animate-pulse'
                : 'bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0284C7]'
            }`}
            title="التحدث صوتياً"
          >
            {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        </div>

        <button
          type="submit"
          id="btn_submit_to_professor"
          disabled={isLoading || (!imagePreview && !questionText.trim())}
          className={`px-6 py-3 rounded-2xl text-sm font-bold text-white transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer shrink-0 ${
            isLoading || (!imagePreview && !questionText.trim())
              ? 'bg-[#CBD5E1] cursor-not-allowed text-[#64748B]'
              : 'bg-gradient-to-l from-[#10B981] to-[#0EA5E9] hover:from-[#059669] hover:to-[#0284C7] shadow-sm hover:shadow-md'
          }`}
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>جاري الشرح...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              <span>اشرح الدرس</span>
              <Send className="w-4 h-4 transform rotate-180" />
            </>
          )}
        </button>
      </form>

      {/* (4) Suggested lessons for the selected track as small chips */}
      {suggestedLessons.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {suggestedLessons.map((lesson) => (
            <button
              key={lesson.id}
              type="button"
              onClick={() => handleChipClick(lesson.title)}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] hover:border-[#0EA5E9] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            >
              {lesson.title}
            </button>
          ))}
        </div>
      )}

      {/* Barcode / QR scanner overlay (textbook lesson codes) */}
      {isScannerOpen && (
        <BarcodeScanner
          onResult={handleBarcodeScanned}
          onClose={() => setIsScannerOpen(false)}
        />
      )}
    </div>
  );
};
