import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, MessageCircle, Lightbulb, Volume2 } from 'lucide-react';
import { ChatMessage, GenderKey } from '../types';
import { ProfessorSpeaker } from '../utils/speech';

interface ProfessorChatProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  gender: GenderKey;
}

export const ProfessorChat: React.FC<ProfessorChatProps> = ({
  messages,
  onSendMessage,
  isLoading,
  gender,
}) => {
  const [inputText, setInputText] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isLoading) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const handleSpeak = (text: string) => {
    ProfessorSpeaker.speak(text, 'ar-SA');
  };

  const QUICK_QUESTIONS = [
    'اشرح لي الخطوة الأولى بطريقة أبسط 💡',
    'أعطني مثالاً مشابهاً من الحياة اليومية 🇸🇦',
    'كيف أحل هذه المسألة بسرعة في الاختبار؟ ⏱️',
    'ما هي القاعدة النحوية/الرياضية الأساسية هنا؟ 📐',
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#BAE6FD] shadow-sm flex flex-col h-[520px]">
      {/* Chat Top Header */}
      <div className="p-4 border-b border-[#BAE6FD] flex items-center justify-between bg-gradient-to-l from-[#E0F2FE] via-[#F0F9FF] to-[#F5F3FF] rounded-t-2xl">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center font-bold text-base shadow-sm">
            🎓
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#0F2A43] flex items-center gap-1.5 font-['Readex_Pro',sans-serif]">
              محادثة مباشرة مع «البروفيسور»
              <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse"></span>
            </h3>
            <p className="text-[11px] text-[#5B728A]">
              {gender === 'girl' ? 'اسألي البروفيسور عن أي خطوة غير واضحة وسيجيبكِ فوراً بصوت مسموع' : 'اسأل البروفيسور عن أي خطوة غير واضحة وسيجيبك فوراً بصوت مسموع'}
            </p>
          </div>
        </div>
      </div>

      {/* Messages List Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gradient-to-b from-white to-[#F0F9FF]/40">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#5B728A] space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center text-2xl border border-[#BAE6FD]">
              💬
            </div>
            <p className="text-xs text-[#475569] max-w-xs leading-relaxed font-medium">
              هل ترغب في توضيح إضافي حول هذه المسألة؟ اكتب سؤالك هنا وسيشرحه لك البروفيسور بصدر رحب.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isProfessor = msg.sender === 'professor';

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isProfessor ? 'justify-start' : 'justify-end'}`}
              >
                {isProfessor && (
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center text-xs shrink-0 mt-0.5 shadow-xs">
                    👴
                  </div>
                )}

                <div className="flex flex-col gap-1 max-w-[82%]">
                  <div
                    className={`rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      isProfessor
                        ? 'bg-[#F0F9FF] text-[#0F2A43] rounded-tr-none border border-[#BAE6FD] font-medium'
                        : 'bg-gradient-to-l from-[#0EA5E9] to-[#6366F1] text-white rounded-tl-none font-medium shadow-xs'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {isProfessor && (
                    <button
                      onClick={() => handleSpeak(msg.text)}
                      className="self-start flex items-center gap-1 text-[11px] text-[#0284C7] hover:text-[#7C3AED] font-bold px-2 py-0.5 rounded-md hover:bg-[#E0F2FE] transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>استمع للإجابة</span>
                    </button>
                  )}
                </div>

                {!isProfessor && (
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#FF7A59] to-[#F59E0B] text-white flex items-center justify-center text-xs shrink-0 mt-0.5 shadow-xs">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-[#0369A1] italic p-2 bg-[#E0F2FE] border border-[#BAE6FD] rounded-xl w-fit">
            <div className="w-3.5 h-3.5 border-2 border-[#0EA5E9] border-t-transparent rounded-full animate-spin"></div>
            <span>البروفيسور يكتب الإجابة والتوضيح...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Bar */}
      <div className="px-3 py-2 bg-[#F5F3FF] border-t border-[#DDD6FE] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[10px] font-bold text-[#7C3AED] shrink-0">اقتراحات:</span>
        {QUICK_QUESTIONS.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSendMessage(q)}
            disabled={isLoading}
            className="px-2.5 py-1 bg-white hover:bg-[#FFFBEB] hover:text-[#0F2A43] hover:border-[#FACC15] border border-[#DDD6FE] rounded-lg text-[11px] font-semibold text-[#1E3A5F] whitespace-nowrap transition-all active:scale-95 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Input Bar */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-[#BAE6FD] bg-white rounded-b-2xl flex items-center gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="اكتب سؤالك أو استفسارك للبروفيسور هنا..."
          disabled={isLoading}
          className="flex-1 bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#0F2A43] focus:outline-hidden focus:ring-2 focus:ring-[#0EA5E9] focus:bg-white transition-all placeholder:text-[#64748B]"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || isLoading}
          className="p-2.5 bg-gradient-to-l from-[#0EA5E9] to-[#8B5CF6] hover:opacity-90 text-white rounded-xl disabled:opacity-40 transition-all shadow-sm shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4 transform rotate-180" />
        </button>
      </form>
    </div>
  );
};
