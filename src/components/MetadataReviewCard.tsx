import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ShieldCheck,
  ExternalLink,
  BookOpen,
  Sparkles,
  ChevronDown,
  Lock,
} from 'lucide-react';
import { ExtractedImageMetadata, StageKey } from '../types';
import { STAGES_CONFIG, GRADES_LIST, SUBJECTS_LIST } from '../data/curriculumData';

interface MetadataReviewCardProps {
  metadata: ExtractedImageMetadata;
  onChange: (updated: ExtractedImageMetadata) => void;
  onConfirm: () => void;
  isLoading?: boolean;
}

export const MetadataReviewCard: React.FC<MetadataReviewCardProps> = ({
  metadata,
  onChange,
  onConfirm,
  isLoading,
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);

  const handleStageChange = (newStage: StageKey) => {
    // Find first grade for this stage as sensible default
    const firstGrade = GRADES_LIST.find((g) => g.stage === newStage);
    onChange({
      ...metadata,
      stage: newStage,
      grade: firstGrade ? firstGrade.name : metadata.grade,
      division: firstGrade?.division || 'common',
      isManuallyEdited: true,
    });
  };

  const handleGradeChange = (gradeName: string) => {
    const selectedGrade = GRADES_LIST.find((g) => g.name === gradeName);
    onChange({
      ...metadata,
      grade: gradeName,
      stage: selectedGrade ? selectedGrade.stage : metadata.stage,
      division: selectedGrade?.division || metadata.division,
      isManuallyEdited: true,
    });
  };

  const handleSubjectChange = (subjName: string) => {
    onChange({
      ...metadata,
      subject: subjName,
      isManuallyEdited: true,
    });
  };

  const handleDivisionChange = (div: string) => {
    onChange({
      ...metadata,
      division: div,
      isManuallyEdited: true,
    });
  };

  const handleTermChange = (term: string) => {
    onChange({
      ...metadata,
      term,
      isManuallyEdited: true,
    });
  };

  const handlePageChange = (page: string) => {
    onChange({
      ...metadata,
      pageNumber: page,
      isManuallyEdited: true,
    });
  };

  const handleTitleChange = (title: string) => {
    onChange({
      ...metadata,
      detectedTitle: title,
      isManuallyEdited: true,
    });
  };

  const handleUnitChange = (unit: string) => {
    onChange({
      ...metadata,
      unitNumber: unit,
      isManuallyEdited: true,
    });
  };

  const availableGrades = GRADES_LIST.filter((g) => g.stage === metadata.stage);

  // Double-guard confidence > 90% only when BOTH unit number and book series are clearly printed
  const bothPrintedClearly = Boolean(
    metadata.isUnitPrintedClearly &&
      metadata.isBookSeriesPrintedClearly &&
      metadata.unitNumber &&
      metadata.bookSeries
  );
  const parsedPercent = (() => {
    if (typeof metadata.confidencePercent === 'number') return metadata.confidencePercent;
    const match = String(metadata.confidence || '').match(/(\d{1,3})/);
    return match ? parseInt(match[1], 10) : 0;
  })();
  const displayPercent = bothPrintedClearly
    ? Math.min(parsedPercent, 95)
    : Math.min(parsedPercent, 85);
  const displayConfidenceLabel =
    parsedPercent > 0 ? `${displayPercent}%` : metadata.confidence || 'غير مؤكدة';
  const requiresFirstPagePhoto = Boolean(
    !metadata.isManuallyEdited &&
      (metadata.needsFirstPagePhoto || !metadata.detectedTitle?.trim())
  );
  const showNeedsConfirmation = Boolean(
    !metadata.isManuallyEdited &&
      (metadata.needsConfirmation || !bothPrintedClearly || requiresFirstPagePhoto)
  );

  const confirmationText =
    metadata.confirmationMessage ||
    (requiresFirstPagePhoto
      ? 'تعذر التحقق من عنوان الدرس من هذه الصورة — يُرجى تصوير أول صفحة من الدرس بوضوح قبل بدء الشرح.'
      : showNeedsConfirmation
      ? `تعرّف مبدئي على ${metadata.grade} — ${metadata.subject} — ${metadata.term} — يُرجى التأكيد`
      : `تم تحديد ${metadata.grade} — ${metadata.subject} — ${metadata.term}`);

  return (
    <div className="bg-[#F0F9FF] border-2 border-[#38BDF8]/50 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
      {/* High-priority verification banner */}
      <div className="bg-gradient-to-l from-[#0284C7] via-[#0EA5E9] to-[#8B5CF6] text-white p-4 sm:p-5 rounded-2xl shadow-md space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#FACC15] text-[#0F2A43] flex items-center justify-center font-bold text-sm shadow-xs">
              <Sparkles className="w-4 h-4 text-[#0F2A43]" />
            </span>
            <div>
              <span className="text-xs font-bold text-white">تحليل ذكاء اصطناعي متوافق مع المنهج السعودي</span>
              <p className="text-[11px] text-white/85">تعرّف مبدئي على بيانات الصفحة قبل إعداد الشرح التفصيلي</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {metadata.isManuallyEdited ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-950 bg-[#6EE7B7] px-2.5 py-1 rounded-full shadow-xs">
                <Lock className="w-3 h-3 text-emerald-950" />
                تعديل يدوي معتمد
              </span>
            ) : showNeedsConfirmation ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#78350F] bg-[#FEF3C7] px-2.5 py-1 rounded-full shadow-xs border border-[#FCD34D]">
                <BookOpen className="w-3.5 h-3.5 text-[#D97706]" />
                {`تعرّف غير مؤكد (${displayConfidenceLabel}) — يرجى التأكيد`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F2A43] bg-[#FEF08A] px-2.5 py-1 rounded-full shadow-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0284C7]" />
                {`ثقة القراءة: ${displayConfidenceLabel}`}
              </span>
            )}
          </div>
        </div>

        {/* The Exact Confirmation Statement Requested */}
        <div className="bg-white/15 border border-white/25 rounded-xl p-3 sm:p-4 text-center sm:text-right">
          <div className="text-base sm:text-lg font-black text-white font-['Readex_Pro',sans-serif] tracking-wide leading-relaxed">
            «{confirmationText}»
          </div>
        </div>

        {/* Verification Question & Immediate Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/20">
          <div className="flex items-center gap-2">
            <span className="text-lg">❓</span>
            <div>
              <span className="text-sm font-bold text-white font-['Readex_Pro',sans-serif]">
                {requiresFirstPagePhoto
                  ? 'يُرجى تصوير أول صفحة من الدرس'
                  : showNeedsConfirmation
                  ? 'يرجى تأكيد البيانات المكتشفة'
                  : 'هل هذا صحيح؟'}
              </span>
              <p className="text-[11px] text-white/90">
                {requiresFirstPagePhoto
                  ? 'لن يتم تخمين عنوان الدرس أو شرحه دون تحقق — التقط صورة أول صفحة من الدرس أو اكتب العنوان من زر التصحيح اليدوي.'
                  : showNeedsConfirmation
                  ? 'لم يظهر رقم الوحدة واسم الكتاب معاً بوضوح على الصفحة — راجع ما اكتُشف وعدّله إن لزم قبل بدء الشرح.'
                  : 'راجع الصف والمادة قبل بدء الشرح للتأكد من ملاءمته لدرسك.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              id="btn_confirm_metadata_direct"
              onClick={onConfirm}
              disabled={isLoading || requiresFirstPagePhoto}
              className="px-5 py-2.5 bg-gradient-to-l from-[#FACC15] to-[#FB923C] hover:from-[#FDE047] hover:to-[#FF7A59] text-[#0F2A43] text-xs sm:text-sm font-black rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-[#0F2A43]/30 border-t-[#0F2A43] rounded-full animate-spin"></div>
                  <span>جاري تحضير الشرح التفصيلي...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#0F2A43]" />
                  <span>{requiresFirstPagePhoto ? 'بانتظار تصوير أول صفحة من الدرس' : 'نعم، هذا صحيح (ابدأ الشرح المفصّل)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="btn_edit_metadata_toggle"
              onClick={() => setIsEditing(!isEditing)}
              className="px-3 py-2 bg-white/15 hover:bg-white/25 text-white text-xs font-bold rounded-xl border border-white/25 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{isEditing ? 'إغلاق التعديل' : 'تصحيح يدوي (إذا لزم)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Honest Source Reference Badge */}
      <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3 text-xs text-[#065F46] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
          <span className="leading-relaxed">
            <strong>تنويه المصدر:</strong>{' '}
            {metadata.kottbyMatchingEvidence ||
              `يُقدَّم الشرح بالذكاء الاصطناعي متوافقاً مع المنهج السعودي لـ ${metadata.grade}. رابط المصدر الرسمي للصف/الكتاب: منصة كتبي (www.kottby.net) • ومصدر ثانٍ: منصة مكتبتي.`}
          </span>
        </div>

        {metadata.suggestedKtbbyUrl && (
          <a
            href={metadata.suggestedKtbbyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[#0284C7] hover:text-[#0369A1] flex items-center gap-1 underline underline-offset-2 shrink-0"
          >
            <span>فتح المصدر الرسمي في كتبي</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {/* Editable Form (if user wants to override) */}
      {isEditing && (
        <div className="bg-white border border-[#BAE6FD] rounded-xl p-3.5 sm:p-4 space-y-3 animate-in fade-in duration-200">
          <div className="bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[11px] p-2.5 rounded-xl font-medium flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            <span>
              <strong>أولوية التعديل اليدوي (🔒):</strong> أي خيار تحدده هنا سيعتمده البروفيسور عند إعداد الشرح ويلتزم به.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
            {/* Stage Select */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">المرحلة الدراسية:</label>
              <select
                value={metadata.stage}
                onChange={(e) => handleStageChange(e.target.value as StageKey)}
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              >
                <option value="elementary">المرحلة الابتدائية</option>
                <option value="middle">المرحلة المتوسطة</option>
                <option value="high">المرحلة الثانوية</option>
              </select>
            </div>

            {/* Grade Select */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">الصف الدراسي:</label>
              <select
                value={metadata.grade}
                onChange={(e) => handleGradeChange(e.target.value)}
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              >
                {availableGrades.map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject Select */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">المادة الدراسية:</label>
              <select
                value={metadata.subject}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              >
                {SUBJECTS_LIST.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Division / Track */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">الفرع / المسار:</label>
              <select
                value={metadata.division || 'عام'}
                onChange={(e) => handleDivisionChange(e.target.value)}
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              >
                <option value="عام">عام / مشترك</option>
                <option value="علمي">علمي (علوم طبيعية / هندسة / صحة)</option>
                <option value="أدبي">أدبي (علوم إنسانية / شرعي / إدارة)</option>
                <option value="مسارات">مسارات تخصصية</option>
              </select>
            </div>

            {/* Term */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">الفصل الدراسي:</label>
              <select
                value={metadata.term}
                onChange={(e) => handleTermChange(e.target.value)}
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              >
                <option value="الفصل الدراسي الأول">الفصل الدراسي الأول</option>
                <option value="الفصل الدراسي الثاني">الفصل الدراسي الثاني</option>
                <option value="الفصل الدراسي الثالث">الفصل الدراسي الثالث</option>
              </select>
            </div>

            {/* Page Number */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">رقم الصفحة (اختياري):</label>
              <input
                type="text"
                value={metadata.pageNumber || ''}
                onChange={(e) => handlePageChange(e.target.value)}
                placeholder="إن كان ظاهراً في الصورة"
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              />
            </div>

            {/* Unit Number */}
            <div>
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">رقم الوحدة (اختياري):</label>
              <input
                type="text"
                value={metadata.unitNumber || ''}
                onChange={(e) => handleUnitChange(e.target.value)}
                placeholder="مثال: 1 أو الأولى"
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              />
            </div>

            {/* Detected Lesson Title */}
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-[#5B728A] mb-1">اسم الدرس المكتشف:</label>
              <input
                type="text"
                value={metadata.detectedTitle || ''}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="اكتب اسم الدرس كما يظهر في الصفحة"
                className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F2A43] focus:ring-2 focus:ring-[#0EA5E9]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Details summary */}
      <div className="bg-white border border-[#BAE6FD] rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#0F2A43] flex-wrap">
          <span className="text-[#5B728A] font-medium">الدرس المكتشف:</span>
          {metadata.detectedTitle?.trim() ? (
            <span className="font-bold text-[#0284C7]">{metadata.detectedTitle}</span>
          ) : (
            <span className="font-bold text-[#D97706]">لم يُتحقق منه — يُرجى تصوير أول صفحة من الدرس أو إدخال العنوان يدوياً</span>
          )}
          {metadata.bookSeries && (
            <span className="text-[#6D28D9] bg-[#F5F3FF] px-2 py-0.5 rounded-md border border-[#DDD6FE] font-bold">
              {metadata.bookSeries}
            </span>
          )}
          {metadata.unitNumber && (
            <span className="text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-md border border-[#A7F3D0] font-bold">
              الوحدة {metadata.unitNumber}{metadata.unitTitle ? `: ${metadata.unitTitle}` : ''}
            </span>
          )}
          {metadata.pageNumber && (
            <span className="text-[#0369A1] bg-[#E0F2FE] px-2 py-0.5 rounded-md border border-[#BAE6FD]">
              صفحة {metadata.pageNumber}
            </span>
          )}
        </div>

        <div className="text-[11px] text-[#5B728A]">
          المرحلة: <strong className="text-[#0F2A43]">{STAGES_CONFIG[metadata.stage]?.name || metadata.stage}</strong> | الصف:{' '}
          <strong className="text-[#0F2A43]">{metadata.grade}</strong> | المادة:{' '}
          <strong className="text-[#0F2A43]">{metadata.subject}</strong>
        </div>
      </div>
    </div>
  );
};
