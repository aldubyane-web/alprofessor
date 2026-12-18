import React, { useState } from 'react';
import { Sparkles, RefreshCw, BookmarkCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { Flashcard } from '../types';

interface FlashcardsViewProps {
  flashcards: Flashcard[];
  onGenerateFlashcards: () => void;
  isLoading: boolean;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  flashcards,
  onGenerateFlashcards,
  isLoading,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);

  if (flashcards.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#DDD6FE] p-8 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-[#F5F3FF] text-[#7C3AED] flex items-center justify-center text-3xl mx-auto border border-[#DDD6FE]">
          🃏
        </div>
        <div>
          <h3 className="text-base font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
            بطاقات المراجعة والحفظ الذكية
          </h3>
          <p className="text-xs text-[#5B728A] mt-1 max-w-md mx-auto">
            أنشئ بطاقات فلاش كارد سريعة لتثبيت القوانين، المفردات، والإعراب للمراجعة قبل الاختبارات
          </p>
        </div>

        <button
          onClick={onGenerateFlashcards}
          disabled={isLoading}
          className="px-5 py-2.5 bg-gradient-to-l from-[#8B5CF6] to-[#0EA5E9] hover:opacity-90 active:scale-95 text-white text-xs font-bold rounded-xl shadow-sm transition-all inline-flex items-center gap-2 cursor-pointer"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
              <span>جاري تجهيز البطاقات...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              <span>توليد بطاقات المراجعة الآن</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const currentCard = flashcards[currentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % flashcards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#DDD6FE] p-5 sm:p-6 space-y-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E0F2FE] pb-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#F5F3FF] text-[#7C3AED] flex items-center justify-center text-xs border border-[#DDD6FE]">
            🃏
          </span>
          <h3 className="text-sm sm:text-base font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
            بطاقات المراجعة الذكية ({currentIndex + 1} من {flashcards.length})
          </h3>
        </div>

        <button
          onClick={onGenerateFlashcards}
          disabled={isLoading}
          className="text-xs font-bold text-[#0284C7] hover:text-[#7C3AED] flex items-center gap-1 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          تحديث البطاقات
        </button>
      </div>

      {/* Flip Card Container */}
      <div
        onClick={() => setIsFlipped(!isFlipped)}
        className="relative min-h-64 sm:min-h-72 rounded-2xl cursor-pointer select-none perspective-1000 group"
      >
        <div
          className={`w-full h-full min-h-64 sm:min-h-72 rounded-2xl border-2 transition-all duration-500 transform-style-3d p-6 sm:p-8 flex flex-col justify-between shadow-sm ${
            isFlipped
              ? 'bg-gradient-to-br from-[#0EA5E9] via-[#6366F1] to-[#8B5CF6] border-white/30 text-white'
              : 'bg-gradient-to-br from-[#F0F9FF] via-white to-[#F5F3FF] border-[#BAE6FD] text-[#0F2A43]'
          }`}
        >
          {/* Card Top Pill */}
          <div className="flex items-center justify-between">
            <span
              className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                isFlipped ? 'bg-[#FACC15] text-[#0F2A43]' : 'bg-[#E0F2FE] text-[#0284C7]'
              }`}
            >
              {currentCard.tag || 'مفهوم أساسي'}
            </span>

            <span className="text-[11px] opacity-80 flex items-center gap-1 font-medium">
              <RefreshCw className="w-3 h-3" />
              {isFlipped ? 'انقر للعودة للسؤال' : 'انقر لقلب البطاقة ومعرفة الحل'}
            </span>
          </div>

          {/* Card Content Body */}
          <div className="my-auto text-center py-4">
            <div
              className={`text-base sm:text-lg font-bold leading-relaxed ${
                isFlipped ? 'text-white' : 'text-[#0F2A43]'
              }`}
            >
              {isFlipped ? currentCard.back : currentCard.front}
            </div>
          </div>

          {/* Card Bottom Indicator */}
          <div className="text-center text-[11px] opacity-80 font-semibold">
            {isFlipped ? '✅ تم كشف الإجابة والشرح' : '❓ السؤال / المصطلح / القانون'}
          </div>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-between pt-2">
        <button
          onClick={handlePrev}
          className="px-4 py-2 bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer border border-[#BAE6FD]"
        >
          <ChevronRight className="w-4 h-4" />
          البطاقة السابقة
        </button>

        <div className="flex gap-1.5">
          {flashcards.map((_, idx) => (
            <span
              key={idx}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                currentIndex === idx ? 'bg-[#FF7A59] w-5' : 'bg-[#BAE6FD]'
              }`}
            />
          ))}
        </div>

        <button
          onClick={handleNext}
          className="px-4 py-2 bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] hover:opacity-90 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
        >
          البطاقة التالية
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
