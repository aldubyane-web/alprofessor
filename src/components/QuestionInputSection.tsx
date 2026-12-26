import React, { useState, useRef, useMemo } from 'react';
import { analyzeImage } from '../services/geminiService';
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
} from 'lucide-react';
import { BarcodeScanner } from './BarcodeScanner';
import { StageKey, ExtractedImageMetadata } from '../types';
import {
  STAGES_CONFIG,
  GRADES_LIST,
  SUBJECTS_LIST,
  getKottbyLessonsForSelection,
} from '../data/curriculumData';
import { rotateImage, autoEnhanceImage } from '../utils/imageProcess';
import { MetadataReviewCard } from './MetadataReviewCard';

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

  // OCR Metadata state
  const [extractedMetadata, setExtractedMetadata] = useState<ExtractedImageMetadata | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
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

  // Trigger fast OCR image analysis (student's pre-selection is the primary source of truth)
  const runImageAnalysis = async (imgData: string) => {
    setIsAnalyzingImage(true);
    const selectedSubjectName = resolveSubjectName(activeSubjectId);

    try {
      const json = await analyzeImage({
        image: imgData,
        selectedStage: stage,
        selectedGrade: grade,
        selectedSubject: selectedSubjectName,
        selectedTerm: term,
        selectedDivision: division,
      });

      if (json.success && json.data) {
        const unitNumber = json.data.unitNumber || '';
        const unitTitle = json.data.unitTitle || '';
        const bookSeries = json.data.bookSeries || '';
        const isUnitPrintedClearly = Boolean(json.data.isUnitPrintedClearly && unitNumber);
        const isBookSeriesPrintedClearly = Boolean(json.data.isBookSeriesPrintedClearly && bookSeries);
        const bothPrinted = isUnitPrintedClearly && isBookSeriesPrintedClearly;
        const rawPct = typeof json.data.confidencePercent === 'number' ? json.data.confidencePercent : 70;
        const safePct = bothPrinted ? Math.min(rawPct, 95) : Math.min(rawPct, 85);
        const actualTitle = (json.data.detectedTitle || '').trim();
        const needsConfirmation =
          Boolean(json.data.needsConfirmation) || !bothPrinted || safePct < 85 || !actualTitle;

        setExtractedMetadata({
          stage,
          grade,
          division: json.data.divisionIdentified || division,
          subject: selectedSubjectName,
          term,
          pageNumber: json.data.pageNumber || '',
          unitNumber,
          unitTitle,
          bookSeries,
          isUnitPrintedClearly,
          isBookSeriesPrintedClearly,
          detectedTitle: actualTitle,
          extractedQuestion: json.data.extractedQuestion || '',
          confidence: `${safePct}%`,
          confidencePercent: safePct,
          needsConfirmation,
          confirmationMessage:
            json.data.confirmationMessage ||
            (needsConfirmation
              ? `تعرّف مبدئي على ${grade} — ${selectedSubjectName} — ${term} — يُرجى التأكيد`
              : `تم تحديد ${grade} — ${selectedSubjectName} — ${term}`),
          kottbyMatchingEvidence: json.data.kottbyMatchingEvidence,
          suggestedKtbbyUrl: json.data.suggestedKtbbyUrl,
          isManuallyEdited: false,
        });

        if (json.data.extractedQuestion && !questionText) {
          setQuestionText(json.data.extractedQuestion);
        }
      } else {
        setExtractedMetadata({
          stage,
          grade,
          division,
          subject: selectedSubjectName,
          term,
          detectedTitle: '',
          confidence: 'غير مؤكدة',
          confidencePercent: 0,
          needsConfirmation: true,
          confirmationMessage: `تعرّف مبدئي على ${grade} — ${selectedSubjectName} — ${term} — يُرجى التأكيد قبل البدء`,
          isManuallyEdited: false,
        });
      }
    } catch (err: any) {
      console.warn('Image analysis soft error:', err);
      setExtractedMetadata({
        stage,
        grade,
        division,
        subject: selectedSubjectName,
        term,
        detectedTitle: '',
        confidence: 'غير مؤكدة',
        confidencePercent: 0,
        needsConfirmation: true,
        confirmationMessage: `تعرّف مبدئي على ${grade} — ${selectedSubjectName} — ${term} — يُرجى التأكيد قبل البدء`,
        isManuallyEdited: false,
      });
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // Handle file upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setImagePreview(result);
        runImageAnalysis(result);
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

  // Snap photo from camera
  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setImagePreview(dataUrl);
        stopCamera();
        runImageAnalysis(dataUrl);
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

  // Handle Form Submit
  const handleFormSubmit = (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const finalText = (overrideText !== undefined ? overrideText : questionText).trim();
    if (!imagePreview && !finalText) return;

    onSubmit({
      image: imagePreview || undefined,
      text: finalText || undefined,
      mode: explanationMode,
      metadata: extractedMetadata || undefined,
      isManualConfirmed: extractedMetadata?.isManuallyEdited || false,
    });
  };

  const handleChipClick = (lessonTitle: string) => {
    setQuestionText(lessonTitle);
    handleFormSubmit(undefined, lessonTitle);
  };

  // Barcode / QR scanned from the printed textbook: identify the lesson and
  // explain it right away through the same submit path as the lesson chips.
  const handleBarcodeScanned = (rawText: string) => {
    setIsScannerOpen(false);
    const raw = (rawText || '').trim();
    if (!raw) return;

    const lessonQuery = extractLessonQueryFromCode(raw);
    if (lessonQuery) {
      setScanNotice(null);
      setQuestionText(lessonQuery);
      handleFormSubmit(undefined, lessonQuery);
    } else {
      // Code was read but holds no readable lesson name (e.g. an opaque link).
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
              disabled={isLoading}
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

          {isAnalyzingImage ? (
            <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-4 text-center space-y-2">
              <div className="w-7 h-7 border-3 border-[#0EA5E9] border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs sm:text-sm font-bold text-[#0F2A43]">
                جاري تحليل الصفحة...
              </p>
            </div>
          ) : (
            extractedMetadata && (
              <MetadataReviewCard
                metadata={extractedMetadata}
                onChange={(updated) => setExtractedMetadata(updated)}
                onConfirm={() => handleFormSubmit()}
                isLoading={isLoading}
              />
            )
          )}
        </div>
      )}

      {/* Notice after a barcode scan that carried no readable lesson name */}
      {scanNotice && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-4 py-3 flex items-start gap-2">
          <Info className="w-4.5 h-4.5 text-[#D97706] shrink-0 mt-0.5" />
          <p className="flex-1 text-xs sm:text-sm font-bold text-[#92400E] leading-relaxed">
            {scanNotice}
          </p>
          <button
            type="button"
            onClick={() => setScanNotice(null)}
            className="p-1 rounded-lg hover:bg-[#FDE68A]/60 text-[#92400E] cursor-pointer shrink-0"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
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
