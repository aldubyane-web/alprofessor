import React, { useState } from 'react';
import {
  Calculator,
  Atom,
  FlaskConical,
  Dna,
  Microscope,
  Languages,
  BookOpen,
  Moon,
  Globe2,
  Code,
  BrainCircuit,
  GraduationCap,
  Sparkles,
  BookOpenCheck,
  ChevronDown,
  Check,
  Layers,
  FlaskRound,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { GenderKey, GradeItem, HighSchoolDivision, StageKey, SubjectItem } from '../types';
import {
  GRADES_LIST,
  STAGES_CONFIG,
  SUBJECTS_LIST,
  KOTTBY_DETAILED_SOLUTIONS,
  KOTTBY_CORE_LESSONS,
  KOTTBY_OFFICIAL_BINDINGS,
  getKottbyBindingForGrade,
} from '../data/curriculumData';

interface GradeSubjectSelectorProps {
  selectedStage: StageKey;
  onSelectStage: (stage: StageKey) => void;
  selectedGrade: string;
  onSelectGrade: (grade: string) => void;
  selectedSubject: string;
  onSelectSubject: (subjectId: string) => void;
  term: string;
  onSelectTerm: (term: string) => void;
  onFetchFromKottbyDirectly?: (lessonTitle?: string, customQuestion?: string) => void;
  isLoadingKottby?: boolean;
}

const ICON_MAP: Record<string, React.ElementType> = {
  Calculator,
  Atom,
  FlaskConical,
  Dna,
  Microscope,
  Languages,
  BookOpen,
  Moon,
  Globe2,
  Code,
  BrainCircuit,
  Sparkles,
  GraduationCap,
  BookOpenCheck,
};

export const GradeSubjectSelector: React.FC<GradeSubjectSelectorProps> = ({
  selectedStage,
  onSelectStage,
  selectedGrade,
  onSelectGrade,
  selectedSubject,
  onSelectSubject,
  term,
  onSelectTerm,
  onFetchFromKottbyDirectly,
  isLoadingKottby = false,
}) => {
  const [highSchoolDivision, setHighSchoolDivision] = useState<HighSchoolDivision>('all');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [customLessonInput, setCustomLessonInput] = useState<string>('');

  // Get active Kottby binding
  const activeBinding = getKottbyBindingForGrade(selectedGrade);
  const kottbyUrl = activeBinding?.fullUrl || 'https://www.kottby.net';
  const kottbyPath = activeBinding?.path || '/';

  // Filter grades by stage and division (if in high school)
  const availableGrades = GRADES_LIST.filter((g) => {
    if (g.stage !== selectedStage) return false;
    if (selectedStage === 'high' && highSchoolDivision !== 'all') {
      return g.division === highSchoolDivision || g.division === 'common';
    }
    return true;
  });

  // Filter subjects by stage and division (if in high school)
  const availableSubjects = SUBJECTS_LIST.filter((s) => {
    if (!s.stages.includes(selectedStage)) return false;
    if (selectedStage === 'high' && highSchoolDivision !== 'all') {
      return s.division === highSchoolDivision || s.division === 'common';
    }
    return true;
  });

  const selectedSubjectObj = SUBJECTS_LIST.find((s) => s.id === selectedSubject);
  const selectedGradeObj = GRADES_LIST.find((g) => g.name === selectedGrade);

  // Available core lessons for current stage and subject
  const availableLessons = KOTTBY_CORE_LESSONS[selectedStage]?.[selectedSubject] || [];

  return (
    <div className="bg-white rounded-2xl border border-[#BAE6FD] shadow-sm p-4 sm:p-5 space-y-4">
      {/* Header bar with summary & Kottby.net source announcement */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E0F2FE]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center text-xs font-bold shadow-xs">
              📚
            </span>
            <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
              تحديد المسار والمنهج الدراسي ورابط المصدر الرسمي في كتبي
            </h3>
            <span className="text-[10px] font-bold text-[#0284C7] bg-[#E0F2FE] px-2.5 py-0.5 rounded-full border border-[#BAE6FD] flex items-center gap-1">
              <span>✨ شرح ذكاء اصطناعي متوافق مع المنهج السعودي</span>
            </span>
          </div>

          <p className="text-[11px] text-[#5B728A] flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-[#0284C7]">رابط المصدر الرسمي للصف/الكتاب:</span>
            <a
              href="https://www.kottby.net"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#0284C7] underline hover:text-[#7C3AED] inline-flex items-center gap-0.5"
            >
              منصة كتبي (www.kottby.net)
            </a>
            <span>• ومصدر ثانٍ:</span>
            <span className="font-bold text-[#7C3AED]">منصة مكتبتي</span>
          </p>
        </div>

        {/* Quick summary badge & Toggle button */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="text-xs font-bold text-[#0F2A43] bg-[#F0F9FF] px-3 py-1.5 rounded-xl border border-[#BAE6FD] text-right">
            <span className="text-[#0284C7]">{STAGES_CONFIG[selectedStage]?.name}</span> • <span>{selectedGrade}</span> • <span>{selectedSubjectObj?.name || selectedSubject}</span> ({term})
          </div>

          <button
            type="button"
            id="btn_toggle_curriculum_selector"
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#BAE6FD] hover:bg-[#E0F2FE] text-xs font-bold text-[#0284C7] hover:text-[#0369A1] flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
          >
            <span>{isExpanded ? 'طي الخيارات' : 'تعديل المسار'}</span>
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* DEDICATED KOTTBY SMART GATEWAY CARD */}
      <div className="bg-gradient-to-br from-[#E0F2FE]/80 via-[#F0F9FF] to-[#F5F3FF]/90 border border-[#7DD3FC] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#BAE6FD]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif] flex items-center gap-1.5">
                <span>🔗</span>
                <span>بوابة المصدر الرسمي في «كتبي» والشرح المفصّل بالذكاء الاصطناعي</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] text-white">
                رابط الصف الرسمي: {kottbyPath}
              </span>
            </div>
            <p className="text-xs text-[#334155] leading-relaxed">
              الشرح المعروض هو <strong>شرح ذكاء اصطناعي متوافق مع المنهج السعودي</strong>، مع توفير رابط المصدر الرسمي للصف/الكتاب في منصة كتبي (www.kottby.net) بجانب <strong>منصة مكتبتي</strong> كمصدر ثانٍ بالاسم.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <a
              href={kottbyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#E0F2FE] border border-[#7DD3FC] text-xs font-bold text-[#0284C7] rounded-xl shadow-2xs transition-all"
              title="فتح الرابط الرسمي للصف في موقع كتبي مباشرة"
            >
              <span>فتح المصدر الرسمي في كتبي ({kottbyPath})</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {onFetchFromKottbyDirectly && (
              <button
                type="button"
                onClick={() => onFetchFromKottbyDirectly(customLessonInput.trim() || selectedSubjectObj?.name || 'الدرس المعتمد')}
                disabled={isLoadingKottby}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-l from-[#FF7A59] to-[#F59E0B] hover:from-[#F97316] hover:to-[#EAB308] text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {isLoadingKottby ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>جاري إعداد الشرح المفصّل...</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>إعداد شرح مفصّل للدرس</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 4 Transparent Quality Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          <div className="bg-white/90 border border-[#BAE6FD] rounded-xl p-2.5 flex items-center gap-2">
            <span className="text-[#0EA5E9] font-bold text-sm">✨</span>
            <span className="text-[11px] font-bold text-[#0F2A43]">شرح ذكاء اصطناعي مفصّل دون اختصار</span>
          </div>
          <div className="bg-white/90 border border-[#DDD6FE] rounded-xl p-2.5 flex items-center gap-2">
            <span className="text-[#8B5CF6] font-bold text-sm">📚</span>
            <span className="text-[11px] font-bold text-[#0F2A43]">المراحل الـ ٥ بخطوات ومثالين محلولين</span>
          </div>
          <div className="bg-white/90 border border-[#A7F3D0] rounded-xl p-2.5 flex items-center gap-2">
            <span className="text-[#10B981] font-bold text-sm">🔗</span>
            <span className="text-[11px] font-bold text-[#0F2A43]">رابط المصدر الرسمي للصف في كتبي</span>
          </div>
          <div className="bg-white/90 border border-[#FDE68A] rounded-xl p-2.5 flex items-center gap-2">
            <span className="text-[#F59E0B] font-bold text-sm">📖</span>
            <span className="text-[11px] font-bold text-[#0F2A43]">منصة مكتبتي كمرجع ثانٍ بالاسم</span>
          </div>
        </div>

        {/* Quick Core Lesson Picker for Current Subject */}
        {availableLessons.length > 0 && onFetchFromKottbyDirectly && (
          <div className="pt-2 border-t border-[#BAE6FD]/80 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <span className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#10B981]"></span>
                <span>دروس مقترحة لهذا الصف والمادة (انقر لإعداد شرح ذكاء اصطناعي مفصّل):</span>
              </span>
              <span className="text-[10px] text-[#0284C7] font-semibold">متوافقة مع المنهج السعودي</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {availableLessons.map((les) => (
                <button
                  key={les.id}
                  type="button"
                  onClick={() => onFetchFromKottbyDirectly(les.title, les.defaultQuestion)}
                  disabled={isLoadingKottby}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-gradient-to-l hover:from-[#0EA5E9] hover:to-[#8B5CF6] border border-[#BAE6FD] hover:border-transparent text-[11px] font-bold text-[#0F2A43] hover:text-white transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                  title={les.summary}
                >
                  <span>📖 {les.title}</span>
                  <span className="text-[9px] opacity-75">({les.chapter.split(':')[0]})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Or enter custom lesson title to explain */}
        {onFetchFromKottbyDirectly && (
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
            <div className="relative flex-1 w-full">
              <input
                type="text"
                value={customLessonInput}
                onChange={(e) => setCustomLessonInput(e.target.value)}
                placeholder="أو اكتب اسم أي درس لإعداد شرح مفصّل له بالذكاء الاصطناعي (مثال: نظرية فيثاغورس، إعراب الفاعل)..."
                className="w-full bg-white border border-[#BAE6FD] rounded-xl px-3.5 py-2 text-xs text-[#0F2A43] placeholder-[#64748B] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9]"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customLessonInput.trim()) {
                    onFetchFromKottbyDirectly(customLessonInput.trim());
                  }
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (customLessonInput.trim()) {
                  onFetchFromKottbyDirectly(customLessonInput.trim());
                }
              }}
              disabled={!customLessonInput.trim() || isLoadingKottby}
              className="px-4 py-2 rounded-xl bg-gradient-to-l from-[#0284C7] to-[#8B5CF6] hover:from-[#0369A1] hover:to-[#7C3AED] text-white text-xs font-bold transition-all cursor-pointer shrink-0 disabled:opacity-40 shadow-xs"
            >
              اشرح هذا الدرس
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Content: Exact Logical Order (المرحلة ← الصف ← الفصل ← المادة) */}
      {isExpanded && (
        <div className="space-y-4 pt-1 animate-in fade-in duration-200">
          {/* ١. المرحلة الدراسية */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#0EA5E9] text-white text-[10px] flex items-center justify-center font-bold">١</span>
                <span>المرحلة الدراسية:</span>
              </label>
              <span className="text-[11px] text-[#5B728A]">اختر المرحلة للتعليم العام السعودي</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(STAGES_CONFIG) as StageKey[]).map((stageKey) => {
                const config = STAGES_CONFIG[stageKey];
                const isSelected = selectedStage === stageKey;
                const Icon = ICON_MAP[config.icon] || GraduationCap;

                return (
                  <button
                    key={stageKey}
                    id={`btn_stage_${stageKey}`}
                    type="button"
                    onClick={() => {
                      onSelectStage(stageKey);
                      const firstGrade = GRADES_LIST.find((g) => g.stage === stageKey);
                      if (firstGrade) onSelectGrade(firstGrade.name);
                    }}
                    className={`relative flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-br from-[#E0F2FE] to-[#F5F3FF] border-[#0EA5E9] text-[#0F2A43] font-bold shadow-xs ring-2 ring-[#0EA5E9]/20'
                        : 'bg-[#F0F9FF]/50 border-[#BAE6FD] text-[#1E3A5F] hover:bg-[#E0F2FE]/70 hover:border-[#8B5CF6]'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 left-2 w-4 h-4 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center text-[10px]">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                    <div className={`p-1.5 rounded-lg mb-1.5 ${isSelected ? 'bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white' : 'bg-[#E0F2FE] text-[#0284C7]'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold block">{config.name}</span>
                    <span className="text-[10px] text-[#5B728A] mt-0.5 hidden sm:block">{config.gradesCount}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* مسارات وتخصصات الثانوية إن كانت المرحلة ثانوية */}
          {selectedStage === 'high' && (
            <div className="bg-[#F5F3FF]/70 border border-[#DDD6FE] rounded-xl p-3 space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  <span>تصفية المسارات التخصصية:</span>
                </span>
                <span className="text-[11px] text-[#5B728A]">علمي، أدبي، أو عام</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setHighSchoolDivision('all');
                    const defaultGrade = GRADES_LIST.find((g) => g.stage === 'high');
                    if (defaultGrade) onSelectGrade(defaultGrade.name);
                  }}
                  className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all text-center cursor-pointer ${
                    highSchoolDivision === 'all'
                      ? 'bg-gradient-to-l from-[#8B5CF6] to-[#0EA5E9] border-transparent text-white shadow-xs'
                      : 'bg-white border-[#DDD6FE] text-[#1E3A5F] hover:bg-[#F5F3FF]'
                  }`}
                >
                  جميع المسارات
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHighSchoolDivision('scientific');
                    const sciGrade = GRADES_LIST.find((g) => g.stage === 'high' && g.division === 'scientific');
                    if (sciGrade) onSelectGrade(sciGrade.name);
                  }}
                  className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                    highSchoolDivision === 'scientific'
                      ? 'bg-gradient-to-l from-[#0EA5E9] to-[#10B981] border-transparent text-white shadow-xs'
                      : 'bg-white border-[#DDD6FE] text-[#0F2A43] hover:bg-[#E0F2FE]'
                  }`}
                >
                  <span>🔬</span>
                  <span>المسار العلمي</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHighSchoolDivision('literary');
                    const litGrade = GRADES_LIST.find((g) => g.stage === 'high' && g.division === 'literary');
                    if (litGrade) onSelectGrade(litGrade.name);
                  }}
                  className={`py-2 px-2 text-xs font-bold rounded-xl border transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                    highSchoolDivision === 'literary'
                      ? 'bg-gradient-to-l from-[#FF7A59] to-[#F59E0B] border-transparent text-white shadow-xs'
                      : 'bg-white border-[#DDD6FE] text-[#0F2A43] hover:bg-[#FFF1EC]'
                  }`}
                >
                  <span>📚</span>
                  <span>المسار الأدبي</span>
                </button>
              </div>
            </div>
          )}

          {/* ٢. الصف الدراسي & ٣. الفصل الدراسي في تسلسل منطقي */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* ٢. الصف الدراسي */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#8B5CF6] text-white text-[10px] flex items-center justify-center font-bold">٢</span>
                  <span>الصف الدراسي:</span>
                </label>
                {selectedGradeObj?.kottbyUrl && (
                  <a
                    href={selectedGradeObj.kottbyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] font-bold text-[#0284C7] hover:text-[#0369A1] bg-[#E0F2FE] hover:bg-[#BAE6FD] px-2 py-0.5 rounded-lg border border-[#7DD3FC] inline-flex items-center gap-1 transition-all"
                    title="فتح المصدر الرسمي لهذا الصف في منصة كتبي"
                  >
                    <span>رابط كتبي الرسمي</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="relative">
                <select
                  id="select_grade"
                  value={selectedGrade}
                  onChange={(e) => onSelectGrade(e.target.value)}
                  className="w-full appearance-none bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] focus:border-[#0EA5E9] transition-all cursor-pointer"
                >
                  {availableGrades.map((grade) => (
                    <option key={grade.id} value={grade.name}>
                      {grade.name} {grade.track ? `(${grade.track})` : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#0284C7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* ٣. الفصل الدراسي */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#10B981] text-white text-[10px] flex items-center justify-center font-bold">٣</span>
                <span>الفصل الدراسي:</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    id={`btn_term_${t}`}
                    onClick={() => onSelectTerm(t)}
                    className={`py-2 px-1 text-center rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      term === t
                        ? 'bg-gradient-to-l from-[#10B981] to-[#0EA5E9] border-transparent text-white shadow-xs'
                        : 'bg-[#F0F9FF] border-[#BAE6FD] text-[#1E3A5F] hover:bg-[#E0F2FE]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ٤. المادة الدراسية */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#FF7A59] text-white text-[10px] flex items-center justify-center font-bold">٤</span>
                <span>المادة الدراسية:</span>
              </label>
              <span className="text-[11px] text-[#0284C7] font-semibold">
                {availableSubjects.length} مادة دراسية في المنهج السعودي
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {availableSubjects.map((sub) => {
                const isSelected = selectedSubject === sub.id;
                const Icon = ICON_MAP[sub.iconName] || BookOpen;

                return (
                  <button
                    key={sub.id}
                    id={`btn_subject_${sub.id}`}
                    type="button"
                    onClick={() => onSelectSubject(sub.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                      isSelected
                        ? `bg-gradient-to-l ${sub.color || 'from-[#0EA5E9] to-[#8B5CF6]'} border-transparent text-white font-bold shadow-sm ring-2 ring-[#0EA5E9]/25`
                        : 'bg-white border-[#BAE6FD] text-[#1E3A5F] hover:border-[#8B5CF6] hover:bg-[#F5F3FF]'
                    }`}
                  >
                    <div className={`p-1.5 rounded-lg shrink-0 ${isSelected ? 'bg-white/25 text-white' : 'bg-[#E0F2FE] text-[#0284C7]'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="overflow-hidden min-w-0 flex-1">
                      <span className="text-xs font-bold truncate block">{sub.name}</span>
                      {selectedStage === 'high' && sub.division && (
                        <span className={`text-[9px] block ${isSelected ? 'text-white/85' : 'text-[#5B728A]'}`}>
                          {sub.division === 'scientific' ? 'علمي' : sub.division === 'literary' ? 'أدبي' : 'مشترك'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* روابط المصادر الرسمية في منصة كتبي kottby.net */}
          <div className="pt-2 border-t border-[#E0F2FE]">
            <div className="flex items-center justify-between pb-2 flex-wrap gap-1">
              <span className="text-xs font-bold text-[#0F2A43] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0EA5E9]"></span>
                <span>روابط مصادر رسمية في منصة كتبي (www.kottby.net) — ومصدر ثانٍ: منصة مكتبتي:</span>
              </span>
              <span className="text-[10px] text-[#0284C7]">انقر لفتح المصدر الرسمي</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {KOTTBY_DETAILED_SOLUTIONS.map((sol) => (
                <a
                  key={sol.id}
                  href={sol.kottbyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[11px] font-bold text-[#0F2A43] hover:text-[#0284C7] transition-all"
                  title={sol.description}
                >
                  <span>{sol.lessonTitle}</span>
                  <ExternalLink className="w-2.5 h-2.5 text-[#0284C7]" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
