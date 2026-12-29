import React, { useState, useEffect } from 'react';
import { translateExplanation } from '../services/geminiService';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Globe2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Square,
  Bookmark,
  Share2,
  Printer,
  Copy,
  Check,
  Languages,
  Layers,
  Award,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Gauge,
  Headphones,
  FileText,
  ExternalLink,
  ShieldCheck,
  GraduationCap,
  Youtube,
  Smartphone,
} from 'lucide-react';
import { isAndroidDevice, openIenLessonInApp } from '../utils/ienCode';
import { ProfessorExplanation, QuizData, Flashcard, ChatMessage, GenderKey, ExplanationContent } from '../types';
import { InteractiveQuiz } from './InteractiveQuiz';
import { FlashcardsView } from './FlashcardsView';
import { ProfessorChat } from './ProfessorChat';
import { ProfessorSpeaker, SpeechState } from '../utils/speech';

interface ProfessorBoardProps {
  explanation: ProfessorExplanation;
  onSaveBookmark: () => void;
  isSaved: boolean;
  quizData: QuizData | null;
  onGenerateQuiz: () => void;
  isLoadingQuiz: boolean;
  flashcards: Flashcard[];
  onGenerateFlashcards: () => void;
  isLoadingFlashcards: boolean;
  chatMessages: ChatMessage[];
  onSendChatMessage: (text: string) => void;
  isLoadingChat: boolean;
  gender: GenderKey;
  onUpdateExplanation?: (updated: ProfessorExplanation) => void;
  explanationMode?: string;
  onChangeExplanationMode?: (mode: string) => void;
  isLoadingRegenerate?: boolean;
}

