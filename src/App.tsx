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
} from './types';
import { GRADES_LIST } from './data/curriculumData';
import { ProfessorSpeaker } from './utils/speech';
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastRequestPayload, setLastRequestPayload] = useState<{
    image?: string;
    text?: string;
    mode: string;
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

  // Load Saved Preferences and Explanations on mount
  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem(PREFS_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs);
        if (parsed.stage) setStage(parsed.stage);
        if (parsed.grade) setGrade(parsed.grade);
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

  // Submit Question or Photo to the Professor
  const handleExplainRequest = async (payload: {
    image?: string;
    text?: string;
    mode: string;
    metadata?: ExtractedImageMetadata;
    isManualConfirmed?: boolean;
  }) => {
    setLastRequestPayload(payload);
    setIsLoading(true);
    setErrorMessage(null);
    ProfessorSpeaker.stop();
    setIsSpeaking(false);

    const activeStage = payload.metadata?.stage || stage;
    const activeGrade = payload.metadata?.grade || grade;
    const activeSubject = payload.metadata?.subject || subject;
    const activeDivision = payload.metadata?.division || 'عام';
    const activeTerm = payload.metadata?.term || term;
    const activePage = payload.metadata?.pageNumber;

    try {
      const response = await fetch('/api/professor/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
          isManualConfirmed: payload.isManualConfirmed || false,
        }),
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.error || 'فشل في الحصول على شرح البروفيسور. يرجى المحاولة مرة أخرى.');
      }

      // Auto-update or lock depending on manual confirmation
      let finalStage: StageKey = activeStage;
      let finalGrade: string = activeGrade;
      let finalSubject: string = activeSubject;
      let finalTerm: string = activeTerm;

      if (!payload.isManualConfirmed) {
        if (json.data.stageIdentified && ['elementary', 'middle', 'high'].includes(json.data.stageIdentified)) {
          finalStage = json.data.stageIdentified as StageKey;
          setStage(finalStage);
        } else if (json.data.gradeIdentified) {
          const gStr = json.data.gradeIdentified.toLowerCase();
          if (gStr.includes('ابتدائي') || gStr.includes('الابتدائي')) {
            finalStage = 'elementary';
            setStage('elementary');
          } else if (gStr.includes('متوسط') || gStr.includes('المتوسط')) {
            finalStage = 'middle';
            setStage('middle');
          } else if (gStr.includes('ثانوي') || gStr.includes('الثانوي') || gStr.includes('مسارات')) {
            finalStage = 'high';
            setStage('high');
          }
        }

        if (json.data.gradeIdentified) {
          finalGrade = json.data.gradeIdentified;
          setGrade(finalGrade);
        }
        if (json.data.subjectIdentified) {
          finalSubject = json.data.subjectIdentified;
          setSubject(finalSubject);
        }
        if (json.data.termIdentified) {
          finalTerm = json.data.termIdentified;
          setTerm(finalTerm);
        }
      } else {
        // User's manual selection is locked and kept
        setStage(activeStage);
        setGrade(activeGrade);
        setSubject(activeSubject);
        setTerm(activeTerm);
      }

      const explanationData: ProfessorExplanation = {
        ...json.data,
        id: `exp_${Date.now()}`,
        timestamp: Date.now(),
        imagePreview: payload.image,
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
      const response = await fetch('/api/kottby/fetch-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage,
          grade,
          subject,
          term,
          division: 'عام',
          gender,
          lessonTitle: lessonTitle || '',
          customQuestion: customQuestion || '',
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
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
      const res = await fetch('/api/professor/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: currentExplanation.detectedTitle,
          context: {
            question: currentExplanation.extractedQuestion,
            concept: currentExplanation.conceptExplanation,
            steps: currentExplanation.stepByStepSolution,
          },
          grade: currentExplanation.grade,
          subject: currentExplanation.subjectIdentified || subject,
          count: 3,
        }),
      });
      const data = await res.json();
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
      const res = await fetch('/api/professor/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: currentExplanation.detectedTitle,
          context: {
            question: currentExplanation.extractedQuestion,
            rules: currentExplanation.rulesAndFormulas,
            concept: currentExplanation.conceptExplanation,
          },
          subject: currentExplanation.subjectIdentified || subject,
        }),
      });
      const data = await res.json();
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

      const res = await fetch('/api/professor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        }),
      });

      const data = await res.json();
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F9FF] via-[#FFFFFF] to-[#F5F3FF] flex flex-col font-['Tajawal',sans-serif] text-[#1E3A5F]">
      {/* Top Header */}
      <Header
        stage={stage}
        grade={grade}
        gender={gender}
        onGenderToggle={() => setGender(gender === 'boy' ? 'girl' : 'boy')}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
        savedCount={savedExplanations.length}
        onNewSession={handleNewSession}
        onOpenDedication={() => setIsDedicationModalOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Professor Live Avatar Banner */}
        <ProfessorAvatar
          status={isLoading ? 'analyzing' : currentExplanation ? 'ready' : 'idle'}
          gender={gender}
          isSpeaking={isSpeaking}
          onToggleSpeech={() => {
            if (!currentExplanation) return;
            if (isSpeaking) {
              ProfessorSpeaker.stop();
            } else {
              ProfessorSpeaker.speak(
                currentExplanation.audioScript || currentExplanation.conceptExplanation,
                currentExplanation.subject === 'english' ? 'en-US' : 'ar-SA'
              );
            }
          }}
          greeting={currentExplanation?.professorGreeting}
        />

        {/* Question & Photo Input Section - Primary Action */}
        <QuestionInputSection
          stage={stage}
          grade={grade}
          subject={subject}
          term={term}
          onSubmit={handleExplainRequest}
          isLoading={isLoading}
        />

        {/* Grade & Subject Selector - Collapsible / Secondary with Kottby Smart Gateway */}
        <GradeSubjectSelector
          selectedStage={stage}
          onSelectStage={setStage}
          selectedGrade={grade}
          onSelectGrade={setGrade}
          selectedSubject={subject}
          onSelectSubject={setSubject}
          term={term}
          onSelectTerm={setTerm}
          onFetchFromKottbyDirectly={handleFetchFromKottbyDirectly}
          isLoadingKottby={isLoading}
        />

        {/* Error Alert if any */}
        {errorMessage && (
          <div className="bg-red-50/90 border border-red-200 text-red-900 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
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
