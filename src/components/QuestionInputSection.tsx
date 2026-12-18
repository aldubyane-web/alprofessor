import React, { useState, useRef } from 'react';
import {
  Camera,
  Upload,
  Image as ImageIcon,
  Send,
  Trash2,
  Mic,
  MicOff,
  Sparkles,
  HelpCircle,
  CheckCircle2,
  FileQuestion,
  ChevronRight,
  BookOpen,
  RotateCw,
  Wand2,
  Search,
} from 'lucide-react';
import { SampleQuestion, StageKey, ExtractedImageMetadata } from '../types';
import { SAMPLE_QUESTIONS, STAGES_CONFIG, GRADES_LIST, SUBJECTS_LIST } from '../data/curriculumData';
import { rotateImage, autoEnhanceImage } from '../utils/imageProcess';
import { MetadataReviewCard } from './MetadataReviewCard';

interface QuestionInputSectionProps {
  stage: StageKey;
  grade: string;
  subject: string;
  term?: string;
  division?: string;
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
  onSubmit,
  isLoading,
}) => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState<string>('');
  const [explanationMode, setExplanationMode] = useState<string>('comprehensive');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'photo' | 'text' | 'samples'>('photo');

  // OCR Metadata state
  const [extractedMetadata, setExtractedMetadata] = useState<ExtractedImageMetadata | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  // Math & Science symbol helpers
  const MATH_SYMBOLS = ['²', '³', '√', 'π', '×', '÷', 'Δ', 'θ', '°C', '→', '∫', '±', '≠', '≤', '≥', 'CO₂', 'H₂O'];

  // Trigger fast OCR image analysis
  const runImageAnalysis = async (imgData: string) => {
    setIsAnalyzingImage(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/professor/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: imgData,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success && json.data) {
        let detectedStage: StageKey = stage;
        if (['elementary', 'middle', 'high'].includes(json.data.stageIdentified)) {
          detectedStage = json.data.stageIdentified as StageKey;
        }

        const gradeName = json.data.gradeIdentified || grade;
        const subjectName = json.data.subjectIdentified || subject;
        const termName = json.data.termIdentified || term;

        setExtractedMetadata({
          stage: detectedStage,
          grade: gradeName,
          division: json.data.divisionIdentified || division,
          subject: subjectName,
          term: termName,
          pageNumber: json.data.pageNumber || '',
          detectedTitle: json.data.detectedTitle || 'عنوان الدرس',
          extractedQuestion: json.data.extractedQuestion || '',
          confidence: json.data.confidence || 'تحليل ذكاء اصطناعي',
          confirmationMessage:
            json.data.confirmationMessage || `تم تحديد ${gradeName} — ${subjectName} — ${termName}`,
          kottbyMatchingEvidence: json.data.kottbyMatchingEvidence,
          suggestedKtbbyUrl: json.data.suggestedKtbbyUrl,
          isManuallyEdited: false,
        });

        if (json.data.extractedQuestion && !questionText) {
          setQuestionText(json.data.extractedQuestion);
        }
      } else {
        // Fallback default metadata if OCR analysis was busy
        setExtractedMetadata({
          stage,
          grade,
          division,
          subject,
          term,
          detectedTitle: 'الدرس المصور',
          confidence: 'مقترح تلقائياً',
          confirmationMessage: `تم تحديد ${grade} — ${subject} — ${term}`,
          isManuallyEdited: false,
        });
      }
    } catch (err: any) {
      console.warn('Image analysis soft error:', err);
      // Create sensible fallback so user is never blocked
      setExtractedMetadata({
        stage,
        grade,
        division,
        subject,
        term,
        detectedTitle: 'الدرس المصور',
        confidence: 'مقترح تلقائياً',
        confirmationMessage: `تم تحديد ${grade} — ${subject} — ${term}`,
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
  const handleFormSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!imagePreview && !questionText.trim()) return;

    onSubmit({
      image: imagePreview || undefined,
      text: questionText.trim() || undefined,
      mode: explanationMode,
      metadata: extractedMetadata || undefined,
      isManualConfirmed: extractedMetadata?.isManuallyEdited || false,
    });
  };

  // Handle picking sample question
  const handleSelectSample = (sample: SampleQuestion) => {
    setQuestionText(sample.text);
    setActiveTab('text');
  };

  return (
    <div className="bg-white rounded-2xl border border-[#BAE6FD] shadow-sm p-4 sm:p-6 space-y-5">
      {/* Top Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E0F2FE] pb-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[#0F2A43] flex items-center gap-2 font-['Readex_Pro',sans-serif]">
            <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center text-xs shadow-xs">
              📸
            </span>
            صوّر أي صفحة أو مسألة للبروفيسور
          </h2>
          <p className="text-xs text-[#5B728A] mt-0.5">
            شرح ذكاء اصطناعي متوافق مع المنهج السعودي • رابط المصدر الرسمي للصف/الكتاب: منصة كتبي (www.kottby.net) ومنصة مكتبتي
          </p>
        </div>

        {/* Input Format Tabs */}
        <div className="flex items-center gap-1 bg-[#E0F2FE]/70 p-1 rounded-xl self-start sm:self-auto border border-[#BAE6FD]">
          <button
            type="button"
            onClick={() => setActiveTab('photo')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
              activeTab === 'photo'
                ? 'bg-gradient-to-l from-[#0EA5E9] to-[#38BDF8] text-white shadow-xs'
                : 'text-[#1E3A5F] hover:text-[#0284C7]'
            }`}
          >
            <Camera className={`w-3.5 h-3.5 ${activeTab === 'photo' ? 'text-white' : 'text-[#0284C7]'}`} />
            <span>تصوير أو رفع صفحة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('text')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'text'
                ? 'bg-gradient-to-l from-[#8B5CF6] to-[#A78BFA] text-white shadow-xs'
                : 'text-[#1E3A5F] hover:text-[#7C3AED]'
            }`}
          >
            كتابة نص / معادلة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('samples')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'samples'
                ? 'bg-gradient-to-l from-[#10B981] to-[#34D399] text-white shadow-xs'
                : 'text-[#1E3A5F] hover:text-[#059669]'
            }`}
          >
            أمثلة المنهج السعودي
          </button>
        </div>
      </div>

      {/* TAB 1: Photo & Camera Upload */}
      {activeTab === 'photo' && (
        <div className="space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            className="hidden"
          />

          {/* Camera Viewfinder if Camera is active */}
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
            /* Upload & Camera Buttons */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Take Photo Button */}
              <button
                type="button"
                id="btn_take_photo"
                onClick={startCamera}
                className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[#38BDF8] hover:border-[#0EA5E9] rounded-2xl bg-[#F0F9FF] hover:bg-[#E0F2FE]/70 transition-all cursor-pointer group text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center mb-3 shadow-sm group-hover:scale-110 transition-transform">
                  <Camera className="w-6 h-6" />
                </div>
                <span className="text-sm font-bold text-[#0F2A43]">
                  فتح الكاميرا وتصوير السؤال
                </span>
                <span className="text-xs text-[#5B728A] mt-1">
                  صوّر صفحة كتاب الطالب أو ورقة الاختبار
                </span>
              </button>

              {/* Upload from Gallery Button */}
              <button
                type="button"
                id="btn_upload_image"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[#FDBA74] hover:border-[#FF7A59] rounded-2xl bg-[#FFF1EC]/70 hover:bg-[#FFFBEB] transition-all cursor-pointer group text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF7A59] to-[#FACC15] text-white flex items-center justify-center mb-3 shadow-sm group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-sm font-bold text-[#0F2A43]">
                  رفع صورة من الاستوديو / الملفات
                </span>
                <span className="text-xs text-[#5B728A] mt-1">
                  يدعم صور JPG, PNG, WEBP بدقة عالية
                </span>
              </button>
            </div>
          ) : (
            /* Image Preview Card + Image Controls */
            <div className="space-y-4">
              <div className="relative rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-3 sm:p-4 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-full sm:w-48 h-44 rounded-xl overflow-hidden bg-[#0F2A43] border border-[#BAE6FD] shrink-0 relative flex items-center justify-center">
                  <img
                    src={imagePreview}
                    alt="صورة السؤال"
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

                <div className="flex-1 space-y-3 text-right w-full">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#065F46] bg-[#ECFDF5] px-2.5 py-1 rounded-full border border-[#A7F3D0]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                      تم تحميل صورة الصفحة بنجاح
                    </span>

                    {/* Auto-enhance button */}
                    <button
                      type="button"
                      onClick={handleEnhanceImage}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F2A43] bg-white hover:bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-lg transition-all cursor-pointer shadow-2xs"
                      title="تحسين تباين وحدّة النصوص تلقائياً"
                    >
                      <Wand2 className="w-3 h-3 text-[#F59E0B]" />
                      <span>تحسين وضوح الصورة</span>
                    </button>

                    {/* Rotate 90 deg */}
                    <button
                      type="button"
                      onClick={handleRotateImage}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F2A43] bg-white hover:bg-[#E0F2FE] border border-[#BAE6FD] px-2.5 py-1 rounded-lg transition-all cursor-pointer shadow-2xs"
                      title="تدوير الصورة 90 درجة"
                    >
                      <RotateCw className="w-3 h-3 text-[#0284C7]" />
                      <span>تدوير 90°</span>
                    </button>
                  </div>

                  <p className="text-xs text-[#5B728A] leading-relaxed">
                    يحلّل التطبيق الصورة بالذكاء الاصطناعي لإعداد شرح مفصّل متوافق مع المنهج السعودي، مع توفير رابط المصدر الرسمي للصف في منصة كتبي ومنصة مكتبتي.
                  </p>

                  {/* Optional additional note with photo */}
                  <input
                    type="text"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="ملاحظة اختيارية للبروفيسور (مثلاً: ركز على تمرين ٤ أو فقرة ب)..."
                    className="w-full bg-white border border-[#BAE6FD] rounded-xl px-3 py-2 text-xs text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9]"
                  />
                </div>
              </div>

              {/* Smart OCR Metadata Review Card («هل هذه البيانات صحيحة؟») */}
              {isAnalyzingImage ? (
                <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-5 text-center space-y-3">
                  <div className="w-8 h-8 border-3 border-[#0EA5E9] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-bold text-[#0F2A43]">
                      جاري قراءة الصفحة وتحليلها بالذكاء الاصطناعي...
                    </p>
                    <p className="text-[11px] text-[#5B728A]">
                      تحديد المرحلة والصف والمادة لإعداد شرح مفصّل متوافق مع المنهج السعودي
                    </p>
                  </div>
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
        </div>
      )}

      {/* TAB 2: Text / Equations Input */}
      {activeTab === 'text' && (
        <div className="space-y-3">
          <div className="relative">
            <textarea
              id="input_question_text"
              rows={4}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="اكتب هنا نص المسألة، السؤال، الجملة الإنجليزية، أو المسألة العلمية التي تريد من البروفيسور شرحها..."
              className="w-full bg-[#F0F9FF]/60 border border-[#BAE6FD] rounded-2xl p-4 text-xs sm:text-sm text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] focus:bg-white transition-all leading-relaxed placeholder:text-[#64748B]"
            />

            {/* Voice Dictation Button in Textarea */}
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`absolute left-3 bottom-3 p-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                isRecording
                  ? 'bg-[#FF7A59] text-white animate-pulse'
                  : 'bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0284C7]'
              }`}
              title="التحدث صوتياً بالسؤال"
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="text-[10px] hidden sm:inline">
                {isRecording ? 'جاري الاستماع...' : 'تحدث صوتياً'}
              </span>
            </button>
          </div>

          {/* Quick Math & Science Symbols Helper */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-bold text-[#5B728A] ml-1">رموز سريعة:</span>
            {MATH_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setQuestionText((prev) => prev + sym)}
                className="px-2 py-1 bg-[#F5F3FF] hover:bg-[#DDD6FE] hover:text-[#5B21B6] border border-[#DDD6FE] rounded-lg text-xs font-bold text-[#1E3A5F] transition-all active:scale-95 cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Saudi Curriculum Sample Questions */}
      {activeTab === 'samples' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-1">
            <span className="text-xs font-bold text-[#0F2A43]">
              اختر مسألة تجريبية من المنهج السعودي للشرح الفوري:
            </span>
            <span className="text-[11px] text-[#059669] font-semibold">
              تم إعدادها وفق معايير وزارة التعليم
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAMPLE_QUESTIONS.map((sample) => (
              <div
                key={sample.id}
                onClick={() => handleSelectSample(sample)}
                className="p-3.5 rounded-xl border border-[#BAE6FD] hover:border-[#8B5CF6] bg-[#F0F9FF]/60 hover:bg-[#F5F3FF] transition-all cursor-pointer group flex flex-col justify-between shadow-2xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[11px] font-bold text-[#0284C7] bg-[#E0F2FE] px-2 py-0.5 rounded-md border border-[#BAE6FD]">
                      {sample.category}
                    </span>
                    <span className="text-[10px] text-[#5B728A] font-medium">{sample.grade}</span>
                  </div>
                  <h4 className="text-xs font-bold text-[#0F2A43] group-hover:text-[#7C3AED] line-clamp-1 font-['Readex_Pro',sans-serif]">
                    {sample.title}
                  </h4>
                  <p className="text-[11px] text-[#5B728A] mt-1 line-clamp-2 leading-relaxed">
                    {sample.text}
                  </p>
                </div>

                <div className="mt-2 pt-2 border-t border-[#BAE6FD]/70 flex items-center justify-between text-[11px] font-bold text-[#0284C7] group-hover:text-[#7C3AED]">
                  <span>تطبيق هذا السؤال فوراً</span>
                  <ChevronRight className="w-3.5 h-3.5 transform rotate-180" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explanation Mode Selection Bar (Pedagogical Modes) */}
      <div className="pt-2 border-t border-[#E0F2FE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-[#5B728A] ml-1">أسلوب الشرح:</span>
          {[
            { id: 'comprehensive', label: 'شامل وتفصيلي', icon: '📚' },
            { id: 'simplified', label: 'مُبسّط', icon: '💡' },
            { id: 'detailed', label: 'مُفصّل خطوة بخطوة', icon: '🔢' },
            { id: 'examples', label: 'بأمثلة واقعية', icon: '🌍' },
            { id: 'engaging', label: 'بأسلوب شيّق ومحبّب', icon: '✨' },
            { id: 'exam_prep', label: 'تدريب اختبارات ونافس', icon: '🎯' },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              id={`btn_mode_${mode.id}`}
              onClick={() => setExplanationMode(mode.id)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                explanationMode === mode.id
                  ? 'bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] border-transparent text-white shadow-xs'
                  : 'bg-[#F0F9FF] border-[#BAE6FD] text-[#1E3A5F] hover:bg-[#E0F2FE]'
              }`}
            >
              <span className="ml-1">{mode.icon}</span>
              {mode.label}
            </button>
          ))}
        </div>

        {/* Big Action Submit Button */}
        <button
          type="button"
          id="btn_submit_to_professor"
          onClick={() => handleFormSubmit()}
          disabled={isLoading || (!imagePreview && !questionText.trim())}
          className={`px-6 py-3 rounded-xl text-sm font-bold text-white transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95 cursor-pointer ${
            isLoading || (!imagePreview && !questionText.trim())
              ? 'bg-[#CBD5E1] cursor-not-allowed text-[#64748B] shadow-none'
              : 'bg-gradient-to-l from-[#0284C7] via-[#0EA5E9] to-[#8B5CF6] hover:from-[#0369A1] hover:to-[#7C3AED] shadow-md hover:shadow-lg'
          }`}
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>البروفيسور يحلل ويشرح الآن...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              <span>اطلب الشرح من البروفيسور</span>
              <Send className="w-4 h-4 transform rotate-180" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
