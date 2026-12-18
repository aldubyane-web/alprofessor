import React from 'react';
import { Volume2, VolumeX, Sparkles, MessageCircle, Lightbulb } from 'lucide-react';
import { GenderKey } from '../types';

interface ProfessorAvatarProps {
  status: 'idle' | 'analyzing' | 'explaining' | 'quiz' | 'ready';
  gender: GenderKey;
  isSpeaking: boolean;
  onToggleSpeech?: () => void;
  greeting?: string;
}

export const ProfessorAvatar: React.FC<ProfessorAvatarProps> = ({
  status,
  gender,
  isSpeaking,
  onToggleSpeech,
  greeting,
}) => {
  const getStatusText = () => {
    switch (status) {
      case 'analyzing':
        return 'البروفيسور يقرأ ويحلل صفحة الكتاب والمسألة...';
      case 'explaining':
        return 'البروفيسور يشرح خطوة بخطوة...';
      case 'quiz':
        return 'البروفيسور يختبر مدى استيعابك للمفهوم!';
      case 'ready':
        return 'الشرح جاهز! تصفح الخطوات واسألني ما تشاء.';
      default:
        return gender === 'girl'
          ? 'مرحباً يا بطلة! صوّري أي صفحة أو سؤال في كتابك وسأشرحها لك بالتفصيل.'
          : 'مرحباً يا بطل! صوّر أي صفحة أو سؤال في كتابك وسأشرحه لك بالتفصيل.';
    }
  };

  return (
    <div className="bg-gradient-to-l from-[#0EA5E9] via-[#38BDF8] to-[#8B5CF6] text-white rounded-3xl p-5 sm:p-6 shadow-md border border-white/40 relative overflow-hidden">
      {/* Background glowing decorations with cheerful bright accents */}
      <div className="absolute -top-12 -left-12 w-48 h-48 bg-[#FACC15]/30 rounded-full blur-2xl pointer-events-none"></div>
      <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-[#34D399]/30 rounded-full blur-2xl pointer-events-none"></div>
      <div className="absolute top-1/2 left-1/3 w-36 h-36 bg-[#FF7A59]/20 rounded-full blur-2xl pointer-events-none"></div>

      <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
        {/* Professor Character Badge & Visual */}
        <div className="relative shrink-0">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-[#FACC15] via-[#FF7A59] to-[#F472B6] p-1 shadow-md">
            <div className="w-full h-full rounded-[14px] bg-white flex flex-col items-center justify-center relative overflow-hidden border border-[#BAE6FD]">
              {/* Professor Face Icon / Avatar */}
              <div className="text-4xl sm:text-5xl select-none transition-transform duration-300 hover:scale-110">
                {status === 'analyzing' ? '🧐' : status === 'explaining' ? '👨‍🏫' : isSpeaking ? '🗣️' : '👴'}
              </div>
              {/* Small live badge */}
              <div className="absolute bottom-1 bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider text-white">
                البروفيسور
              </div>
            </div>
          </div>

          {/* Pulse ring when analyzing or speaking */}
          {(status === 'analyzing' || isSpeaking) && (
            <span className="absolute -inset-1 rounded-2xl border-2 border-[#FACC15] animate-ping opacity-70 pointer-events-none"></span>
          )}
        </div>

        {/* Speech Bubble & Content */}
        <div className="flex-1 text-center sm:text-right space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-white/20 text-white border border-white/30">
                <Sparkles className="w-3 h-3 text-[#FACC15]" />
                المعلم الذكي الشخصي
              </span>
              <span className="text-xs text-white/95 hidden md:inline">
                {gender === 'girl' ? 'رفيقكِ للتفوق الدراسي' : 'رفيقك للتفوق الدراسي'}
              </span>
            </div>

            {/* Audio Speech Button */}
            {onToggleSpeech && (
              <button
                id="btn_professor_speech_toggle"
                onClick={onToggleSpeech}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                  isSpeaking
                    ? 'bg-[#FACC15] text-[#0F2A43] shadow-sm animate-bounce'
                    : 'bg-white/20 hover:bg-white/30 text-white border border-white/25'
                }`}
                title="الاستماع لصوت الشرح"
              >
                {isSpeaking ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 opacity-90" />}
                <span>{isSpeaking ? 'جاري القراءة بصوت البروفيسور...' : 'استمع للشرح'}</span>
              </button>
            )}
          </div>

          <p className="text-sm sm:text-base text-white font-semibold leading-relaxed drop-shadow-xs">
            {greeting || getStatusText()}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1 text-[11px] text-white/95">
            <span className="flex items-center gap-1">
              <Lightbulb className="w-3 h-3 text-[#FACC15]" />
              يشرح المفهوم → يذكر القانون → يكتب الحسابات خطوة بخطوة
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
