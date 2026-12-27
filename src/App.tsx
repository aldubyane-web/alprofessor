import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { ProfessorAvatar } from './components/ProfessorAvatar';
import { GradeSubjectSelector } from './components/GradeSubjectSelector';
import { QuestionInputSection } from './components/QuestionInputSection';
import { ProfessorBoard } from './components/ProfessorBoard';
import { SavedExplanationsModal } from './components/SavedExplanationsModal';
import { DedicationSection } from './components/DedicationSection';
import {
  ChatMessage,
  Flashcard,
  GenderKey,
  ProfessorExplanation,
  QuizData,
  StageKey,
  ExtractedImageMetadata,
  IenScanInfo,
} from './types';
import { GRADES_LIST } from './data/curriculumData';
import { ProfessorSpeaker } from './utils/speech';
import { startAppUpdateCheck } from './utils/appUpdate';
import {
  explainLesson,
  analyzeImage,
  fetchKottbyLesson,
  generateQuiz,
  generateFlashcards,
  askProfessor,
} from './services/geminiService';
import { Sparkles, AlertCircle, BookOpen, RotateCcw } from 'lucide-react';

const SAVED_EXPLANATIONS_KEY = 'alprofessor_saved_explanations_v1';
const PREFS_KEY = 'alprofessor_user_prefs_v1';

