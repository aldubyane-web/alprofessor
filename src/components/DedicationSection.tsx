import React, { useState } from 'react';
import { Heart, Check, Copy, Sparkles, X } from 'lucide-react';

interface DedicationSectionProps {
  className?: string;
  variant?: 'card' | 'modal' | 'footer-banner';
  onClose?: () => void;
}

export const DedicationSection: React.FC<DedicationSectionProps> = ({
  className = '',
  variant = 'card',
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const dedicationText = `هذا التطبيق خالص لوجه الله تعالى.
أهدى أجره وثوابه عني وعن والديَّ وعن جميع أسرتي — المهندس أحمد هليل الذبياني.
أسأل الله أن يتقبل ويجعله صدقة جارية. والحمد لله رب العالمين.`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(dedicationText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const content = (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#F0F9FF] via-white to-[#F5F3FF] border-2 border-[#BAE6FD] p-6 sm:p-8 md:p-10 shadow-lg text-center">
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-2 rounded-xl text-[#5B728A] hover:text-[#0F2A43] hover:bg-[#E0F2FE] transition-all cursor-pointer"
          title="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {/* Subtle decorative glow accents */}
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-[#FACC15]/20 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-[#8B5CF6]/15 rounded-full blur-2xl pointer-events-none" />

      {/* Decorative Badge */}
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFF1EC] border border-[#FDBA74] text-[#0F2A43] text-xs font-bold mb-5 shadow-2xs">
        <Heart className="w-3.5 h-3.5 text-[#FF7A59] fill-[#FF7A59]/30" />
        <span className="font-['Readex_Pro',sans-serif]">خاتمة التطبيق وإهداء العمل</span>
        <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
      </div>

      {/* Islamic Basmala & Opening Motif */}
      <div className="text-xs font-semibold text-[#5B728A] mb-3 tracking-wide">
        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
      </div>

      {/* The Exact User-Requested Dedication Text */}
      <div className="max-w-2xl mx-auto space-y-4 my-2">
        <p className="text-lg sm:text-xl md:text-2xl font-black text-[#0F2A43] font-['Readex_Pro',sans-serif] leading-relaxed">
          «هذا التطبيق خالصٌ لوجه الله تعالى»
        </p>

        <div className="w-16 h-1 bg-gradient-to-l from-[#0EA5E9] via-[#FACC15] to-[#FF7A59] mx-auto rounded-full my-3 opacity-90" />

        <p className="text-base sm:text-lg md:text-xl font-bold text-[#0284C7] font-['Readex_Pro',sans-serif] leading-relaxed">
          أهدى أجره وثوابه عني وعن والديَّ وعن جميع أسرتي
        </p>

        <p className="text-sm sm:text-base font-extrabold text-[#7C3AED] tracking-wide">
          — المهندس أحمد هليل الذبياني —
        </p>

        <p className="text-base sm:text-lg font-medium text-[#1E3A5F] leading-relaxed pt-2">
          أسأل الله أن يتقبل ويجعله صدقة جارية. والحمد لله رب العالمين.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 pt-5 border-t border-[#E0F2FE] flex flex-wrap items-center justify-center gap-3 print:hidden">
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-[#F0F9FF] text-[#0F2A43] border border-[#BAE6FD] shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95"
          title="نسخ نص الإهداء والدعاء"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#10B981]" />
              <span className="text-[#059669]">تم النسخ بنجاح</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-[#0EA5E9]" />
              <span>نسخ الإهداء والدعاء</span>
            </>
          )}
        </button>

        {onClose && (
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] hover:opacity-90 text-white shadow-xs transition-all cursor-pointer"
          >
            إغلاق
          </button>
        )}
      </div>
    </div>
  );

  if (variant === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="w-full max-w-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {content}
        </div>
      </div>
    );
  }

  return (
    <section id="dedication_last_page" className={`w-full ${className}`}>
      {content}
    </section>
  );
};