export const ProfessorBoard: React.FC<ProfessorBoardProps> = ({
  explanation,
  onSaveBookmark,
  isSaved,
  quizData,
  onGenerateQuiz,
  isLoadingQuiz,
  flashcards,
  onGenerateFlashcards,
  isLoadingFlashcards,
  chatMessages,
  onSendChatMessage,
  isLoadingChat,
  gender,
  onUpdateExplanation,
  explanationMode = 'comprehensive',
  onChangeExplanationMode,
  isLoadingRegenerate = false,
}) => {
  const [activeTab, setActiveTab] = useState<'solution' | 'deep_understanding' | 'quiz' | 'flashcards' | 'chat'>('solution');
  const [selectedLang, setSelectedLang] = useState<'ar' | 'en'>('ar');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isStyleSectionOpen, setIsStyleSectionOpen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [showReadAlongScript, setShowReadAlongScript] = useState<boolean>(true);
  const [speechState, setSpeechState] = useState<SpeechState>({
    isPlaying: false,
    isPaused: false,
    currentLang: 'ar-SA',
    rate: 1.0,
    currentText: '',
  });

  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true,
  });

  // Subscribe to speech updates
  useEffect(() => {
    const unsubscribe = ProfessorSpeaker.subscribe((state) => {
      setSpeechState(state);
    });
    return () => {
      unsubscribe();
      ProfessorSpeaker.stop();
    };
  }, []);

  const toggleStep = (stepNum: number) => {
    setExpandedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  // Determine active display content based on chosen language
  const currentContent: ExplanationContent =
    selectedLang === 'en' && explanation.englishExplanation
      ? explanation.englishExplanation
      : {
          detectedTitle: explanation.detectedTitle,
          subjectIdentified: explanation.subjectIdentified,
          extractedQuestion: explanation.extractedQuestion,
          professorGreeting: explanation.professorGreeting,
          conceptDefinition: explanation.conceptDefinition,
          conceptExplanation: explanation.conceptExplanation,
          detailedLessonExplanation: explanation.detailedLessonExplanation,
          rulesAndFormulas: explanation.rulesAndFormulas,
          stepByStepSolution: explanation.stepByStepSolution,
          illustrativeExamples: explanation.illustrativeExamples,
          lessonSummary: explanation.lessonSummary,
          finalAnswer: explanation.finalAnswer,
          howWeReachedResult: explanation.howWeReachedResult,
          realWorldConnection: explanation.realWorldConnection,
          commonMistakes: explanation.commonMistakes,
          keyTermsSimplified: explanation.keyTermsSimplified,
          professorTip: explanation.professorTip,
          practiceQuestion: explanation.practiceQuestion,
          audioScript: explanation.audioScript,
        };

  // Build spoken transcript for the active language with pedagogical richness
  const getAudioScriptForCurrentLang = (): string => {
    if (selectedLang === 'en') {
      if (explanation.englishExplanation?.audioScript && explanation.englishExplanation.audioScript.length > 40) {
        return explanation.englishExplanation.audioScript;
      }
      return `${currentContent.professorGreeting}. Lesson topic: ${currentContent.detectedTitle}. The question asks: ${currentContent.extractedQuestion}. Core concept: ${currentContent.conceptExplanation}. The final result is: ${currentContent.finalAnswer}. Professor tip: ${currentContent.professorTip}`;
    } else {
      if (explanation.audioScript && explanation.audioScript.length > 50) {
        return explanation.audioScript;
      }
      const stepsText = explanation.stepByStepSolution
        .map((s) => `الخطوة ${s.stepNumber}: ${s.title}، ${s.explanation} ${s.mathOrCode ? `وحسابها: ${s.mathOrCode}` : ''}`)
        .join('. ');
      return `${explanation.professorGreeting}. درسنا اليوم: ${explanation.detectedTitle}. نص المسألة: ${explanation.extractedQuestion}. المفهوم الأساسي: ${explanation.conceptExplanation}. خطوات الحل بالتفصيل: ${stepsText}. النتيجة النهائية هي: ${explanation.finalAnswer}. نصيحة المعلم لك: ${explanation.professorTip}`;
    }
  };

  // Handle translating to English if not present
  const handleEnsureEnglishVersion = async () => {
    if (explanation.englishExplanation) {
      setSelectedLang('en');
      return;
    }

    setIsTranslating(true);
    try {
      const json = await translateExplanation({
        explanation: {
          detectedTitle: explanation.detectedTitle,
          subjectIdentified: explanation.subjectIdentified,
          extractedQuestion: explanation.extractedQuestion,
          professorGreeting: explanation.professorGreeting,
          conceptExplanation: explanation.conceptExplanation,
          rulesAndFormulas: explanation.rulesAndFormulas,
          stepByStepSolution: explanation.stepByStepSolution,
          finalAnswer: explanation.finalAnswer,
          howWeReachedResult: explanation.howWeReachedResult,
          realWorldConnection: explanation.realWorldConnection,
          commonMistakes: explanation.commonMistakes,
          keyTermsSimplified: explanation.keyTermsSimplified,
          professorTip: explanation.professorTip,
          practiceQuestion: explanation.practiceQuestion,
          audioScript: explanation.audioScript,
        },
        targetLang: 'en',
      });
      if (json.success && json.data) {
        const updated: ProfessorExplanation = {
          ...explanation,
          englishExplanation: json.data,
        };
        if (onUpdateExplanation) {
          onUpdateExplanation(updated);
        }
        setSelectedLang('en');
      } else {
        setSelectedLang('en');
      }
    } catch (err) {
      console.error('Error translating explanation:', err);
      setSelectedLang('en');
    } finally {
      setIsTranslating(false);
    }
  };

  // Audio Playback Controls
  const handlePlayAudio = (specificText?: string) => {
    const textToSpeak = specificText || getAudioScriptForCurrentLang();
    const langCode = selectedLang === 'en' ? 'en-US' : 'ar-SA';
    ProfessorSpeaker.speak(textToSpeak, langCode, speechState.rate, speechState.voiceGender);
  };

  const handlePauseAudio = () => {
    ProfessorSpeaker.pause();
  };

  const handleResumeAudio = () => {
    ProfessorSpeaker.resume();
  };

  const handleReplayAudio = () => {
    ProfessorSpeaker.replay();
  };

  const handleStopAudio = () => {
    ProfessorSpeaker.stop();
  };

  const handleSpeedChange = (newRate: number) => {
    ProfessorSpeaker.setRate(newRate);
  };

  const handleVoiceGenderChange = (newGender: 'male' | 'female') => {
    ProfessorSpeaker.setVoiceGender(newGender);
  };

  const handleSentenceClick = (index: number) => {
    ProfessorSpeaker.playSentence(index);
  };

  const handleCopyText = () => {
    const textToCopy = selectedLang === 'en'
      ? `📚 Lesson: ${currentContent.detectedTitle}
Grade: ${explanation.grade}
Question: ${currentContent.extractedQuestion}

💡 Concept:
${currentContent.conceptExplanation}

Steps:
${currentContent.stepByStepSolution.map((s) => `${s.stepNumber}. ${s.title}: ${s.explanation} (${s.mathOrCode || ''})`).join('\n')}

✅ Final Answer:
${currentContent.finalAnswer}

✨ Professor's Tip:
${currentContent.professorTip}`
      : `📚 درس: ${explanation.detectedTitle}
الصف: ${explanation.grade}
السؤال: ${explanation.extractedQuestion}

💡 المفهوم:
${explanation.conceptExplanation}

الخطوات:
${explanation.stepByStepSolution.map((s) => `${s.stepNumber}. ${s.title}: ${s.explanation} (${s.mathOrCode || ''})`).join('\n')}

✅ النتيجة النهائية:
${explanation.finalAnswer}

✨ نصيحة البروفيسور:
${explanation.professorTip}`;

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const isEnglish = selectedLang === 'en';

  return (
    <div id="professor_board_main" className="bg-white rounded-3xl border border-[#BAE6FD] shadow-sm overflow-hidden space-y-0 print:border-none print:shadow-none">
      {/* Top Banner with Grade, Subject, Actions */}
      <div className="bg-gradient-to-l from-[#0284C7] via-[#0EA5E9] to-[#7C3AED] text-white p-5 sm:p-6 border-b border-white/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FACC15] text-[#0F2A43]">
                {currentContent.subjectIdentified || explanation.subjectIdentified || 'المادة الدراسية'}
              </span>
              <span className="text-xs text-white font-semibold">
                {explanation.grade}
              </span>
              <span className="text-white/85 text-xs">
                {isEnglish ? '• Saudi National Curriculum' : '• المنهج السعودي'}
              </span>
            </div>

            <h2 className={`text-lg sm:text-2xl font-bold text-white tracking-tight ${isEnglish ? 'font-sans' : "font-['Readex_Pro',sans-serif]"}`}>
              {currentContent.detectedTitle}
            </h2>
          </div>

          {/* Action Toolbar & Language Toggle */}
          <div className="flex items-center gap-2 self-start md:self-auto flex-wrap print:hidden">
            {/* Language Selector */}
            <div className="flex items-center bg-white/15 p-1 rounded-xl border border-white/25">
              <button
                onClick={() => {
                  if (speechState.isPlaying) ProfessorSpeaker.stop();
                  setSelectedLang('ar');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedLang === 'ar'
                    ? 'bg-white text-[#0284C7] shadow-2xs'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                🇸🇦 العربية
              </button>
              <button
                onClick={() => {
                  if (speechState.isPlaying) ProfessorSpeaker.stop();
                  handleEnsureEnglishVersion();
                }}
                disabled={isTranslating}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  selectedLang === 'en'
                    ? 'bg-white text-[#7C3AED] shadow-2xs'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                {isTranslating ? (
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <span>🇬🇧 English</span>
                )}
              </button>
            </div>

            {/* Bookmark Save */}
            <button
              onClick={onSaveBookmark}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                isSaved
                  ? 'bg-[#FACC15]/30 border-[#FACC15] text-white'
                  : 'bg-white/10 border-white/25 hover:bg-white/20 text-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{isSaved ? (isEnglish ? 'Saved' : 'تم الحفظ') : (isEnglish ? 'Save' : 'حفظ')}</span>
            </button>

            {/* Copy Button */}
            <button
              onClick={handleCopyText}
              className="p-2 rounded-xl bg-white/10 border border-white/25 hover:bg-white/20 text-white transition-all cursor-pointer"
              title={isEnglish ? 'Copy explanation' : 'نسخ الشرح'}
            >
              {copied ? <Check className="w-4 h-4 text-[#FACC15]" /> : <Copy className="w-4 h-4" />}
            </button>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              className="p-2 rounded-xl bg-white/10 border border-white/25 hover:bg-white/20 text-white transition-all cursor-pointer"
              title={isEnglish ? 'Print study sheet' : 'طباعة بطاقة المذاكرة'}
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Professor Greeting Quote */}
        <div className="mt-4 pt-3 flex items-start gap-2.5 text-xs sm:text-sm text-white bg-white/15 p-3 rounded-2xl border border-white/20">
          <span className="text-xl shrink-0">👴</span>
          <p className={`leading-relaxed italic font-medium ${isEnglish ? 'font-sans' : ''}`}>
            "{currentContent.professorGreeting}"
          </p>
        </div>
      </div>

      {/* Official IEN (عين) lesson card — present when this explanation came
          from a textbook barcode scan. The scanned official lesson lives
          INSIDE the result: one tap to the عين lesson page (with its video),
          the official «دروس عين» video embedded when found, and a YouTube
          search fallback for the exact lesson. */}
      {/* Subject correction notice — the selected subject conflicted with the
          lesson content itself, and the content won. Always visible so the
          student is never silently taught under a wrong subject label. */}
      {explanation.subjectCorrectedFromPhoto && explanation.subjectCorrectionNote && (
        <div className="p-4 sm:p-5 bg-[#FFFBEB] border-b border-[#FDE68A] print:hidden">
          <p className="flex items-start gap-2 text-sm font-bold text-[#92400E] leading-relaxed">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#D97706]" />
            <span>{explanation.subjectCorrectionNote}</span>
          </p>
        </div>
      )}

      {explanation.ienScan && (
        <div className="p-4 sm:p-5 bg-[#FFFBEB] border-b border-[#FDE68A] space-y-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#92400E]">
              <GraduationCap className="w-5 h-5 text-[#D97706]" />
              الدرس الرسمي في منصة عين
            </span>
            {explanation.ienScan.titleVerified && explanation.ienScan.officialTitle ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                تم التحقق من العنوان الرسمي
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#92400E] bg-white border border-[#FDE68A] px-2 py-0.5 rounded-full">
                <AlertTriangle className="w-3.5 h-3.5" />
                حُدّد الدرس من إحداثيات باركود الكتاب فقط
              </span>
            )}
          </div>

          <div className="space-y-0.5">
            <p className="text-sm sm:text-base font-black text-[#0F2A43] leading-relaxed">
              {(explanation.ienScan.titleVerified && explanation.ienScan.officialTitle) || explanation.ienScan.coordinatesText}
            </p>
            {[
              explanation.ienScan.titleVerified ? explanation.ienScan.coordinatesText : null,
              explanation.ienScan.gradeLabel,
              explanation.ienScan.semesterLabel,
            ].filter(Boolean).length > 0 && (
              <p className="text-xs font-semibold text-[#64748B]">
                {[
                  explanation.ienScan.titleVerified ? explanation.ienScan.coordinatesText : null,
                  explanation.ienScan.gradeLabel,
                  explanation.ienScan.semesterLabel,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            )}
          </div>

          {explanation.ienScan.titleVerified && explanation.ienScan.youtubeVideoId && (
            <div className="bg-white border border-[#FDE68A] rounded-2xl p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-black text-[#B91C1C]">
                <Youtube className="w-4 h-4" />
                {explanation.ienScan.officialVideo ? 'فيديو الدرس الرسمي — دروس عين' : 'فيديو الدرس — يوتيوب'}
              </p>
              <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${explanation.ienScan.youtubeVideoId}`}
                  title={explanation.ienScan.officialVideo ? 'فيديو الدرس الرسمي — دروس عين' : 'فيديو الدرس — يوتيوب'}
                  className="absolute inset-0 w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <a
              href={explanation.ienScan.scannedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:from-[#B45309] hover:to-[#D97706] text-white text-sm font-black shadow-sm transition-all active:scale-95"
            >
              <ExternalLink className="w-4 h-4" />
              افتح الدرس في منصة عين
            </a>
            <a
              href={explanation.ienScan.scannedUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (isAndroidDevice()) {
                  e.preventDefault();
                  openIenLessonInApp(explanation.ienScan!.scannedUrl);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#0284C7] to-[#0EA5E9] hover:from-[#0369A1] hover:to-[#0284C7] text-white text-sm font-black shadow-sm transition-all active:scale-95"
            >
              <Smartphone className="w-4 h-4" />
              افتح الدرس في تطبيق عين
            </a>
            <a
              href={explanation.ienScan.youtubeSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#FECACA] hover:bg-[#FEF2F2] text-[#B91C1C] text-sm font-black transition-all active:scale-95"
            >
              <Youtube className="w-4 h-4" />
              ابحث عن الدرس في يوتيوب
            </a>
          </div>
        </div>
      )}

      {/* Extracted Question Box */}
      <div className="p-4 sm:p-5 bg-[#F0F9FF] border-b border-[#BAE6FD]">
        <div className="flex items-start gap-3">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-2xs">
            ؟
          </div>
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0284C7] uppercase tracking-wider block">
                {isEnglish ? 'Question / Lesson Topic:' : 'نص المسألة / موضوع الدرس:'}
              </span>
              <button
                onClick={() => handlePlayAudio(currentContent.extractedQuestion)}
                className="text-[11px] font-bold text-[#0284C7] hover:text-[#7C3AED] flex items-center gap-1 cursor-pointer transition-colors"
                title={isEnglish ? 'Listen to question' : 'استمع لنص السؤال'}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isEnglish ? 'Listen' : 'استماع'}</span>
              </button>
            </div>
            <p className={`text-xs sm:text-sm font-bold text-[#0F2A43] leading-relaxed ${isEnglish ? 'font-sans' : ''}`}>
              {currentContent.extractedQuestion}
            </p>
          </div>
        </div>
      </div>

      {/* COLLAPSIBLE EXPLANATION STYLE SECTION (moved from home screen) */}
      {onChangeExplanationMode && (
        <div className="px-4 sm:px-5 py-2.5 bg-[#F0F9FF]/70 border-b border-[#BAE6FD] print:hidden">
          <button
            type="button"
            id="btn_toggle_style_section"
            onClick={() => setIsStyleSectionOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 text-xs font-bold text-[#0F2A43] cursor-pointer py-1"
          >
            <span className="flex items-center gap-1.5">
              <span>🎨</span>
              <span>{isEnglish ? 'Explanation style' : 'أسلوب الشرح'}</span>
              <span className="text-[11px] font-semibold text-[#0284C7] bg-white px-2 py-0.5 rounded-full border border-[#BAE6FD]">
                {({
                  comprehensive: isEnglish ? 'Comprehensive' : 'شامل وتفصيلي',
                  simplified: isEnglish ? 'Simplified' : 'مُبسّط',
                  detailed: isEnglish ? 'Step-by-step' : 'مُفصّل خطوة بخطوة',
                  examples: isEnglish ? 'With examples' : 'بأمثلة واقعية',
                  engaging: isEnglish ? 'Engaging' : 'بأسلوب شيّق ومحبّب',
                  exam_prep: isEnglish ? 'Exam prep' : 'تدريب اختبارات ونافس',
                } as Record<string, string>)[explanationMode] || (isEnglish ? 'Comprehensive' : 'شامل وتفصيلي')}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#0284C7] transition-transform ${isStyleSectionOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {isStyleSectionOpen && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 pb-1">
              {[
                { id: 'comprehensive', label: isEnglish ? 'Comprehensive' : 'شامل وتفصيلي', icon: '📚' },
                { id: 'simplified', label: isEnglish ? 'Simplified' : 'مُبسّط', icon: '💡' },
                { id: 'detailed', label: isEnglish ? 'Step-by-step' : 'مُفصّل خطوة بخطوة', icon: '🔢' },
                { id: 'examples', label: isEnglish ? 'Examples' : 'بأمثلة واقعية', icon: '🌍' },
                { id: 'engaging', label: isEnglish ? 'Engaging' : 'بأسلوب شيّق ومحبّب', icon: '✨' },
                { id: 'exam_prep', label: isEnglish ? 'Exam prep' : 'تدريب اختبارات ونافس', icon: '🎯' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  id={`btn_mode_${m.id}`}
                  disabled={isLoadingRegenerate}
                  onClick={() => onChangeExplanationMode(m.id)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border cursor-pointer disabled:opacity-50 ${
                    explanationMode === m.id
                      ? 'bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] border-transparent text-white shadow-xs'
                      : 'bg-white border-[#BAE6FD] text-[#1E3A5F] hover:bg-[#E0F2FE]'
                  }`}
                >
                  <span className="ml-1">{m.icon}</span>
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DEDICATED BILINGUAL AUDIO PLAYER & READ-ALONG BAR */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#E0F2FE]/60 via-white to-[#F5F3FF]/60 border-b border-[#BAE6FD] print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Audio Status & Pedagogical Teacher Header */}
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl transition-all shrink-0 ${
              speechState.isPlaying
                ? 'bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white shadow-md ring-4 ring-[#0EA5E9]/20'
                : speechState.isLoadingAudio
                ? 'bg-[#FACC15] text-[#0F2A43] animate-pulse'
                : 'bg-[#E0F2FE] text-[#0284C7] border border-[#BAE6FD]'
            }`}>
              {speechState.isLoadingAudio ? (
                <div className="w-5 h-5 border-2 border-[#0F2A43] border-t-transparent rounded-full animate-spin"></div>
              ) : speechState.isPlaying ? (
                <div className="flex items-center gap-0.5 h-5">
                  <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_infinite_100ms] h-3"></span>
                  <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_infinite_300ms] h-6"></span>
                  <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_infinite_200ms] h-4"></span>
                  <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_infinite_400ms] h-2"></span>
                </div>
              ) : (
                <Headphones className="w-5 h-5" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif] flex items-center gap-1.5">
                  <span>{isEnglish ? 'Professor Spoken Audio Teacher' : '«المُعلّم الصوتي الناطق» للبروفيسور'}</span>
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#7C3AED] border border-[#DDD6FE] flex items-center gap-1">
                  {speechState.activeEngine === 'ai' ? (
                    <span>🎙️ {isEnglish ? 'Neural Voice' : 'صوت الذكاء الاصطناعي الفائق'}</span>
                  ) : speechState.activeEngine === 'device' ? (
                    <span>🗣️ {isEnglish ? 'Device Synth' : 'الصوت المدمج بالجهاز'}</span>
                  ) : (
                    <span>{isEnglish ? '🇺🇸 Pedagogical English Audio' : '🇸🇦 نطق عربي فصيح'}</span>
                  )}
                </span>
                {speechState.isLoadingAudio && (
                  <span className="text-[10px] text-[#D97706] font-bold animate-pulse">
                    {isEnglish ? 'Synthesizing teacher audio...' : 'جاري تجهيز صوت المعلم الفصيح...'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#5B728A]">
                {isEnglish
                  ? 'Professional pronunciation of math formulas, units, and clear pedagogical pacing'
                  : 'نطق فصيح سليم للأرقام والمعادلات والمصطلحات مع وقفات متأنية بدون تشغيل تلقائي'}
              </p>
            </div>
          </div>

          {/* Player Controls: Play, Voice Gender Switcher, Speed Controls, Replay, Stop */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {/* Play / Pause Toggle Button */}
            {!speechState.isPlaying || speechState.isPaused ? (
              <button
                id="btn_play_audio_main"
                onClick={() => {
                  if (speechState.isPaused) {
                    handleResumeAudio();
                  } else {
                    handlePlayAudio();
                  }
                }}
                disabled={speechState.isLoadingAudio}
                className="px-4 py-2.5 bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] hover:from-[#0284C7] hover:to-[#7C3AED] active:scale-95 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>
                  {speechState.isLoadingAudio
                    ? (isEnglish ? 'Loading...' : 'جاري التحضير...')
                    : speechState.isPaused
                    ? (isEnglish ? 'Resume Audio' : 'استئناف الصوت')
                    : (isEnglish ? 'Play Audio' : 'تشغيل الصوت')}
                </span>
              </button>
            ) : (
              <button
                id="btn_pause_audio_main"
                onClick={handlePauseAudio}
                className="px-4 py-2.5 bg-gradient-to-l from-[#FACC15] to-[#FB923C] hover:from-[#FDE047] hover:to-[#FF7A59] active:scale-95 text-[#0F2A43] text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              >
                <Pause className="w-4 h-4 fill-current" />
                <span>{isEnglish ? 'Pause' : 'إيقاف مؤقت'}</span>
              </button>
            )}

            {/* Voice Gender Switcher (Male Teacher / Female Teacher) */}
            <div className="flex items-center bg-white rounded-xl border border-[#BAE6FD] p-0.5 shadow-2xs">
              <button
                onClick={() => handleVoiceGenderChange('male')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  speechState.voiceGender === 'male'
                    ? 'bg-[#0284C7] text-white shadow-2xs'
                    : 'text-[#5B728A] hover:bg-[#F0F9FF]'
                }`}
                title={isEnglish ? 'Male Teacher Voice' : 'صوت المعلم (ذكر)'}
              >
                <span>👨‍🏫</span>
                <span>{isEnglish ? 'Male' : 'المعلم'}</span>
              </button>
              <button
                onClick={() => handleVoiceGenderChange('female')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  speechState.voiceGender === 'female'
                    ? 'bg-[#8B5CF6] text-white shadow-2xs'
                    : 'text-[#5B728A] hover:bg-[#F5F3FF]'
                }`}
                title={isEnglish ? 'Female Teacher Voice' : 'صوت المعلمة (أنثى)'}
              >
                <span>👩‍🏫</span>
                <span>{isEnglish ? 'Female' : 'المعلمة'}</span>
              </button>
            </div>

            {/* Speed Selector (0.75x, 0.9x pedagogical recommended, 1.0x, 1.25x) */}
            <div className="flex items-center bg-white rounded-xl border border-[#BAE6FD] p-0.5 shadow-2xs">
              {[
                { val: 0.75, label: '0.75x' },
                { val: 0.9, label: '0.9x' },
                { val: 1.0, label: '1.0x' },
                { val: 1.25, label: '1.25x' },
              ].map((item) => (
                <button
                  key={item.val}
                  onClick={() => handleSpeedChange(item.val)}
                  className={`px-2 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                    Math.abs(speechState.rate - item.val) < 0.05
                      ? 'bg-[#10B981] text-white'
                      : 'text-[#5B728A] hover:bg-[#F0F9FF]'
                  }`}
                  title={item.val === 0.9 ? (isEnglish ? 'Pedagogical calm speed' : 'سرعة تربوية معتدلة موصى بها') : undefined}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Replay Button */}
            <button
              id="btn_replay_audio"
              onClick={handleReplayAudio}
              className="p-2.5 bg-white hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[#0284C7] rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
              title={isEnglish ? 'Replay from start' : 'إعادة التشغيل من البداية'}
            >
              <RotateCcw className="w-4 h-4 text-[#0284C7]" />
            </button>

            {/* Stop Button */}
            <button
              id="btn_stop_audio"
              onClick={handleStopAudio}
              disabled={!speechState.isPlaying && !speechState.isPaused}
              className="p-2.5 bg-white hover:bg-[#FFF1EC] border border-[#BAE6FD] text-[#1E3A5F] hover:text-[#FF7A59] rounded-xl text-xs font-bold transition-all disabled:opacity-40 cursor-pointer shadow-2xs"
              title={isEnglish ? 'Stop audio' : 'إيقاف كامل'}
            >
              <Square className="w-4 h-4" />
            </button>

            {/* Toggle Read-Along Script */}
            <button
              onClick={() => setShowReadAlongScript((prev) => !prev)}
              className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                showReadAlongScript
                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#0F2A43]'
                  : 'bg-white border-[#BAE6FD] text-[#5B728A]'
              }`}
              title={isEnglish ? 'Show/Hide read-along script' : 'إظهار/إخفاء النص المقروء'}
            >
              <FileText className="w-4 h-4 text-[#F59E0B]" />
              <span className="hidden sm:inline text-[11px]">
                {showReadAlongScript ? (isEnglish ? 'Hide Text' : 'إخفاء النص') : (isEnglish ? 'Read Along' : 'النص المقروء')}
              </span>
            </button>
          </div>
        </div>

        {/* Quality Pillars & Control Indicators */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[#5B728A]">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#BAE6FD] text-[#0F2A43]">
            <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
            <span>{isEnglish ? 'Accurate Math & Units Pronunciation' : 'تفقيط الأرقام والمعادلات ووحدات القياس'}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#BAE6FD] text-[#0F2A43]">
            <CheckCircle2 className="w-3 h-3 text-[#0EA5E9]" />
            <span>{isEnglish ? 'Pedagogical Pauses at Punctuation' : 'وقفات تعليمية متأنية عند الفواصل'}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#BAE6FD] text-[#0F2A43]">
            <CheckCircle2 className="w-3 h-3 text-[#8B5CF6]" />
            <span>{isEnglish ? 'User-Initiated Only (No Auto-Play)' : 'تحكم يدوي كامل (لا يوجد تشغيل تلقائي)'}</span>
          </span>
        </div>

        {/* Playback progress bar */}
        {speechState.isPlaying && (
          <div className="mt-3 w-full bg-[#E0F2FE] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(5, Math.min(100, speechState.progress))}%` }}
            ></div>
          </div>
        )}

        {/* Quick Audio Section Shortcuts Bar */}
        <div className="mt-3 pt-3 border-t border-[#BAE6FD]/60 flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
          <span className="text-[11px] font-bold text-[#5B728A] shrink-0">
            {isEnglish ? 'Quick Audio:' : 'استماع سريع:'}
          </span>
          <button
            onClick={() => handlePlayAudio()}
            className="px-2.5 py-1 bg-white hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[#0F2A43] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <Volume2 className="w-3 h-3 text-[#0EA5E9]" />
            <span>{isEnglish ? 'Full Lesson' : 'الشرح كاملاً'}</span>
          </button>
          <button
            onClick={() => handlePlayAudio(currentContent.conceptExplanation)}
            className="px-2.5 py-1 bg-white hover:bg-[#FFFBEB] border border-[#FDE68A] text-[#0F2A43] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <Lightbulb className="w-3 h-3 text-[#F59E0B]" />
            <span>{isEnglish ? 'Concept' : 'المفهوم'}</span>
          </button>
          <button
            onClick={() => {
              const steps = currentContent.stepByStepSolution
                .map((s) => `الخطوة ${s.stepNumber}: ${s.title}. ${s.explanation}`)
                .join('. ');
              handlePlayAudio(steps);
            }}
            className="px-2.5 py-1 bg-white hover:bg-[#ECFDF5] border border-[#A7F3D0] text-[#0F2A43] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <BookOpen className="w-3 h-3 text-[#10B981]" />
            <span>{isEnglish ? 'Steps' : 'خطوات الحل'}</span>
          </button>
          <button
            onClick={() => handlePlayAudio(`${currentContent.finalAnswer}. ${currentContent.howWeReachedResult}`)}
            className="px-2.5 py-1 bg-white hover:bg-[#F5F3FF] border border-[#DDD6FE] text-[#0F2A43] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-3 h-3 text-[#8B5CF6]" />
            <span>{isEnglish ? 'Final Result' : 'النتيجة النهائية'}</span>
          </button>
          <button
            onClick={() => handlePlayAudio(currentContent.professorTip)}
            className="px-2.5 py-1 bg-white hover:bg-[#FFF1EC] border border-[#FDBA74] text-[#0F2A43] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-[#FF7A59]" />
            <span>{isEnglish ? 'Exam Tip' : 'نصيحة البروفيسور'}</span>
          </button>
        </div>

        {/* Synchronized Interactive Read-Along Transcript Card */}
        {showReadAlongScript && (
          <div className="mt-3 p-3.5 bg-white rounded-2xl border border-[#BAE6FD] space-y-3 animate-in fade-in duration-200 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#5B728A]">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#0284C7]" />
                {isEnglish
                  ? 'Synchronized Audio Script (Click any sentence to listen):'
                  : 'النص المقروء المتزامن (انقر على أي جملة للاستماع إليها مباشرة):'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#0284C7] font-semibold">
                  {isEnglish ? 'Click-to-speak sentence' : 'قراءة تفاعلية جملة بجملة'}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(getAudioScriptForCurrentLang());
                  }}
                  className="text-[10px] text-[#7C3AED] hover:text-[#0F2A43] underline cursor-pointer"
                >
                  {isEnglish ? 'Copy Script' : 'نسخ النص'}
                </button>
              </div>
            </div>

            {/* Interactive Sentence List */}
            <div className="space-y-1.5 max-h-60 overflow-y-auto p-1 text-xs sm:text-sm">
              {speechState.sentences && speechState.sentences.length > 0 ? (
                speechState.sentences.map((sent, idx) => {
                  const isCurrent = speechState.isPlaying && speechState.currentSentenceIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => handleSentenceClick(idx)}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        isCurrent
                          ? 'bg-[#E0F2FE] border-[#0EA5E9] text-[#0F2A43] font-semibold ring-2 ring-[#0EA5E9]/20 shadow-xs'
                          : 'bg-[#F0F9FF]/50 border-[#BAE6FD]/70 hover:bg-white hover:border-[#8B5CF6] text-[#1E3A5F]'
                      }`}
                      title={isEnglish ? 'Click to listen to this sentence' : 'انقر للاستماع لهذه الجملة'}
                    >
                      <button
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          isCurrent ? 'bg-[#0EA5E9] text-white' : 'bg-[#BAE6FD] text-[#0284C7]'
                        }`}
                      >
                        {isCurrent ? <Volume2 className="w-3 h-3 animate-pulse" /> : <Play className="w-2.5 h-2.5 fill-current ml-0.5" />}
                      </button>
                      <span className="leading-relaxed flex-1">{sent}</span>
                    </div>
                  );
                })
              ) : (
                <p className={`p-3 rounded-xl bg-[#F0F9FF]/50 border border-[#BAE6FD]/70 leading-relaxed text-[#1E3A5F]`}>
                  {getAudioScriptForCurrentLang()}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs Bar */}
      <div className="flex border-b border-[#BAE6FD] overflow-x-auto no-scrollbar bg-[#F0F9FF]/80 px-4 pt-2 gap-1 print:hidden">
        <button
          onClick={() => setActiveTab('solution')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'solution'
              ? 'border-[#0EA5E9] text-[#0284C7] bg-white rounded-t-xl'
              : 'border-transparent text-[#5B728A] hover:text-[#0F2A43] hover:bg-white/60'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>{isEnglish ? '5-Stage Detailed Lesson' : 'الشرح التفصيلي للدرس (المراحل الـ ٥)'}</span>
        </button>

        <button
          onClick={() => setActiveTab('deep_understanding')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'deep_understanding'
              ? 'border-[#F59E0B] text-[#D97706] bg-white rounded-t-xl'
              : 'border-transparent text-[#5B728A] hover:text-[#0F2A43] hover:bg-white/60'
          }`}
        >
          <Lightbulb className="w-4 h-4 text-[#F59E0B]" />
          <span>{isEnglish ? 'Real-World Context & Terms' : 'الفهم والربط بالواقع والمفردات'}</span>
        </button>

        <button
          onClick={() => setActiveTab('quiz')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'quiz'
              ? 'border-[#10B981] text-[#059669] bg-white rounded-t-xl'
              : 'border-transparent text-[#5B728A] hover:text-[#0F2A43] hover:bg-white/60'
          }`}
        >
          <Award className="w-4 h-4 text-[#10B981]" />
          <span>{isEnglish ? 'Quiz & Practice' : 'سؤال الفهم والاختبار المحاكي'}</span>
        </button>

        <button
          onClick={() => setActiveTab('flashcards')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'flashcards'
              ? 'border-[#8B5CF6] text-[#7C3AED] bg-white rounded-t-xl'
              : 'border-transparent text-[#5B728A] hover:text-[#0F2A43] hover:bg-white/60'
          }`}
        >
          <Layers className="w-4 h-4 text-[#8B5CF6]" />
          <span>{isEnglish ? 'Smart Flashcards' : 'بطاقات المراجعة الذكية'}</span>
        </button>

        <button
          onClick={() => setActiveTab('chat')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'chat'
              ? 'border-[#FF7A59] text-[#EA580C] bg-white rounded-t-xl'
              : 'border-transparent text-[#5B728A] hover:text-[#0F2A43] hover:bg-white/60'
          }`}
        >
          <span>💬</span>
          <span>{isEnglish ? 'Ask the Professor' : 'اسأل البروفيسور'}</span>
          {chatMessages.length > 1 && (
            <span className="w-2 h-2 rounded-full bg-[#FF7A59]"></span>
          )}
        </button>
      </div>

      {/* TAB CONTENT AREA */}
      <div className="p-4 sm:p-6 space-y-6">
        {/* TAB 1: 5 Sequential Stages of Full Lesson Explanation */}
        {activeTab === 'solution' && (
          <div className="space-y-6">
            {/* Top Pedagogical Structure Banner */}
            <div className="bg-gradient-to-l from-[#E0F2FE]/80 via-[#F0F9FF] to-[#F5F3FF]/80 border border-[#7DD3FC] rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#0F2A43]">
                    {isEnglish ? 'Detailed AI Lesson Walkthrough (5 Core Stages)' : 'الشرح التفصيلي الكامل للدرس (شرح ذكاء اصطناعي متوافق مع المنهج السعودي)'}
                  </h4>
                  <p className="text-[11px] text-[#334155]">
                    {isEnglish
                      ? '1. Concept & Definition ➔ 2. Rules & Formulas ➔ 3. Detailed Steps ➔ 4. Worked Examples ➔ 5. Common Mistakes & Summary'
                      : '١. المفهوم والتعريف ➔ ٢. القواعد والقوانين ➔ ٣. خطوات الحل التفصيلية ➔ ٤. الأمثلة المحلولة ➔ ٥. الأخطاء الشائعة والخلاصة'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <span className="text-[11px] font-bold text-[#0284C7] bg-white px-2.5 py-1 rounded-lg border border-[#BAE6FD]">
                  {isEnglish ? 'Saudi Curriculum Aligned' : 'متوافق مع المنهج السعودي'}
                </span>
              </div>
            </div>

            {/* ١. المفهوم والتعريف — شرح معنى الدرس بأسلوب مبسط وواضح */}
            <div id="stage_1_concept_definition" className="bg-[#F0F9FF]/70 border border-[#BAE6FD] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#38BDF8] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    ١
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? '1. Concept & Definition — Simple & Clear Explanation' : '١. المفهوم والتعريف — شرح معنى الدرس بأسلوب مبسط وواضح'}
                    </h3>
                    <span className="text-[11px] text-[#0284C7]">
                      {isEnglish ? 'Comprehensive walkthrough of lesson meaning step by step' : 'تفكيك معنى الدرس وفكرته الأساسية بأسلوب معلم يشرح الدرس بالتفصيل'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handlePlayAudio(`${currentContent.conceptDefinition ? currentContent.conceptDefinition + '. ' : ''}${currentContent.conceptExplanation}`)}
                  className="p-1.5 rounded-lg bg-white border border-[#BAE6FD] text-[#0284C7] hover:bg-[#E0F2FE] transition-colors cursor-pointer"
                  title={isEnglish ? 'Listen to concept & definition' : 'استمع لشرح المفهوم والتعريف'}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Core Definition Box */}
              {currentContent.conceptDefinition && (
                <div className="bg-white border-r-4 border-r-[#0EA5E9] border border-[#BAE6FD] rounded-xl p-3.5 space-y-1 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{isEnglish ? 'Key Concept Definition:' : 'التعريف الأساسي للمفهوم:'}</span>
                  </div>
                  <p className={`text-xs sm:text-sm text-[#0F2A43] font-semibold leading-relaxed ${isEnglish ? 'font-sans' : ''}`}>
                    {currentContent.conceptDefinition}
                  </p>
                </div>
              )}

              {/* Core Concept Explanation */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
                  <Lightbulb className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>{isEnglish ? 'Core Meaning & Idea of the Lesson:' : 'شرح معنى وفكرة الدرس:'}</span>
                </div>
                <p className={`text-xs sm:text-sm text-[#1E3A5F] leading-relaxed pr-2 font-medium ${isEnglish ? 'font-sans' : ''}`}>
                  {currentContent.conceptExplanation}
                </p>

                {/* Additional Detailed Lesson Walkthrough if present */}
                {currentContent.detailedLessonExplanation && (
                  <div className="mt-2.5 p-3.5 bg-white border border-[#BAE6FD] rounded-xl text-xs sm:text-sm text-[#1E3A5F] leading-relaxed space-y-1.5">
                    <span className="text-[11px] font-bold text-[#0284C7] block">
                      {isEnglish ? '📖 Detailed Teacher Walkthrough:' : '📖 إضاءات وشرح تفصيلي موسّع للدرس:'}
                    </span>
                    <p className={`whitespace-pre-line font-medium ${isEnglish ? 'font-sans' : ''}`}>
                      {currentContent.detailedLessonExplanation}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* ٢. القواعد والقوانين — ما هي القاعدة أو القانون المستخدم في الدرس مذكوراً بوضوح */}
            <div id="stage_2_rules_and_formulas" className="bg-[#F5F3FF]/70 border border-[#DDD6FE] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#A78BFA] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    ٢
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? '2. Rules & Laws — Governing Formula or Rule Clearly Stated' : '٢. القواعد والقوانين — ما هي القاعدة أو القانون المستخدم في الدرس مذكوراً بوضوح'}
                    </h3>
                    <span className="text-[11px] text-[#7C3AED]">
                      {isEnglish ? 'The exact mathematical law, scientific principle, or grammatical rule' : 'القوانين الرياضية أو العلمية أو القواعد النحوية بدلالات الرموز وكيفية تطبيقها'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    const rulesText = (currentContent.rulesAndFormulas && currentContent.rulesAndFormulas.length > 0)
                      ? currentContent.rulesAndFormulas.join('. ')
                      : (isEnglish ? 'Standard curriculum application rule' : 'القاعدة المعتمدة لهذا الدرس');
                    handlePlayAudio(rulesText);
                  }}
                  className="p-1.5 rounded-lg bg-white border border-[#DDD6FE] text-[#7C3AED] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
                  title={isEnglish ? 'Listen to rules & formulas' : 'استمع للقواعد والقوانين'}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {currentContent.rulesAndFormulas && currentContent.rulesAndFormulas.length > 0 ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentContent.rulesAndFormulas.map((rule, idx) => (
                      <div
                        key={idx}
                        className="bg-white border-2 border-[#C4B5FD] rounded-xl p-4 space-y-2 shadow-2xs hover:border-[#8B5CF6] transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#7C3AED] bg-[#F5F3FF] px-2 py-0.5 rounded-md flex items-center gap-1 border border-[#DDD6FE]">
                            <Calculator className="w-3 h-3 text-[#8B5CF6]" />
                            {isEnglish ? `Rule / Law ${idx + 1}` : `القاعدة / القانون ${idx + 1}`}
                          </span>
                          <span className="text-[10px] text-[#5B728A] font-medium">
                            {isEnglish ? 'Governing Formula' : 'قاعدة الدرس'}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm text-[#0F2A43] font-mono font-bold py-1.5 bg-[#F5F3FF]/60 px-3 rounded-lg border border-[#DDD6FE]">
                          {rule}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-3 bg-white border border-[#DDD6FE] rounded-xl text-xs text-[#334155] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {isEnglish
                        ? 'Ensure identifying given values in your question, substituting them directly into the rule, and checking unit consistency.'
                        : 'يُراعى عند تطبيق القاعدة تحديد المعطيات بدقة، ثم التعويض المباشر في القانون مع الانتباه لوحدات القياس والعلامات الإعرابية أو الرياضية.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#DDD6FE] rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#7C3AED]">
                    <Calculator className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>{isEnglish ? 'Fundamental Lesson Principle:' : 'القاعدة الأساسية للدرس:'}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#0F2A43] font-medium leading-relaxed">
                    {isEnglish
                      ? 'Apply direct conceptual principles and step-by-step sequential reasoning aligned with the Saudi curriculum.'
                      : 'تطبيق المفاهيم المنهجية والتدرج بالتحليل المنطقي من المعطيات إلى المطلوب بدقة ووضوح.'}
                  </p>
                </div>
              )}
            </div>

            {/* ٣. الخطوات التفصيلية — كل خطوة مفصولة وواضحة واحدة تلو الأخرى */}
            <div id="stage_3_step_by_step" className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#10B981] to-[#34D399] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    ٣
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? '3. Detailed Steps — Each Step Separated & Crystal Clear' : '٣. الخطوات التفصيلية — كل خطوة مفصولة وواضحة واحدة تلو الأخرى'}
                    </h3>
                    <p className="text-[11px] text-[#059669]">
                      {isEnglish ? 'Step-by-step logic, calculations, and justification of each move' : 'توضيح سبب كل خطوة وتفصيل الحسابات والمعادلات واحدة تلو الأخرى'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const allStepsText = currentContent.stepByStepSolution
                        .map((s) => `Step ${s.stepNumber}: ${s.title}. ${s.explanation}`)
                        .join('. ');
                      handlePlayAudio(allStepsText);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] hover:bg-[#D1FAE5] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{isEnglish ? 'Listen to all steps' : 'استمع للخطوات'}</span>
                  </button>

                  <button
                    onClick={() => {
                      const allOpen = Object.values(expandedSteps).every(Boolean);
                      const nextState: Record<number, boolean> = {};
                      currentContent.stepByStepSolution.forEach((s) => {
                        nextState[s.stepNumber] = !allOpen;
                      });
                      setExpandedSteps(nextState);
                    }}
                    className="text-xs font-bold text-[#059669] hover:text-[#065F46] px-2 py-1 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg transition-colors cursor-pointer"
                  >
                    {Object.values(expandedSteps).every(Boolean)
                      ? (isEnglish ? 'Collapse All' : 'طي الكل')
                      : (isEnglish ? 'Expand All' : 'توسيع الكل')}
                  </button>
                </div>
              </div>

              {/* Steps List */}
              <div className="space-y-3">
                {currentContent.stepByStepSolution.map((step) => {
                  const isOpen = expandedSteps[step.stepNumber] ?? true;
                  return (
                    <div
                      key={step.stepNumber}
                      className="border border-[#A7F3D0] rounded-2xl bg-white overflow-hidden shadow-2xs transition-all hover:border-[#10B981]"
                    >
                      <div className="w-full p-4 flex items-center justify-between text-right bg-[#ECFDF5]/60 transition-colors">
                        <button
                          type="button"
                          onClick={() => toggleStep(step.stepNumber)}
                          className="flex items-center gap-3 flex-1 text-right cursor-pointer hover:opacity-80 transition-opacity"
                        >
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#10B981] to-[#0EA5E9] text-white flex items-center justify-center font-bold text-xs shadow-2xs shrink-0">
                            {step.stepNumber}
                          </span>
                          <span className={`text-xs sm:text-sm font-bold text-[#0F2A43] ${isEnglish ? 'font-sans' : ''}`}>
                            {step.title}
                          </span>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              handlePlayAudio(`${step.title}. ${step.explanation}. ${step.mathOrCode || ''}`);
                            }}
                            className="p-1 text-[#059669] hover:bg-white rounded-md cursor-pointer transition-colors"
                            title={isEnglish ? 'Listen to this step' : 'استمع لهذه الخطوة'}
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStep(step.stepNumber)}
                            className="p-1 text-[#5B728A] hover:bg-white rounded-md cursor-pointer transition-colors"
                            title={isOpen ? 'طي الخطوة' : 'توسيع الخطوة'}
                          >
                            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="p-4 sm:p-5 space-y-3 border-t border-[#D1FAE5] bg-white">
                          <p className={`text-xs sm:text-sm text-[#1E3A5F] leading-relaxed font-medium whitespace-pre-line ${isEnglish ? 'font-sans' : ''}`}>
                            {step.explanation}
                          </p>

                          {/* Math or formula box if present */}
                          {step.mathOrCode && (
                            <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl p-3 font-mono text-xs sm:text-sm font-bold text-[#0F2A43] overflow-x-auto shadow-2xs">
                              {step.mathOrCode}
                            </div>
                          )}

                          {/* Why this step rationalization */}
                          {step.whyThisStep && (
                            <div className="flex items-start gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-2.5 text-[11px] sm:text-xs text-[#065F46]">
                              <span className="font-bold text-[#059669] shrink-0">
                                {isEnglish ? 'Why this step?' : 'لماذا هذه الخطوة؟'}
                              </span>
                              <span className="font-medium">{step.whyThisStep}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Verified Final Answer Box */}
              <div className="bg-gradient-to-br from-[#ECFDF5] via-white to-[#E0F2FE] border-2 border-[#10B981] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#10B981] to-[#0EA5E9] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                        {isEnglish ? 'Final Answer & Solution Pathway' : 'الإجابة النهائية ومسار الحل'}
                      </h3>
                      <span className="text-[11px] text-[#059669]">
                        {isEnglish ? 'The final conclusion reached through the steps' : 'النتيجة التي توصلنا إليها بعد تنفيذ الخطوات'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handlePlayAudio(`${currentContent.finalAnswer}. ${currentContent.howWeReachedResult}`)}
                    className="p-1.5 rounded-lg bg-white border border-[#A7F3D0] text-[#059669] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                    title={isEnglish ? 'Listen to final answer' : 'استمع للإجابة النهائية'}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-white border border-[#A7F3D0] rounded-xl p-4 sm:p-5 text-center shadow-xs">
                  <span className="text-[11px] font-bold text-[#5B728A] block mb-1">
                    {isEnglish ? 'Final Answer:' : 'الإجابة النموذجية:'}
                  </span>
                  <div className="text-base sm:text-xl font-bold text-[#059669] font-mono leading-relaxed">
                    {currentContent.finalAnswer}
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-[#1E3A5F] leading-relaxed bg-white/80 p-3 rounded-xl border border-[#BAE6FD] font-medium">
                  <span className="font-bold text-[#0284C7] block mb-1">
                    {isEnglish ? '💡 How we reached this result:' : '💡 مسار التفكير وكيف وصلنا للنتيجة:'}
                  </span>
                  <p>{currentContent.howWeReachedResult}</p>
                </div>
              </div>
            </div>

            {/* ٤. الأمثلة المحلولة — مثال أو أكثر يوضح كيف نطبق القاعدة */}
            <div id="stage_4_illustrative_examples" className="bg-[#FFF1EC]/70 border border-[#FDBA74] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF7A59] to-[#FB923C] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    ٤
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? '4. Worked Examples — Demonstrating How to Apply the Rule' : '٤. الأمثلة المحلولة — مثالان كاملان أو أكثر يوضحان تطبيق القاعدة'}
                    </h3>
                    <span className="text-[11px] text-[#EA580C]">
                      {isEnglish ? 'Illustrative problems solved step-by-step' : 'أمثلة تطبيقية شارحة بخطوات كاملة توضح كيف نطبق القانون ونصل للحل'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    const examplesText = currentContent.illustrativeExamples && currentContent.illustrativeExamples.length > 0
                      ? currentContent.illustrativeExamples.map((ex) => `${ex.title}: ${ex.exampleProblem}. طريقة الحل: ${ex.workedSolution}`).join('. ')
                      : 'أمثلة تطبيقية لتطبيق القاعدة خطوة بخطوة';
                    handlePlayAudio(examplesText);
                  }}
                  className="p-1.5 rounded-lg bg-white border border-[#FDBA74] text-[#EA580C] hover:bg-[#FFEDD5] transition-colors cursor-pointer"
                  title={isEnglish ? 'Listen to worked examples' : 'استمع للأمثلة المحلولة'}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {currentContent.illustrativeExamples && currentContent.illustrativeExamples.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                  {currentContent.illustrativeExamples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-[#FED7AA] rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs hover:border-[#FF7A59] transition-all"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#FF7A59] to-[#FACC15] text-white flex items-center justify-center text-xs font-bold">
                            {idx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#0F2A43]">
                            {ex.title || (isEnglish ? `Worked Example ${idx + 1}` : `مثال تطبيقي محلول ${idx + 1}`)}
                          </span>
                        </div>
                        <span className="text-[10px] px-2.5 py-1 rounded-md bg-[#FFF1EC] text-[#EA580C] font-bold border border-[#FDBA74]">
                          {isEnglish ? 'Worked Example' : 'مثال تطبيقي محلول'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-bold text-[#5B728A] block">
                          {isEnglish ? 'Problem Statement:' : 'مسألة المثال:'}
                        </span>
                        <p className={`text-xs sm:text-sm text-[#0F2A43] font-medium bg-[#FFFBEB]/70 p-3 rounded-xl border border-[#FDE68A] ${isEnglish ? 'font-sans' : ''}`}>
                          {ex.exampleProblem}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-bold text-[#EA580C] block">
                          {isEnglish ? 'How the rule is applied step-by-step:' : 'طريقة تطبيق القاعدة والحل خطوة بخطوة:'}
                        </span>
                        <div className="text-xs sm:text-sm text-[#1E3A5F] font-mono leading-relaxed bg-[#F0F9FF]/60 p-3 rounded-xl border border-[#BAE6FD]">
                          <p className="whitespace-pre-line">{ex.workedSolution}</p>
                        </div>
                      </div>

                      {ex.teacherNotes && (
                        <div className="text-xs text-[#92400E] bg-[#FFFBEB] p-2.5 rounded-xl border border-[#FDE68A] flex items-start gap-2">
                          <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-[#F59E0B]" />
                          <span className="font-medium">{ex.teacherNotes}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                /* Fallback example card if no illustrativeExamples array returned */
                <div className="bg-white border border-[#FED7AA] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F2A43]">
                      {isEnglish ? 'Illustrative Application Example' : 'مثال تطبيقي مباشر لتثبيت القاعدة'}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#FFF1EC] text-[#EA580C] font-bold border border-[#FDBA74]">
                      {isEnglish ? 'Application' : 'تطبيق القاعدة'}
                    </span>
                  </div>
                  <p className="text-xs text-[#334155] font-medium bg-[#FFFBEB]/70 p-3 rounded-lg border border-[#FDE68A]">
                    {currentContent.extractedQuestion}
                  </p>
                  <div className="text-xs text-[#1E3A5F] font-mono bg-[#F0F9FF]/60 p-3 rounded-lg border border-[#BAE6FD] space-y-1">
                    <span className="font-bold text-[#0284C7] block font-sans">
                      {isEnglish ? 'Application of Rule:' : 'التطبيق النموذجي للقاعدة:'}
                    </span>
                    <p>{currentContent.howWeReachedResult}</p>
                  </div>
                </div>
              )}
            </div>

            {/* ٥. الأخطاء الشائعة والخلاصة */}
            <div id="stage_5_lesson_summary" className="bg-[#FFFBEB]/80 border border-[#FDE68A] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#FACC15] text-[#0F2A43] flex items-center justify-center font-bold text-sm shadow-xs">
                    ٥
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? '5. Common Mistakes & Lesson Summary' : '٥. الأخطاء الشائعة والخلاصة الختامية'}
                    </h3>
                    <span className="text-[11px] text-[#B45309]">
                      {isEnglish ? 'Watch out for pitfalls and review key takeaways at the end' : 'أبرز الأخطاء التي يقع فيها الطلاب مع خلاصة مركّزة في نهاية الدرس'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handlePlayAudio(`${currentContent.lessonSummary || currentContent.howWeReachedResult}. ${currentContent.professorTip}`)}
                  className="p-1.5 rounded-lg bg-white border border-[#FDE68A] text-[#D97706] hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                  title={isEnglish ? 'Listen to lesson summary' : 'استمع للخلاصة والنصيحة'}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Common mistakes inside Stage 5 */}
              {currentContent.commonMistakes && currentContent.commonMistakes.length > 0 && (
                <div className="bg-[#FFF1EC]/80 border border-[#FDBA74] rounded-xl p-4 space-y-2 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#C2410C]">
                    <AlertTriangle className="w-4 h-4 text-[#FF7A59]" />
                    <span>{isEnglish ? 'Common Mistakes to Avoid:' : 'أخطاء شائعة تجنّبها عند الحل:'}</span>
                  </div>
                  <ul className="space-y-1.5 pr-4 text-xs sm:text-sm text-[#1E3A5F] font-medium list-disc list-inside">
                    {currentContent.commonMistakes.map((mistake, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {mistake}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Short Summary Box */}
              <div className="bg-white border-r-4 border-r-[#F59E0B] border border-[#FDE68A] rounded-xl p-4 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#D97706]">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isEnglish ? 'Core Lesson Takeaways:' : 'خلاصة الدرس المركّزة:'}</span>
                </div>
                <p className={`text-xs sm:text-sm text-[#0F2A43] font-semibold leading-relaxed whitespace-pre-line ${isEnglish ? 'font-sans' : ''}`}>
                  {currentContent.lessonSummary || currentContent.howWeReachedResult || (isEnglish ? 'Mastered the core concept, rules, and application steps.' : 'تم استيعاب المفهوم، والقوانين، وخطوات الحل والأمثلة التطبيقية.')}
                </p>
              </div>

              {/* Professor's Golden Exam Tip */}
              <div className="bg-gradient-to-l from-[#F5F3FF] to-[#E0F2FE]/70 border border-[#C4B5FD] rounded-xl p-4 flex items-start gap-3 shadow-2xs">
                <span className="text-2xl shrink-0">✨</span>
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                    {isEnglish ? "Professor's Golden Exam Tip:" : 'نصيحة البروفيسور الذهبية للاختبارات (نافس/قدرات/نهائي):'}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#1E3A5F] leading-relaxed font-medium">
                    {currentContent.professorTip}
                  </p>
                </div>
              </div>

              {/* Trust line — أمانة المحتوى: the textbook is always the reference */}
              <p className="text-center text-[11px] leading-relaxed text-[#64748B] px-2">
                {isEnglish
                  ? 'This explanation is a study aid — your textbook and the official Ain platform are always the primary reference.'
                  : 'هذا الشرح مساعدٌ على الفهم، والمرجع الأول دائمًا كتابك المدرسي ومنصة عين الرسمية.'}
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: Deep Understanding, Saudi Context & Vocabulary */}
        {activeTab === 'deep_understanding' && (
          <div className="space-y-6">
            {/* Real World Connection in Saudi Context */}
            {currentContent.realWorldConnection && (
              <div className="bg-[#ECFDF5]/70 border border-[#A7F3D0] rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white text-[#059669] flex items-center justify-center font-bold text-sm border border-[#A7F3D0]">
                    🇸🇦
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? 'Real-World Connection & Saudi Applications' : 'الربط بالحياة الواقعية والمشاريع الوطنية في المملكة'}
                    </h3>
                    <span className="text-[11px] text-[#059669]">
                      {isEnglish ? 'Connecting theory to daily life & Saudi Vision 2030' : 'لماذا نتعلم هذا المفهوم وكيف يُطبق في الواقع'}
                    </span>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-[#1E3A5F] leading-relaxed pr-2 font-medium">
                  {currentContent.realWorldConnection}
                </p>
              </div>
            )}

            {/* Key Terms and Vocabulary */}
            {currentContent.keyTermsSimplified && currentContent.keyTermsSimplified.length > 0 && (
              <div className="bg-white border border-[#BAE6FD] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center font-bold text-sm border border-[#BAE6FD]">
                    📖
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                      {isEnglish ? 'Vocabulary & Key Terms Simplified' : 'قاموس المفاهيم والمصطلحات الصعبة وتوضيحها'}
                    </h3>
                    <span className="text-[11px] text-[#0284C7]">
                      {isEnglish ? 'Key terms with simplified explanations' : 'تفكيك الكلمات المعقدة إلى معانٍ يومية يسيرة'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {currentContent.keyTermsSimplified.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#DDD6FE] rounded-2xl p-4 bg-[#F5F3FF]/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[#7C3AED]">
                          {item.term}
                        </span>
                        {item.englishOrPronunciation && (
                          <span className="text-[11px] font-mono font-bold text-[#0284C7] bg-white px-2 py-0.5 rounded-md border border-[#BAE6FD]">
                            {item.englishOrPronunciation}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#1E3A5F] leading-relaxed font-medium">
                        {item.simpleMeaning}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Common Pitfalls / Mistakes to Avoid */}
            {currentContent.commonMistakes && currentContent.commonMistakes.length > 0 && (
              <div className="bg-[#FFF1EC]/80 border border-[#FDBA74] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#FF7A59]" />
                  <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                    {isEnglish ? 'Common Pitfalls & Mistakes to Avoid:' : 'أخطاء شائعة يقع فيها الطلاب في هذا النوع من الأسئلة:'}
                  </h3>
                </div>
                <ul className="space-y-2 pr-4 text-xs sm:text-sm text-[#1E3A5F] font-medium list-disc list-inside">
                  {currentContent.commonMistakes.map((mistake, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {mistake}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Interactive Practice & Quiz */}
        {activeTab === 'quiz' && (
          <InteractiveQuiz
            practiceQuestion={currentContent.practiceQuestion || explanation.practiceQuestion}
            quizData={quizData}
            onGenerateFullQuiz={onGenerateQuiz}
            isLoadingQuiz={isLoadingQuiz}
          />
        )}

        {/* TAB 4: Flashcards */}
        {activeTab === 'flashcards' && (
          <FlashcardsView
            flashcards={flashcards}
            onGenerateFlashcards={onGenerateFlashcards}
            isLoading={isLoadingFlashcards}
          />
        )}

        {/* TAB 5: Live Chat with Professor */}
        {activeTab === 'chat' && (
          <ProfessorChat
            messages={chatMessages}
            onSendMessage={onSendChatMessage}
            isLoading={isLoadingChat}
            gender={gender}
          />
        )}

        {/* OFFICIAL SOURCE LINKS (Shown ONCE at the bottom of the result) */}
        <div className="mt-8 rounded-2xl bg-gradient-to-br from-[#F0F9FF] via-white to-[#F5F3FF] border border-[#BAE6FD] p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#10B981] to-[#0EA5E9] text-white flex items-center justify-center shadow-xs shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                    {isEnglish ? 'Official Sources' : 'روابط المصادر الرسمية'}
                  </h3>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#10B981]" />
                    <span>{isEnglish ? 'AI explanation aligned with Saudi curriculum' : 'شرح ذكاء اصطناعي متوافق مع المنهج السعودي'}</span>
                  </span>
                </div>
                <p className="text-[11px] text-[#5B728A] mt-0.5">
                  {isEnglish
                    ? 'Official grade/book source: Kottby (www.kottby.net) • Secondary reference: Maktabati'
                    : 'المصدر الرسمي للصف/الكتاب: منصة كتبي (www.kottby.net) • ومرجع ثانٍ: منصة مكتبتي'}
                </p>
              </div>
            </div>

            {explanation.ktbbyReference?.sourceUrl && (
              <a
                href={explanation.ktbbyReference.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-gradient-to-l from-[#0EA5E9] to-[#0284C7] hover:from-[#0284C7] hover:to-[#7C3AED] text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer self-start sm:self-auto shrink-0"
              >
                <span>{isEnglish ? 'Open Official Source on kottby.net' : 'فتح المصدر الرسمي في كتبي'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#0F2A43] pt-1">
            <span className="bg-[#F0F9FF] px-2.5 py-1 rounded-lg border border-[#BAE6FD] font-semibold">
              {explanation.ktbbyReference?.officialBookTitle || `مقرر ${explanation.subjectIdentified || explanation.subject}`}
            </span>
            {(explanation.ktbbyReference?.unitChapter || explanation.unitChapter) && (
              <span className="bg-[#F5F3FF] px-2.5 py-1 rounded-lg border border-[#DDD6FE] font-semibold">
                {explanation.ktbbyReference?.unitChapter || explanation.unitChapter}
              </span>
            )}
            <span className="bg-[#ECFDF5] px-2.5 py-1 rounded-lg border border-[#A7F3D0] font-semibold">
              {explanation.gradeIdentified || explanation.grade}
            </span>
            {explanation.ktbbyReference?.pageNumber && String(explanation.ktbbyReference.pageNumber).trim() !== '' && (
              <span className="bg-[#FFFBEB] px-2.5 py-1 rounded-lg border border-[#FDE68A] font-semibold">
                صفحة {explanation.ktbbyReference.pageNumber}
              </span>
            )}
          </div>

          {explanation.ktbbyReference?.verifiedSummary && (
            <p className="text-[11px] text-[#5B728A] leading-relaxed">
              {explanation.ktbbyReference.verifiedSummary}
            </p>
          )}
        </div>

        {/* Closing Dedication Card - Prominent on Board and Printed Worksheets */}
        <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#F0F9FF] via-[#F5F3FF] to-[#FFFBEB] border border-[#BAE6FD] text-center space-y-1.5 shadow-2xs">
          <p className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
            هذا التطبيق خالص لوجه الله تعالى
          </p>
          <p className="text-xs text-[#0284C7] font-semibold">
            أهدى أجره وثوابه عني وعن والديَّ وعن جميع أسرتي — المهندس أحمد هليل الذبياني
          </p>
          <p className="text-[11px] text-[#5B728A]">
            أسأل الله أن يتقبل ويجعله صدقة جارية. والحمد لله رب العالمين.
          </p>
        </div>
      </div>
    </div>
  );
};
