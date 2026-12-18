import React, { useState } from 'react';
import { X, Bookmark, Trash2, Search, ArrowRight, ExternalLink, Calendar } from 'lucide-react';
import { ProfessorExplanation } from '../types';

interface SavedExplanationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedList: ProfessorExplanation[];
  onSelectExplanation: (item: ProfessorExplanation) => void;
  onDeleteExplanation: (id: string) => void;
}

export const SavedExplanationsModal: React.FC<SavedExplanationsModalProps> = ({
  isOpen,
  onClose,
  savedList,
  onSelectExplanation,
  onDeleteExplanation,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const filteredList = savedList.filter(
    (item) =>
      item.detectedTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.subjectIdentified?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.extractedQuestion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.grade.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2A43]/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl border border-[#BAE6FD] w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="p-5 border-b border-[#BAE6FD] flex items-center justify-between bg-gradient-to-l from-[#E0F2FE] via-[#F0F9FF] to-[#F5F3FF]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FACC15] to-[#FF7A59] text-white flex items-center justify-center font-bold text-base shadow-xs">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F2A43] font-['Readex_Pro',sans-serif]">
                سجل الشروحات والمسائل المحفوظة ({savedList.length})
              </h3>
              <p className="text-xs text-[#5B728A]">
                ارجع لمسائلك المشروحة لمراجعتها قبل الاختبارات
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#E0F2FE] text-[#5B728A] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-[#E0F2FE] bg-white">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في المسائل المحفوظة أو المادة أو الصف..."
              className="w-full bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] pr-10 placeholder:text-[#64748B]"
            />
            <Search className="w-4 h-4 text-[#0EA5E9] absolute right-3.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* List of Saved Explanations */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredList.length === 0 ? (
            <div className="text-center py-12 text-[#5B728A] space-y-2">
              <Bookmark className="w-12 h-12 mx-auto text-[#FACC15]" />
              <p className="text-sm font-bold text-[#0F2A43]">
                {savedList.length === 0 ? 'لا توجد شروحات محفوظة بعد' : 'لا توجد نتائج مطابقة لبحثك'}
              </p>
              <p className="text-xs text-[#5B728A]">
                عندما يشرح لك البروفيسور مسألة، اضغط على زر "حفظ" لحفظها هنا.
              </p>
            </div>
          ) : (
            filteredList.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-[#BAE6FD] hover:border-[#0EA5E9] bg-white hover:bg-[#F0F9FF] transition-all flex items-start justify-between gap-3 group"
              >
                <div
                  className="flex-1 cursor-pointer space-y-1.5"
                  onClick={() => {
                    onSelectExplanation(item);
                    onClose();
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F5F3FF] text-[#7C3AED] border border-[#DDD6FE]">
                      {item.subjectIdentified || item.subject}
                    </span>
                    <span className="text-[11px] font-semibold text-[#5B728A]">
                      {item.grade}
                    </span>
                    <span className="text-[10px] text-[#64748B] flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(item.timestamp).toLocaleDateString('ar-SA')}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-[#0F2A43] group-hover:text-[#0284C7] font-['Readex_Pro',sans-serif]">
                    {item.detectedTitle}
                  </h4>

                  <p className="text-xs text-[#334155] line-clamp-2 leading-relaxed font-medium">
                    {item.extractedQuestion}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      onSelectExplanation(item);
                      onClose();
                    }}
                    className="px-3 py-1.5 bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] hover:opacity-90 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    فتح الشرح
                  </button>

                  <button
                    onClick={() => onDeleteExplanation(item.id)}
                    className="p-2 rounded-xl text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="حذف من السجل"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
