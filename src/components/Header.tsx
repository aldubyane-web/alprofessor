import React, { useEffect, useState } from 'react';
import { Bookmark, Sparkles, User, BookOpen, RotateCcw, Volume2, VolumeX, Headphones, Heart, Share2, Check, Download } from 'lucide-react';
import { GenderKey, StageKey } from '../types';
import { STAGES_CONFIG, GRADES_LIST, SUBJECTS_LIST } from '../data/curriculumData';
import { ProfessorSpeaker, SpeechState } from '../utils/speech';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderProps {
  stage: StageKey;
  grade: string;
  subject?: string;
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
  subject,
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

  const [shareCopied, setShareCopied] = useState(false);
  const { canInstall, installApp } = usePWAInstall();

  const handleInstallApp = async () => {
    await installApp();
  };

  const APP_SHARE_URL = 'https://prof.alzubyani.com';

  const copyShareUrlFallback = async (): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(APP_SHARE_URL);
        return true;
      }
    } catch {
      // Fallback to execCommand below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = APP_SHARE_URL;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const showCopiedConfirmation = () => {
    setShareCopied(true);
    window.setTimeout(() => {
      setShareCopied(false);
    }, 3000);
  };

  const handleShareApp = async () => {
    const shareData = {
      title: 'البروفيسور المُعلّم',
      text: 'تطبيق البروفيسور المُعلّم — شرح دروس المنهج السعودي بالذكاء الاصطناعي',
      url: 'https://prof.alzubyani.com',
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
        // Fallback to clipboard copy if share fails for non-cancellation reasons
      }
    }

    const copied = await copyShareUrlFallback();
    if (copied) {
      showCopiedConfirmation();
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#BAE6FD] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        {/* Logo & Brand */}
        <div className="flex items-center gap-3 cursor-pointer min-w-0" onClick={onNewSession} id="brand_header_logo">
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
          </div>
        </div>

        {/* Middle: Single consistent breadcrumb (Stage | Grade | Subject) */}
        {(() => {
          const matchedGrade = GRADES_LIST.find((g) => g.name === grade);
          const consistentStage: StageKey = matchedGrade ? matchedGrade.stage : stage;
          const stageLabel = STAGES_CONFIG[consistentStage]?.name || consistentStage;
          const matchedSubject = subject
            ? SUBJECTS_LIST.find((s) => s.id === subject || s.name === subject)
            : undefined;
          const subjectLabel = matchedSubject ? matchedSubject.name : subject;
          return (
            <div className="hidden lg:flex items-center gap-2 bg-[#F0F9FF] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0369A1] border border-[#BAE6FD]">
              <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-pulse"></span>
              <span>{stageLabel}</span>
              <span className="text-[#7DD3FC]">|</span>
              <span className="text-[#0F2A43] font-bold">{grade}</span>
              {subjectLabel && (
                <>
                  <span className="text-[#7DD3FC]">|</span>
                  <span className="text-[#6D28D9] font-bold">{subjectLabel}</span>
                </>
              )}
            </div>
          );
        })()}

        {/* Right Actions: Audio Indicator, Gender toggle, Saved, Reset.
            flex-wrap + min-w-0: on narrow phones this row wraps under the
            brand instead of forcing the whole page wider than the screen. */}
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 min-w-0">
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

          {/* Install App Button (shown only when beforeinstallprompt is available) */}
          {canInstall && (
            <button
              id="btn_install_app_header"
              type="button"
              onClick={handleInstallApp}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs hover:bg-[#ECFDF5] active:scale-95 bg-white border-[#A7F3D0] text-[#059669] cursor-pointer whitespace-nowrap"
              title="ثبّت التطبيق"
            >
              <Download className="w-3.5 h-3.5 text-[#059669]" />
              <span>ثبّت التطبيق</span>
            </button>
          )}

          {/* Share App Button */}
          <button
            id="btn_share_app_header"
            type="button"
            onClick={handleShareApp}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs hover:bg-[#F5F3FF] active:scale-95 bg-white border-[#DDD6FE] text-[#6D28D9] cursor-pointer whitespace-nowrap"
            title="مشاركة التطبيق"
          >
            {shareCopied ? (
              <Check className="w-3.5 h-3.5 text-[#059669]" />
            ) : (
              <Share2 className="w-3.5 h-3.5 text-[#8B5CF6]" />
            )}
            <span className="hidden sm:inline">مشاركة التطبيق</span>
          </button>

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

      {/* Share confirmation toast */}
      {shareCopied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#059669] text-white text-xs sm:text-sm font-bold shadow-lg border border-[#A7F3D0] animate-in fade-in"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>تم نسخ رابط التطبيق</span>
        </div>
      )}
    </header>
  );
};
