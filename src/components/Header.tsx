import React, { useEffect, useState } from 'react';
import { Bookmark, Sparkles, User, BookOpen, RotateCcw, Volume2, VolumeX, Headphones, Heart } from 'lucide-react';
import { GenderKey, StageKey } from '../types';
import { STAGES_CONFIG } from '../data/curriculumData';
import { ProfessorSpeaker, SpeechState } from '../utils/speech';

interface HeaderProps {
  stage: StageKey;
  grade: string;
  gender: GenderKey;
  onGenderToggle: () => void;
  onOpenHistory: () => void;
  savedCount: number;
  onNewSession: () => void;
  onOpenDedication?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  stage,
  grade,
  gender,
  onGenderToggle,
  onOpenHistory,
  savedCount,
  onNewSession,
  onOpenDedication,
}) => {
  const [speechState, setSpeechState] = useState<SpeechState>({
    isPlaying: false,
    isPaused: false,
    isLoadingAudio: false,
    currentLang: 'ar-SA',
    rate: 1.0,
    engine: 'auto',
    activeEngine: null,
    currentText: '',
    progress: 0,
  });

  useEffect(() => {
    const unsub = ProfessorSpeaker.subscribe((state) => {
      setSpeechState(state);
    });
    return unsub;
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#BAE6FD] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Logo & Brand */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={onNewSession} id="brand_header_logo">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0EA5E9] via-[#38BDF8] to-[#8B5CF6] flex items-center justify-center text-white shadow-md">
            <span className="text-xl font-black">🎓</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-[#0F2A43] tracking-tight flex items-center gap-1.5 font-['Readex_Pro',sans-serif]">
                البروفيسور <span className="text-[#0EA5E9]">المُعلّم</span>
              </h1>
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                🇸🇦 المنهج السعودي
              </span>
            </div>
            <p className="text-xs text-[#5B728A] hidden md:block">
              شرح ذكاء اصطناعي متوافق مع المنهج السعودي • كتبي ومنصة مكتبتي
            </p>
          </div>
        </div>

        {/* Middle: Active Stage & Grade Pill */}
        <div className="hidden lg:flex items-center gap-2 bg-[#F0F9FF] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0369A1] border border-[#BAE6FD]">
          <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-pulse"></span>
          <span>{STAGES_CONFIG[stage]?.name}</span>
          <span className="text-[#7DD3FC]">|</span>
          <span className="text-[#0F2A43] font-bold">{grade}</span>
        </div>

        {/* Right Actions: Audio Indicator, Gender toggle, Saved, Reset */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Audio Active Badge / Quick Stop */}
          {speechState.isPlaying && (
            <button
              id="header_audio_badge"
              onClick={() => ProfessorSpeaker.stop()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-l from-[#10B981] to-[#0EA5E9] text-white shadow-sm animate-pulse cursor-pointer hover:opacity-90 transition-all"
              title="انقر لإيقاف الصوت"
            >
              <div className="flex items-center gap-0.5 h-3.5">
                <span className="w-0.5 bg-white rounded-full animate-[bounce_0.6s_infinite_100ms] h-2"></span>
                <span className="w-0.5 bg-white rounded-full animate-[bounce_0.6s_infinite_200ms] h-3.5"></span>
                <span className="w-0.5 bg-white rounded-full animate-[bounce_0.6s_infinite_150ms] h-2.5"></span>
              </div>
              <span className="hidden sm:inline">الصوت يعمل</span>
            </button>
          )}

          {/* Gender Salutation Toggle */}
          <button
            id="btn_gender_toggle"
            onClick={onGenderToggle}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs hover:bg-[#F0F9FF] active:scale-95 bg-white border-[#BAE6FD] text-[#0F2A43]"
            title="تغيير صيغة المخاطبة بين البنين والبنات"
          >
            <User className={`w-3.5 h-3.5 ${gender === 'boy' ? 'text-[#0EA5E9]' : 'text-[#8B5CF6]'}`} />
            <span>{gender === 'boy' ? 'بنين (بطل)' : 'بنات (بطلة)'}</span>
          </button>

          {/* Saved History */}
          <button
            id="btn_saved_explanations"
            onClick={onOpenHistory}
            className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs hover:bg-[#FFFBEB] active:scale-95 bg-white border-[#FDE68A] text-[#0F2A43]"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span className="hidden sm:inline">سجل الشروحات</span>
            {savedCount > 0 && (
              <span className="inline-flex items-center justify-center w-5 h-5 text-[10px] font-bold text-white bg-[#FF7A59] rounded-full">
                {savedCount}
              </span>
            )}
          </button>

          {/* Dedication Button */}
          {onOpenDedication && (
            <button
              id="btn_dedication_header"
              onClick={onOpenDedication}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs hover:bg-[#FFF1EC] active:scale-95 bg-white border-[#FDBA74] text-[#EA580C]"
              title="خاتمة التطبيق وإهداء العمل لوجه الله تعالى"
            >
              <Heart className="w-3.5 h-3.5 text-[#FF7A59] fill-[#FF7A59]/30" />
              <span className="hidden md:inline">إهداء التطبيق</span>
            </button>
          )}

          {/* New Question Button */}
          <button
            id="btn_new_question_top"
            onClick={onNewSession}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-l from-[#0EA5E9] to-[#6366F1] hover:from-[#0284C7] hover:to-[#4F46E5] active:scale-95 transition-all shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">سؤال جديد</span>
          </button>
        </div>
      </div>
    </header>
  );
};
