import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, Sparkles, Bot, User, Loader2, Maximize2, Minimize2,
  HelpCircle, Briefcase, Search, FileText, MessageCircle
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const PREDEFINED_RESPONSES: Record<string, string> = {
  jobs_search: `**Ish qidirish:**

1. "Ishlar" bo'limiga o'ting
2. Qidiruv maydonida kalit so'zlarni kiriting
3. Filtrlardan foydalaning:
   - Tuman bo'yicha
   - Toifa bo'yicha
   - Narx oralig'i bo'yicha
4. Mos keladigan ishga "Ariza topshirish" tugmasini bosing
5. Xabar yozing va yuboring

**Maslahat:** Profilingizni to'ldiring, bu sizning imkoniyatlaringizni oshiradi!`,

  post_job: `**Ish e'lon qilish:**

1. Ish beruvchi paneliga kiring
2. "Yangi e'lon berish" tugmasini bosing
3. Quyidagi ma'lumotlarni to'ldiring:
   - Ish nomi
   - Tavsif
   - Narx
   - Hudud
   - Talablar
4. "Yuborish" tugmasini bosing

**Eslatma:** E'loningiz 30 kun davomida faol bo'ladi. Premium xizmat orqali TOP ga chiqaring!`,

  contract: `**Shartnoma tuzish:**

1. Nomzod bilan kelishib oling
2. "Shartnoma tuzish" tugmasini bosing
3. Shartlarni kiriting:
   - Boshlanish va tugash sanasi
   - Narx
   - Qo'shimcha shartlar
4. Ikkala tomon imzolashi kerak
5. Admin tasdiqlaydi

**Muhim:** Shartnoma qonuniy hujjat hisoblanadi!`,

  dispute: `**Nizo yuzaga kelsa:**

1. Shartnoma sahifasiga o'ting
2. "Nizo ochish" tugmasini bosing
3. Muammoni batafsil yozing
4. Admin 24-48 soat ichida ko'rib chiqadi
5. Hal qilish yo'llari taklif etiladi

**Maslahat:** Avval ikki tomonlama muzokaralar o'tkazing!`,

  profile: `**Profilni to'ldirish:**

1. "Profil" bo'limiga o'ting
2. Quyidagilarni qo'shing:
   - To'liq ism
   - Telefon raqam
   - Bio (o'zingiz haqingizda)
   - Ko'nikmalar
   - Tajriba darajasi
3. Rasm yuklang
4. "Saqlash" tugmasini bosing

**Bonus:** 100% to'ldirilgan profil ko'proq ish takliflari oladi!`
};

export default function ChatAssistant() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: t('chat.ai_welcome', { name: profile?.fullName || t('common.unknown') })
    }
  ]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleQuestionClick = (questionKey: string, questionText: string) => {
    setMessages(prev => [...prev, { role: 'user', content: questionText }]);
    setLoading(true);

    setTimeout(() => {
      const response = PREDEFINED_RESPONSES[questionKey] || PREDEFINED_RESPONSES.jobs_search;
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: response }
      ]);
      setLoading(false);
    }, 500);
  };

  const questions = [
    { 
      key: 'jobs_search',
      icon: Search, 
      label: t('chat.ai_label_jobs'), 
      text: t('chat.ai_prompt_jobs'),
      color: 'text-blue-500 dark:text-blue-400'
    },
    { 
      key: 'post_job',
      icon: Briefcase, 
      label: t('chat.ai_label_post'), 
      text: t('chat.ai_prompt_post'),
      color: 'text-emerald-500 dark:text-emerald-400'
    },
    { 
      key: 'contract',
      icon: FileText, 
      label: t('chat.ai_label_contract'), 
      text: t('chat.ai_prompt_contract'),
      color: 'text-purple-500 dark:text-purple-400'
    },
    { 
      key: 'dispute',
      icon: HelpCircle, 
      label: t('chat.ai_label_dispute'), 
      text: t('chat.ai_prompt_dispute'),
      color: 'text-amber-500 dark:text-amber-400'
    },
    { 
      key: 'profile',
      icon: User, 
      label: 'Profilni to\'ldirish', 
      text: 'Profilni qanday to\'ldirish kerak?',
      color: 'text-rose-500 dark:text-rose-400'
    },
  ];

  return (
    <>
      {/* Floating Toggle Button */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-8 right-8 z-50 w-16 h-16 bg-primary text-primary-foreground rounded-full shadow-2xl shadow-primary/30 flex items-center justify-center group"
      >
        {isOpen ? <X size={28} /> : <Sparkles size={28} className="group-hover:rotate-12 transition-transform" />}
        {!isOpen && (
          <span className="absolute -top-2 -right-2 w-6 h-6 bg-destructive text-white text-[10px] font-black rounded-full flex items-center justify-center animate-bounce">
            AI
          </span>
        )}
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-28 right-8 z-50 bg-card dark:bg-slate-800 border border-border shadow-2xl flex flex-col transition-all duration-300 overflow-hidden ${
              isExpanded ? 'w-[600px] h-[700px] rounded-[40px]' : 'w-[400px] h-[550px] rounded-[32px]'
            }`}
          >
            {/* Header */}
            <div className="p-6 bg-primary text-primary-foreground flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <Bot size={24} />
                </div>
                <div>
                  <h3 className="font-black tracking-tight">{t('chat.ai_assistant')}</h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">{t('chat.ai_online')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  {isExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth bg-secondary/20 dark:bg-slate-900/50"
            >
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    msg.role === 'assistant' ? 'bg-primary/10 text-primary' : 'bg-secondary text-foreground'
                  }`}>
                    {msg.role === 'assistant' ? <Bot size={18} /> : <User size={18} />}
                  </div>
                  <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'assistant'
                      ? 'bg-card dark:bg-slate-800 text-foreground rounded-tl-none border border-border'
                      : 'bg-primary text-primary-foreground rounded-tr-none'
                  }`}>
                    <div className="markdown-body prose prose-sm dark:prose-invert max-w-none">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Bot size={18} />
                  </div>
                  <div className="bg-card dark:bg-slate-800 p-4 rounded-2xl rounded-tl-none border border-border">
                    <Loader2 size={18} className="animate-spin text-primary" />
                  </div>
                </div>
              )}
            </div>

            {/* Predefined Questions */}
            <div className="p-6 border-t border-border bg-card dark:bg-slate-800">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
                {messages.length === 1 ? 'Savol tanlang:' : 'Boshqa savollar:'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {questions.map((q) => (
                  <button
                    key={q.key}
                    onClick={() => handleQuestionClick(q.key, q.text)}
                    disabled={loading}
                    className="flex flex-col items-center gap-2 p-3 bg-secondary/50 dark:bg-slate-700/50 hover:bg-secondary dark:hover:bg-slate-700 border border-border rounded-xl text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
                  >
                    <q.icon size={20} className={`${q.color} group-hover:scale-110 transition-transform`} />
                    <span className="text-center text-foreground">{q.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-center text-muted-foreground mt-4 font-bold uppercase tracking-widest opacity-50">
                {t('chat.ai_disclaimer')}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