export default function App() {
  // User Profile & Curriculum Configuration
  const [stage, setStage] = useState<StageKey>('middle');
  const [grade, setGrade] = useState<string>('الصف الثاني متوسط');
  const [subject, setSubject] = useState<string>('math');
  const [term, setTerm] = useState<string>('الفصل الثاني');
  const [gender, setGender] = useState<GenderKey>('boy');

  // Explanation State
  const [currentExplanation, setCurrentExplanation] = useState<ProfessorExplanation | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamPreview, setStreamPreview] = useState<{ title?: string; text: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [explanationMode, setExplanationMode] = useState<string>('comprehensive');
  const [lastRequestPayload, setLastRequestPayload] = useState<{
    image?: string;
    text?: string;
    mode: string;
    metadata?: ExtractedImageMetadata;
    isManualConfirmed?: boolean;
    ienScan?: IenScanInfo;
  } | null>(null);

  // Active Sub-features for the current explanation
  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState<boolean>(false);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoadingFlashcards, setIsLoadingFlashcards] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isLoadingChat, setIsLoadingChat] = useState<boolean>(false);

  // Saved Explanations State
  const [savedExplanations, setSavedExplanations] = useState<ProfessorExplanation[]>([]);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [isDedicationModalOpen, setIsDedicationModalOpen] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // App Update Banner State: the deployed bundle detected as newer than
  // the one this page is running, and the version the user dismissed.
  const [pendingUpdate, setPendingUpdate] = useState<string | null>(null);
  const [dismissedUpdate, setDismissedUpdate] = useState<string | null>(null);

  // Load Saved Preferences and Explanations on mount
  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem(PREFS_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs);
        const savedStage: StageKey | undefined =
          parsed.stage === 'elementary' || parsed.stage === 'middle' || parsed.stage === 'high'
            ? parsed.stage
            : undefined;
        const matchedGrade = parsed.grade
          ? GRADES_LIST.find((g) => g.name === parsed.grade)
          : undefined;
        if (matchedGrade) {
          setStage(matchedGrade.stage);
          setGrade(matchedGrade.name);
        } else if (savedStage) {
          setStage(savedStage);
          if (parsed.grade) setGrade(parsed.grade);
        } else if (parsed.grade) {
          setGrade(parsed.grade);
        }
        if (parsed.subject) setSubject(parsed.subject);
        if (parsed.gender) setGender(parsed.gender);
        if (parsed.term) setTerm(parsed.term);
      }

      const savedList = localStorage.getItem(SAVED_EXPLANATIONS_KEY);
      if (savedList) {
        setSavedExplanations(JSON.parse(savedList));
      }
    } catch (e) {
      console.warn('Failed to load local storage:', e);
    }
  }, []);

  // Save Preferences when changed
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ stage, grade, subject, gender, term })
      );
    } catch (e) {
      console.warn('Failed to save preferences:', e);
    }
  }, [stage, grade, subject, gender, term]);

  // Speech state sync
  useEffect(() => {
    const unsubscribe = ProfessorSpeaker.subscribe((st) => {
      setIsSpeaking(st.isPlaying && !st.isPaused);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Check URL hash for direct dedication view
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#dedication') {
        setIsDedicationModalOpen(true);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Watch for newer deployed builds while this page stays open. Students
  // keep the app open for hours, so without this check a fix would never
  // reach them until they happen to reload on their own.
  useEffect(() => {
    return startAppUpdateCheck((newBundle) => setPendingUpdate(newBundle));
  }, []);

  // Submit Question or Photo to the Professor
  const handleExplainRequest = async (payload: {
    image?: string;
    text?: string;
    mode: string;
    metadata?: ExtractedImageMetadata;
    isManualConfirmed?: boolean;
    ienScan?: IenScanInfo;
  }) => {
    setLastRequestPayload(payload);
    setExplanationMode(payload.mode || 'comprehensive');
    setIsLoading(true);
    setStreamPreview(null);
    setErrorMessage(null);
    ProfessorSpeaker.stop();
    setIsSpeaking(false);

    // Photo identification gate: a raw photo (not from a barcode scan or a
    // manual metadata flow) is first READ on its own — subject, stage, grade,
    // series, unit and title identified from the page itself, exactly like
    // the barcode path identifies its lesson. The explanation then runs once,
    // locked to that single identification, so repeated attempts cannot
    // scatter across subjects or grades.
    let effectiveMetadata = payload.metadata;
    let photoCorrection: { corrected: boolean; note: string } | null = null;
    if (payload.image && !payload.metadata && !payload.ienScan) {
      setStreamPreview({ text: 'جارٍ قراءة صفحة الكتاب وتحديد الدرس بدقة...' });
      try {
        const idResult = await analyzeImage({
          image: payload.image,
          selectedStage: stage,
          selectedGrade: grade,
          selectedSubject: subject,
          selectedTerm: term,
          selectedDivision: 'عام',
        });
        if (idResult.success) {
          const d = idResult.data;
          effectiveMetadata = {
            stage: d.stageIdentified as StageKey,
            grade: d.gradeIdentified,
            division: d.divisionIdentified,
            subject: d.subjectIdentified,
            term: d.termIdentified,
            pageNumber: d.pageNumber,
            unitNumber: d.unitNumber,
            unitTitle: d.unitTitle,
            bookSeries: d.bookSeries,
            isUnitPrintedClearly: d.isUnitPrintedClearly,
            isBookSeriesPrintedClearly: d.isBookSeriesPrintedClearly,
            detectedTitle: d.detectedTitle,
            extractedQuestion: d.extractedQuestion,
          };
          if (d.correctedFromPhoto && d.correctionNote) {
            photoCorrection = { corrected: true, note: d.correctionNote };
          }
        }
      } catch (idErr) {
        console.warn('Photo identification step failed; continuing with current selections.', idErr);
      }
    }

    const activeStage = effectiveMetadata?.stage || stage;
    const activeGrade = effectiveMetadata?.grade || grade;
    const activeSubject = effectiveMetadata?.subject || subject;
    const activeDivision = effectiveMetadata?.division || 'عام';
    const activeTerm = effectiveMetadata?.term || term;
    const activePage = effectiveMetadata?.pageNumber;

    try {
      const json = await explainLesson({
        image: payload.image,
        text: payload.text,
        stage: activeStage,
        grade: activeGrade,
        subject: activeSubject,
        gender,
        mode: payload.mode,
        term: activeTerm,
        division: activeDivision,
        pageNumber: activePage,
        unitNumber: effectiveMetadata?.unitNumber,
        unitTitle: effectiveMetadata?.unitTitle,
        lessonTitleHint: effectiveMetadata?.detectedTitle,
        bookSeries: effectiveMetadata?.bookSeries,
        isManualConfirmed: payload.isManualConfirmed || false,
        onProgress: (progress) => setStreamPreview(progress),
      });

      if (!json.success) {
        throw new Error(json.error || 'فشل في الحصول على شرح البروفيسور. يرجى المحاولة مرة أخرى.');
      }

      // The locked identification (photo gate / barcode / manual metadata)
      // governs this result's stage, grade, subject and term.
      const finalStage: StageKey = activeStage;
      const finalGrade: string = activeGrade;
      const finalSubject: string = activeSubject;
      const finalTerm: string = activeTerm;

      setStage(finalStage);
      setGrade(finalGrade);
      setSubject(finalSubject);
      setTerm(finalTerm);

      const explanationData: ProfessorExplanation = {
        ...json.data,
        subjectCorrectedFromPhoto:
          photoCorrection?.corrected || json.data.subjectCorrectedFromPhoto || false,
        subjectCorrectionNote:
          photoCorrection?.note || json.data.subjectCorrectionNote || '',
        id: `exp_${Date.now()}`,
        timestamp: Date.now(),
        imagePreview: payload.image,
        ienScan: payload.ienScan,
        stage: finalStage,
        grade: finalGrade,
        subject: finalSubject,
        gender,
        isManualOverride: payload.isManualConfirmed,
      };

      setCurrentExplanation(explanationData);
      setQuizData(null);
      setFlashcards([]);
      setChatMessages([
        {
          id: `msg_${Date.now()}`,
          sender: 'professor',
          text: `${json.data.professorGreeting}\n\nتم إعداد شرح ذكاء اصطناعي مطوّل ومفصّل متوافق مع المنهج السعودي لدرس «${json.data.detectedTitle}» (${json.data.ktbbyReference?.officialBookTitle || 'المنهج السعودي'}). رابط المصدر الرسمي للصف/الكتاب متاح عبر منصة «كتبي»، مع الإشارة إلى «منصة مكتبتي» كمرجع ثانٍ. تصفح المراحل الخمس، وإذا كان لديك أي سؤال إضافي أنا هنا معك خطوة بخطوة!`,
          timestamp: Date.now(),
        },
      ]);

      // Scroll to explanation board smoothly
      setTimeout(() => {
        const boardEl = document.getElementById('professor_board_container');
        if (boardEl) {
          boardEl.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'تعذر الاتصال بالبروفيسور. اضغط على زر إعادة المحاولة.');
    } finally {
      setIsLoading(false);
      setStreamPreview(null);
    }
  };

  // Dedicated Direct Gateway to Kottby (kottby.net)
  // Strictly connects: Stage -> Grade -> Term -> Subject -> Kottby official binding
  // Fetches full text, details, and solutions without summarization, 100% textbook matching
  const handleFetchFromKottbyDirectly = async (lessonTitle?: string, customQuestion?: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    ProfessorSpeaker.stop();
    setIsSpeaking(false);

    try {
      const json = await fetchKottbyLesson({
        stage,
        grade,
        subject,
        term,
        division: 'عام',
        gender,
        lessonTitle: lessonTitle || '',
        customQuestion: customQuestion || '',
      });

      if (!json.success) {
        throw new Error(json.error || 'تعذر إعداد شرح الدرس حالياً. يرجى المحاولة مرة أخرى.');
      }

      const explanationData: ProfessorExplanation = {
        ...json.data,
        id: `exp_kottby_${Date.now()}`,
        timestamp: Date.now(),
        stage,
        grade,
        subject,
        gender,
        isManualOverride: true,
      };

      setCurrentExplanation(explanationData);
      setQuizData(null);
      setFlashcards([]);
      setChatMessages([
        {
          id: `msg_${Date.now()}`,
          sender: 'professor',
          text: `${json.data.professorGreeting}\n\n✅ تم إعداد شرح ذكاء اصطناعي مطوّل ومفصّل متوافق مع المنهج السعودي لدرس «${json.data.detectedTitle}» (${json.data.ktbbyReference?.officialBookTitle || 'مقرر المنهج السعودي'}).\n🔗 رابط المصدر الرسمي للصف/الكتاب متوفر في منصة «كتبي»، مع الإشارة إلى «منصة مكتبتي» كمرجع ثانٍ.\n\n📌 المراحل الخمس المعروضة الآن:\n١. المفهوم والتعريف الموسّع\n٢. القواعد والقوانين ودلالاتها\n٣. خطوات الحل التفصيلية بخطوات فرعية\n٤. مثالان محلولان كاملان على الأقل\n٥. الأخطاء الشائعة والخلاصة الختامية.`,
          timestamp: Date.now(),
        },
      ]);

      setTimeout(() => {
        const boardEl = document.getElementById('professor_board_container');
        if (boardEl) {
          boardEl.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'تعذر إعداد شرح الدرس حالياً، يرجى المحاولة بعد قليل.');
    } finally {
      setIsLoading(false);
    }
  };

  // Generate Full Quiz for current explanation
  const handleGenerateQuiz = async () => {
    if (!currentExplanation) return;
    setIsLoadingQuiz(true);
    try {
      const data = await generateQuiz({
        topic: currentExplanation.detectedTitle,
        context: {
          question: currentExplanation.extractedQuestion,
          concept: currentExplanation.conceptExplanation,
          steps: currentExplanation.stepByStepSolution,
        },
        grade: currentExplanation.grade,
        subject: currentExplanation.subjectIdentified || subject,
        count: 3,
      });
      if (data.success && data.data) {
        setQuizData(data.data);
      }
    } catch (e) {
      console.error('Quiz generation failed:', e);
    } finally {
      setIsLoadingQuiz(false);
    }
  };

  // Generate Flashcards for current explanation
  const handleGenerateFlashcards = async () => {
    if (!currentExplanation) return;
    setIsLoadingFlashcards(true);
    try {
      const data = await generateFlashcards({
        topic: currentExplanation.detectedTitle,
        context: {
          question: currentExplanation.extractedQuestion,
          rules: currentExplanation.rulesAndFormulas,
          concept: currentExplanation.conceptExplanation,
        },
        subject: currentExplanation.subjectIdentified || subject,
      });
      if (data.success && data.data?.flashcards) {
        setFlashcards(data.data.flashcards);
      }
    } catch (e) {
      console.error('Flashcards generation failed:', e);
    } finally {
      setIsLoadingFlashcards(false);
    }
  };

  // Send Follow-up Chat Message to the Professor
  const handleSendChatMessage = async (userText: string) => {
    if (!currentExplanation) return;

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: Date.now(),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setIsLoadingChat(true);

    try {
      const historyPayload = chatMessages.map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        text: m.text,
      }));

      const data = await askProfessor({
        question: userText,
        contextData: {
          title: currentExplanation.detectedTitle,
          question: currentExplanation.extractedQuestion,
          definition: currentExplanation.conceptDefinition,
          concept: currentExplanation.conceptExplanation,
          detailedLesson: currentExplanation.detailedLessonExplanation,
          rules: currentExplanation.rulesAndFormulas,
          steps: currentExplanation.stepByStepSolution,
          examples: currentExplanation.illustrativeExamples,
          commonMistakes: currentExplanation.commonMistakes,
          summary: currentExplanation.lessonSummary,
          finalAnswer: currentExplanation.finalAnswer,
        },
        conversationHistory: historyPayload,
        stage,
        grade,
        subject,
        gender,
      });

      if (data.success && data.answer) {
        const profMsg: ChatMessage = {
          id: `prof_${Date.now()}`,
          sender: 'professor',
          text: data.answer,
          timestamp: Date.now(),
        };
        setChatMessages((prev) => [...prev, profMsg]);
      }
    } catch (e) {
      console.error('Chat follow-up error:', e);
    } finally {
      setIsLoadingChat(false);
    }
  };

  // Toggle Save/Bookmark for current explanation
  const handleToggleSave = () => {
    if (!currentExplanation) return;

    const isAlreadySaved = savedExplanations.some((item) => item.id === currentExplanation.id);
    let updatedList: ProfessorExplanation[];

    if (isAlreadySaved) {
      updatedList = savedExplanations.filter((item) => item.id !== currentExplanation.id);
    } else {
      updatedList = [currentExplanation, ...savedExplanations];
    }

    setSavedExplanations(updatedList);
    try {
      localStorage.setItem(SAVED_EXPLANATIONS_KEY, JSON.stringify(updatedList));
    } catch (e) {
      console.warn('Failed to save to local storage:', e);
    }
  };

  // Delete an explanation from saved list
  const handleDeleteSaved = (id: string) => {
    const updatedList = savedExplanations.filter((item) => item.id !== id);
    setSavedExplanations(updatedList);
    try {
      localStorage.setItem(SAVED_EXPLANATIONS_KEY, JSON.stringify(updatedList));
    } catch (e) {
      console.warn(e);
    }
  };

  // Select a saved explanation to view
  const handleSelectSaved = (item: ProfessorExplanation) => {
    setCurrentExplanation(item);
    setStage(item.stage);
    setGrade(item.grade);
    setSubject(item.subject);
    setQuizData(null);
    setFlashcards([]);
    setChatMessages([
      {
        id: `msg_${Date.now()}`,
        sender: 'professor',
        text: `أهلاً بك مجدداً! فتحنا شروحات ${item.detectedTitle} التي حفظتها سابقاً.`,
        timestamp: Date.now(),
      },
    ]);
  };

  // Start new clean session
  const handleNewSession = () => {
    setCurrentExplanation(null);
    setQuizData(null);
    setFlashcards([]);
    setChatMessages([]);
    setErrorMessage(null);
    ProfessorSpeaker.stop();
    setIsSpeaking(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isCurrentSaved = !!currentExplanation && savedExplanations.some((x) => x.id === currentExplanation.id);

  const showUpdateBanner = !!pendingUpdate && pendingUpdate !== dismissedUpdate;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F9FF] via-[#FFFFFF] to-[#F5F3FF] flex flex-col font-['Tajawal',sans-serif] text-[#1E3A5F]">
      {/* App Update Banner: a newer build was deployed while this page
          stayed open. Never auto-reloads — the student taps when ready. */}
      {showUpdateBanner && (
        <div className="sticky top-0 z-[100] bg-gradient-to-l from-[#0284C7] to-[#0EA5E9] text-white shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-center gap-3">
            <p className="text-sm sm:text-base font-bold">✨ وصل تحديث جديد للتطبيق</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-white text-[#0284C7] text-sm font-black px-4 py-1.5 rounded-full shadow-sm hover:bg-sky-50 active:scale-95 transition shrink-0"
            >
              تحديث الآن
            </button>
            <button
              type="button"
              aria-label="إخفاء تنبيه التحديث"
              onClick={() => setDismissedUpdate(pendingUpdate)}
              className="text-white/90 hover:text-white text-lg leading-none px-1.5 py-1 rounded-full hover:bg-white/15 transition shrink-0"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <Header
        stage={stage}
        grade={grade}
        subject={subject}
        gender={gender}
        onGenderToggle={() => setGender(gender === 'boy' ? 'girl' : 'boy')}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
        savedCount={savedExplanations.length}
        onNewSession={handleNewSession}
        onOpenDedication={() => setIsDedicationModalOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Clean Single-Flow Home Screen: Track row + Photo button + Lesson input + Track chips */}
        <QuestionInputSection
          stage={stage}
          grade={grade}
          subject={subject}
          term={term}
          explanationMode={explanationMode}
          onSelectStage={setStage}
          onSelectGrade={setGrade}
          onSelectSubject={setSubject}
          onSubmit={handleExplainRequest}
          isLoading={isLoading}
        />

        {/* Live progress while the Professor writes: staged status first,
            then the explanation text itself streaming in progressively */}
        {isLoading && (
          <div
            id="explanation_loading_card"
            className="max-w-3xl mx-auto bg-white border border-[#BAE6FD] rounded-3xl shadow-sm p-5 space-y-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 border-[3px] border-[#0EA5E9] border-t-transparent rounded-full animate-spin shrink-0"></div>
              <p className="text-sm font-black text-[#0F2A43]">
                {streamPreview?.text
                  ? 'البروفيسور يكتب الشرح الآن…'
                  : lastRequestPayload?.image
                  ? 'جارٍ قراءة الصورة وتحديد الدرس…'
                  : 'جارٍ تجهيز الشرح…'}
              </p>
            </div>
            {streamPreview?.title && (
              <h3 className="text-base font-black text-[#0284C7]">{streamPreview.title}</h3>
            )}
            {streamPreview?.text && (
              <p className="text-sm leading-8 text-[#334155] whitespace-pre-wrap">
                {streamPreview.text}
              </p>
            )}
          </div>
        )}

        {/* Error Alert if any */}
        {errorMessage && (
          <div className="max-w-3xl mx-auto bg-red-50/90 border border-red-200 text-red-900 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
            <div className="flex items-center gap-3 flex-1">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <div className="text-xs sm:text-sm font-medium leading-relaxed">{errorMessage}</div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              {lastRequestPayload && (
                <button
                  onClick={() => handleExplainRequest(lastRequestPayload)}
                  disabled={isLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة المحاولة الآن</span>
                </button>
              )}
              <button
                onClick={() => setErrorMessage(null)}
                className="px-2.5 py-1.5 text-xs text-red-700 hover:bg-red-100 rounded-lg font-bold transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}

        {/* The Master Professor Explanation Board */}
        {currentExplanation && (
          <div id="professor_board_container" className="pt-2">
            <ProfessorBoard
              explanation={currentExplanation}
              onSaveBookmark={handleToggleSave}
              isSaved={isCurrentSaved}
              quizData={quizData}
              onGenerateQuiz={handleGenerateQuiz}
              isLoadingQuiz={isLoadingQuiz}
              flashcards={flashcards}
              onGenerateFlashcards={handleGenerateFlashcards}
              isLoadingFlashcards={isLoadingFlashcards}
              chatMessages={chatMessages}
              onSendChatMessage={handleSendChatMessage}
              isLoadingChat={isLoadingChat}
              gender={gender}
              onUpdateExplanation={setCurrentExplanation}
              explanationMode={explanationMode}
              isLoadingRegenerate={isLoading}
              onChangeExplanationMode={(newMode) => {
                setExplanationMode(newMode);
                if (lastRequestPayload) {
                  handleExplainRequest({ ...lastRequestPayload, mode: newMode });
                } else {
                  handleExplainRequest({
                    image: currentExplanation.imagePreview,
                    text: currentExplanation.extractedQuestion || currentExplanation.detectedTitle,
                    mode: newMode,
                  });
                }
              }}
            />
          </div>
        )}
      </main>

      {/* Saved Explanations Modal */}
      <SavedExplanationsModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        savedList={savedExplanations}
        onSelectExplanation={handleSelectSaved}
        onDeleteExplanation={handleDeleteSaved}
      />

      {/* Dedication Modal */}
      {isDedicationModalOpen && (
        <DedicationSection
          variant="modal"
          onClose={() => setIsDedicationModalOpen(false)}
        />
      )}

      {/* Footer */}
      <footer className="mt-10 bg-white/95 border-t border-[#BAE6FD] py-8 text-center text-xs text-[#5B728A]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col items-center justify-center gap-4">
          <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-3 border-b border-[#E0F2FE] pb-4">
            <div className="flex items-center gap-2 font-bold text-[#0F2A43]">
              <span className="text-[#0284C7] font-['Readex_Pro',sans-serif]">🎓 «البروفيسور المُعلّم»</span>
              <span>— المساعد التعليمي الذكي للمناهج السعودية</span>
            </div>
            <button
              onClick={() => setIsDedicationModalOpen(true)}
              className="text-[11px] font-bold text-[#7C3AED] hover:text-[#0284C7] underline flex items-center gap-1 cursor-pointer"
            >
              <span>خاتمة التطبيق وإهداء العمل (المهندس أحمد هليل الذبياني)</span>
            </button>
          </div>

          <p className="text-[#64748B] text-[11px]">
            المرحلة الابتدائية • المرحلة المتوسطة • المرحلة الثانوية (مسارات) • بنين وبنات • هذا التطبيق خالص لوجه الله تعالى
          </p>
        </div>
      </footer>
    </div>
  );
}
