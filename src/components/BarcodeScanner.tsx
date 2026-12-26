import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { ScanBarcode, X, CameraOff } from 'lucide-react';

interface BarcodeScannerProps {
  onResult: (text: string) => void;
  onClose: () => void;
}

/**
 * Full-screen camera overlay that scans a lesson barcode / QR code printed in
 * the student's textbook (using ZXing) and reports the decoded text once.
 */
export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onResult, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    let cancelled = false;
    let finished = false;

    const stop = () => {
      try {
        controlsRef.current?.stop();
      } catch {
        /* already stopped */
      }
      controlsRef.current = null;
    };

    const start = async () => {
      const callback = (result: any, _err: any) => {
        if (result && !finished) {
          finished = true;
          const text = result.getText();
          stop();
          onResultRef.current(text);
        }
        // Decode errors between frames (nothing in view yet) are normal — ignore.
      };

      try {
        let controls: IScannerControls;
        try {
          // Prefer the rear camera on phones/tablets.
          controls = await reader.decodeFromConstraints(
            { audio: false, video: { facingMode: 'environment' } },
            videoRef.current!,
            callback
          );
        } catch {
          controls = await reader.decodeFromVideoDevice(
            undefined,
            videoRef.current!,
            callback
          );
        }
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      } catch (err) {
        console.warn('Barcode scanner failed to start:', err);
        if (!cancelled) {
          setErrorMessage(
            'تعذّر تشغيل الكاميرا. تأكّد من منح إذن الكاميرا للموقع ثم حاول مرة أخرى، أو صوّر صفحة الدرس بدلًا من ذلك.'
          );
        }
      }
    };

    start();
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-[#0F2A43]/97 flex flex-col" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 bg-[#0F2A43] text-white shrink-0">
        <div className="flex items-center gap-2 font-black text-base sm:text-lg">
          <ScanBarcode className="w-6 h-6 text-[#FACC15]" />
          <span>مسح باركود الدرس</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
          aria-label="إغلاق الماسح"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Camera view / error state */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4 min-h-0">
        {errorMessage ? (
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FEF2F2] flex items-center justify-center">
              <CameraOff className="w-8 h-8 text-[#DC2626]" />
            </div>
            <p className="text-sm font-bold text-[#0F2A43] leading-relaxed">{errorMessage}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-gradient-to-l from-[#0EA5E9] to-[#0284C7] text-white font-bold rounded-xl active:scale-95 cursor-pointer"
            >
              حسنًا، فهمت
            </button>
          </div>
        ) : (
          <>
            <div className="relative w-full max-w-md aspect-[3/4] sm:aspect-square max-h-full rounded-3xl overflow-hidden bg-black shadow-2xl">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Aim guide frame */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-3/5 aspect-square rounded-2xl border-[3px] border-[#FACC15]/90 shadow-[0_0_0_9999px_rgba(15,42,67,0.45)]" />
              </div>
            </div>
            <p className="text-white font-bold text-sm sm:text-base text-center leading-relaxed">
              وجّه الكاميرا إلى باركود الدرس في كتابك
              <span className="block text-[#BAE6FD] text-xs sm:text-sm font-medium mt-1">
                سيتعرّف البروفيسور على الدرس ويشرحه لك مباشرة
              </span>
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl backdrop-blur transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </>
        )}
      </div>
    </div>
  );
};
