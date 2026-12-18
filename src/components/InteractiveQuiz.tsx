import React, { useState } from 'react';
import { CheckCircle2, XCircle, Award, HelpCircle, ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { PracticeQuestion, QuizData } from '../types';

interface InteractiveQuizProps {
  practiceQuestion: PracticeQuestion;
  quizData: QuizData | null;
  onGenerateFullQuiz: () => void;
  isLoadingQuiz: boolean;
}

export const InteractiveQuiz: React.FC<InteractiveQuizProps> = ({
  practiceQuestion,
  quizData,
  onGenerateFullQuiz,
  isLoadingQuiz,
}) => {
  // State for immediate practice question
  const [selectedPracticeIndex, setSelectedPracticeIndex] = useState<number | null>(null);
  const [hasCheckedPractice, setHasCheckedPractice] = useState<boolean>(false);

  // State for full quiz mode
  const [activeQuizQuestionIndex, setActiveQuizQuestionIndex] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [isQuizCompleted, setIsQuizCompleted] = useState<boolean>(false);

  const handleSelectPracticeOption = (idx: number) => {
    if (hasCheckedPractice) return;
    setSelectedPracticeIndex(idx);
    setHasCheckedPractice(true);

    if (idx === practiceQuestion.correctOptionIndex) {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
      });
    }
  };

  const resetPractice = () => {
    setSelectedPracticeIndex(null);
    setHasCheckedPractice(false);
  };

  // Full quiz answer handler
  const handleSelectQuizAnswer = (qId: number, optionIdx: number) => {
    if (isQuizCompleted) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  const handleFinishQuiz = () => {
    setIsQuizCompleted(true);
    // calculate score
    if (!quizData) return;
    const correctCount = quizData.questions.reduce((acc, q) => {
      return acc + (quizAnswers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);

    if (correctCount >= Math.ceil(quizData.questions.length * 0.7)) {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  };

  const resetFullQuiz = () => {
    setActiveQuizQuestionIndex(0);
    setQuizAnswers({});
    setIsQuizCompleted(false);
  };

  const calculateScore = () => {
    if (!quizData) return { score: 0, total: 0, percentage: 0 };
    let correct = 0;
    quizData.questions.forEach((q) => {
      if (quizAnswers[q.id] === q.correctIndex) correct++;
    });
    return {
      score: correct,
      total: quizData.questions.length,
      percentage: Math.round((correct / quizData.questions.length) * 100),
    };
  };

  return (
    <div className="space-y-6">
      {/* 1. Immediate Practice Question from Professor */}
      <div className="bg-gradient-to-br from-[#0EA5E9] via-[#6366F1] to-[#8B5CF6] text-white rounded-2xl p-5 sm:p-6 shadow-md border border-white/30 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#FACC15] text-[#0F2A43] flex items-center justify-center font-bold text-sm shadow-xs">
              🎯
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white font-['Readex_Pro',sans-serif]">
                سؤال تدريبي للتأكد من فهمك:
              </h3>
              <p className="text-xs text-white/85">
                اختر الإجابة الصحيحة لتتحقق من استيعابك للمسألة
              </p>
            </div>
          </div>

          {hasCheckedPractice && (
            <button
              onClick={resetPractice}
              className="px-3 py-1 bg-white/20 hover:bg-white/30 text-xs font-bold text-white rounded-lg flex items-center gap-1 transition-all cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              إعادة المحاولة
            </button>
          )}
        </div>

        {/* Practice Question Text */}
        <div className="bg-white/15 border border-white/25 rounded-xl p-4 text-sm sm:text-base font-bold text-white leading-relaxed">
          {practiceQuestion.question}
        </div>

        {/* Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {practiceQuestion.options.map((option, idx) => {
            const isSelected = selectedPracticeIndex === idx;
            const isCorrect = idx === practiceQuestion.correctOptionIndex;

            let btnClass = 'bg-white/15 border-white/25 text-white hover:bg-white/25 hover:border-[#FACC15]';
            if (hasCheckedPractice) {
              if (isCorrect) {
                btnClass = 'bg-[#10B981] border-[#FACC15] text-white font-bold ring-2 ring-[#FACC15]/70 shadow-sm';
              } else if (isSelected && !isCorrect) {
                btnClass = 'bg-[#FF7A59] border-white/60 text-white line-through opacity-90';
              } else {
                btnClass = 'bg-white/10 border-white/10 text-white/65 opacity-60';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectPracticeOption(idx)}
                className={`p-3.5 rounded-xl border text-right text-xs sm:text-sm font-medium transition-all flex items-center justify-between gap-2 cursor-pointer ${btnClass}`}
              >
                <span>{option}</span>
                {hasCheckedPractice && isCorrect && <CheckCircle2 className="w-5 h-5 text-[#FACC15] shrink-0" />}
                {hasCheckedPractice && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-white shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Explanation Banner */}
        {hasCheckedPractice && (
          <div
            className={`p-3.5 rounded-xl text-xs sm:text-sm leading-relaxed border ${
              selectedPracticeIndex === practiceQuestion.correctOptionIndex
                ? 'bg-[#059669]/90 border-[#6EE7B7] text-white'
                : 'bg-white/95 border-[#FACC15] text-[#0F2A43]'
            }`}
          >
            <div className="font-bold mb-1 flex items-center gap-1.5 font-['Readex_Pro',sans-serif]">
              {selectedPracticeIndex === practiceQuestion.correctOptionIndex ? '🌟 إجابة ممتازة وصحيحة يا بطل!' : '💡 توضيح البروفيسور:'}
            </div>
            <p>{practiceQuestion.explanation}</p>
          </div>
        )}
      </div>

      {/* 2. Full Multi-Question Quiz Generator */}
      <div className="bg-white rounded-2xl border border-[#BAE6FD] p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E0F2FE] pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#0F2A43] flex items-center gap-2 font-['Readex_Pro',sans-serif]">
              <span className="w-6 h-6 rounded-lg bg-[#FFFBEB] text-[#F59E0B] flex items-center justify-center text-xs border border-[#FDE68A]">
                📝
              </span>
              اختبار قياس ومحاكاة مهارات الدرس
            </h3>
            <p className="text-xs text-[#5B728A] mt-0.5">
              أنشئ اختباراً قصيراً يحاكي اختبارات نافس والاختبارات الفصلية لهذا المفهوم
            </p>
          </div>

          {!quizData && (
            <button
              onClick={onGenerateFullQuiz}
              disabled={isLoadingQuiz}
              className="px-4 py-2 bg-gradient-to-l from-[#FF7A59] to-[#F59E0B] hover:opacity-90 active:scale-95 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 transition-all self-start sm:self-auto cursor-pointer"
            >
              {isLoadingQuiz ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                  <span>جاري إعداد الأسئلة...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#FEF08A]" />
                  <span>توليد اختبار قصير (٣ أسئلة)</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Display Generated Quiz */}
        {quizData && (
          <div className="space-y-4 pt-1">
            {/* Completion Summary Score Card */}
            {isQuizCompleted ? (
              <div className="bg-gradient-to-br from-[#0EA5E9] via-[#6366F1] to-[#8B5CF6] text-white rounded-2xl p-6 text-center space-y-4 border border-white/30 shadow-md">
                <div className="w-16 h-16 rounded-full bg-[#FACC15] text-[#0F2A43] mx-auto flex items-center justify-center text-3xl shadow-sm">
                  🏆
                </div>
                <div>
                  <h4 className="text-lg font-bold text-white font-['Readex_Pro',sans-serif]">
                    نتيجة اختبارك مع البروفيسور
                  </h4>
                  <div className="text-3xl font-bold text-[#FEF08A] mt-1 font-mono">
                    {calculateScore().score} من {calculateScore().total} ({calculateScore().percentage}%)
                  </div>
                  <p className="text-xs text-white/90 mt-1">
                    {calculateScore().percentage >= 80
                      ? 'مستوى استيعاب ممتاز! أنت جاهز تماماً للاختبار المدرسي.'
                      : 'أداء جيد! راجع الخطوات والملاحظات لترسيخ الفهم الكامل.'}
                  </p>
                </div>

                <button
                  onClick={resetFullQuiz}
                  className="px-5 py-2.5 bg-white text-[#0284C7] hover:bg-[#F0F9FF] font-bold rounded-xl text-xs transition-all active:scale-95 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  إعادة الاختبار مرة أخرى
                </button>
              </div>
            ) : (
              /* Active Quiz Questions Navigation */
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#0369A1]">
                  <span>
                    السؤال {activeQuizQuestionIndex + 1} من {quizData.questions.length}
                  </span>
                  <div className="flex gap-1.5">
                    {quizData.questions.map((q, idx) => (
                      <button
                        key={q.id}
                        onClick={() => setActiveQuizQuestionIndex(idx)}
                        className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          activeQuizQuestionIndex === idx
                            ? 'bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white shadow-xs'
                            : quizAnswers[q.id] !== undefined
                            ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                            : 'bg-[#F0F9FF] border border-[#BAE6FD] text-[#5B728A] hover:bg-[#E0F2FE]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Current Question View */}
                {(() => {
                  const currentQ = quizData.questions[activeQuizQuestionIndex];
                  if (!currentQ) return null;
                  const selectedOpt = quizAnswers[currentQ.id];

                  return (
                    <div className="border border-[#BAE6FD] rounded-xl p-4 bg-[#F0F9FF]/60 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-[#0F2A43] leading-relaxed">
                          {currentQ.question}
                        </h4>
                        {currentQ.difficulty && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F5F3FF] text-[#7C3AED] border border-[#DDD6FE] shrink-0">
                            {currentQ.difficulty}
                          </span>
                        )}
                      </div>

                      {/* Options */}
                      <div className="space-y-2">
                        {currentQ.options.map((opt, optIdx) => (
                          <button
                            key={optIdx}
                            onClick={() => handleSelectQuizAnswer(currentQ.id, optIdx)}
                            className={`w-full p-3 rounded-xl border text-right text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                              selectedOpt === optIdx
                                ? 'bg-gradient-to-l from-[#0EA5E9] to-[#6366F1] border-[#0EA5E9] text-white font-bold shadow-xs'
                                : 'bg-white border-[#BAE6FD] text-[#1E3A5F] hover:bg-[#FFFBEB] hover:border-[#FACC15]'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>

                      {/* Next / Finish Navigation Buttons */}
                      <div className="flex items-center justify-between pt-2 border-t border-[#BAE6FD]">
                        <button
                          disabled={activeQuizQuestionIndex === 0}
                          onClick={() => setActiveQuizQuestionIndex((prev) => prev - 1)}
                          className="px-3 py-1.5 text-xs font-bold text-[#5B728A] disabled:opacity-30 cursor-pointer"
                        >
                          السابق
                        </button>

                        {activeQuizQuestionIndex < quizData.questions.length - 1 ? (
                          <button
                            onClick={() => setActiveQuizQuestionIndex((prev) => prev + 1)}
                            className="px-4 py-1.5 bg-[#0EA5E9] text-white text-xs font-bold rounded-lg hover:bg-[#0284C7] cursor-pointer"
                          >
                            التالي
                          </button>
                        ) : (
                          <button
                            onClick={handleFinishQuiz}
                            disabled={Object.keys(quizAnswers).length < quizData.questions.length}
                            className="px-5 py-2 bg-gradient-to-l from-[#10B981] to-[#0EA5E9] hover:opacity-90 text-white text-xs font-bold rounded-lg shadow-xs disabled:opacity-40 cursor-pointer"
                          >
                            إنهاء الاختبار وإظهار النتيجة
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
