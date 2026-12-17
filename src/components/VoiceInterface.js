// AI provider selection lives in src/utils/aiClient.js.
import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ExploreModal from './ExploreModal';
import SaveVoiceChatModal from './SaveVoiceChatModal';
import { awardPoints } from '../utils/pointsUtils';
import { updateTaskProgress } from '../utils/learningUtils';
import {
  initializeUserStats,
  recordMessage
} from '../utils/leaderboardUtils';
import "./VoiceInterface.css";
import "./ChatInterface.css";
import { isElevenLabsConfigured, speakWithElevenLabs, stopElevenLabsSpeech } from "../utils/elevenLabsTTS";
import { askAI } from "../utils/aiClient";
import { chatHtml, chatPlainText } from "../utils/chatFormatting";
import { Home, MessageSquare, Bookmark, Compass, Mic, MicOff, Square, LoaderCircle, VolumeX, Volume2, Trash2, History, Info, Check, CircleAlert, RotateCcw } from "lucide-react";

/** ---------- Advanced Voice System ---------- */

/** ---------- Enhanced Memory System (from ChatInterface) ---------- */
const VOICE_MEMORY_STORAGE_KEY = "stellar_voice_memory";
const MAX_MEMORY_MESSAGES = 100;
const ENHANCED_CONTEXT_WINDOW = 20;
// After this long without a reply, a Stop button appears
const SLOW_REPLY_MS = 8000;
// Long replies are spoken a sentence or two at a time: Chrome's online
// voices stop by themselves after about 15 seconds of one utterance.
const SPEECH_CHUNK_CHARS = 220;

const saveVoiceConversationMemory = (messages) => {
  try {
    const memoryData = {
      // Error notices are about this moment only, so they are not kept
      messages: messages.filter((m) => !m.error).slice(-MAX_MEMORY_MESSAGES),
      timestamp: Date.now(),
      version: "2.0"
    };
    localStorage.setItem(VOICE_MEMORY_STORAGE_KEY, JSON.stringify(memoryData));
  } catch (error) {
    console.warn("Failed to save voice conversation memory:", error);
  }
};

const loadVoiceConversationMemory = () => {
  try {
    const stored = localStorage.getItem(VOICE_MEMORY_STORAGE_KEY);
    if (!stored) {
      return null;
    }

    const memoryData = JSON.parse(stored);
    const isRecent = Date.now() - memoryData.timestamp < 30 * 24 * 60 * 60 * 1000; // 30 days

    if (isRecent && Array.isArray(memoryData.messages) && memoryData.messages.length) {
      const messages = memoryData.messages.filter(
        (m) => m && typeof m.text === 'string' && !m.error && !LEGACY_ERRORS.has(m.text)
      );
      return messages.length ? messages : null;
    }
  } catch (error) {
    console.warn("Failed to load voice conversation memory:", error);
  }
  return null;
};

const clearVoiceConversationMemory = () => {
  try {
    localStorage.removeItem(VOICE_MEMORY_STORAGE_KEY);
  } catch (error) {
    console.warn("Failed to clear voice conversation memory:", error);
  }
};

// Enhanced context building with full conversation history (from working chat interface)
const buildConversationContext = (messages) => {

  if (messages.length <= 1) {
    return "";
  }

  // Get ALL conversation messages (excluding welcome message)
  const conversationMessages = messages
    .slice(1) // Skip welcome message
    .filter(msg => !msg.loading && !msg.error && msg.text) // no loading, empty or error bubbles
    .slice(-ENHANCED_CONTEXT_WINDOW) // Take most recent messages for context
    .map(msg => {
      const role = msg.sender === "user" ? "Human" : "Assistant";
      return `${role}: ${msg.text}`;
    });


  if (conversationMessages.length === 0) {
    return "";
  }

  const context = `\n\nConversation History:\n${conversationMessages.join('\n')}\n\nCurrent Request:\n`;
  return context;
};

let lastMessageId = 0;
/** Message ids are the time in ms (shown under each bubble), kept unique */
const newMessageId = () => {
  lastMessageId = Math.max(Date.now(), lastMessageId + 1);
  return lastMessageId;
};

/** Keeps a dialog's Tab key inside it */
const trapTab = (event) => {
  if (event.key !== 'Tab') return;
  const focusable = event.currentTarget.querySelectorAll('button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])');
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
};

/**
 * Split text for speech: whole sentences, grouped up to SPEECH_CHUNK_CHARS.
 * A sentence longer than that is split at its last space before the limit.
 */
export const splitForSpeech = (text, max = SPEECH_CHUNK_CHARS) => {
  const sentences = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .match(/[^.!?؟،;:\n]+[.!?؟،;:]*\s*/g) || [];
  const chunks = [];
  let current = '';
  const push = (piece) => {
    let rest = piece.trim();
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max);
      const at = cut > max / 2 ? cut : max;
      chunks.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    return rest;
  };
  sentences.forEach((sentence) => {
    if ((current + sentence).length <= max) {
      current += sentence;
    } else {
      if (current.trim()) chunks.push(current.trim());
      current = push(sentence) + ' ';
    }
  });
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter(Boolean);
};

/**
 * Which language a piece of a reply is in, by its letters. A bilingual
 * reply ("Ba (ب) is the second letter" under an Arabic heading) is read
 * piece by piece in the right voice instead of an English voice skipping
 * the Arabic or an Arabic voice spelling out the English.
 */
const chunkLanguage = (chunk, fallback) => {
  const arabic = (chunk.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (chunk.match(/[A-Za-z]/g) || []).length;
  if (arabic > latin) return 'ar';
  if (latin > arabic) return 'en';
  return fallback;
};

/** Speech text: no markdown, no emoji, lines joined into sentences */
const speechText = (text) => chatPlainText(text)
  .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
  .replace(/^•\s*/gm, '')
  .replace(/\n+/g, '. ')
  .replace(/([.!?؟])\s*\.\s/g, '$1 ')
  .replace(/\.\s*\./g, '.')
  .trim();

// Enhanced Voice Selection for Natural AI Speech
const getNaturalVoices = (language, availableVoices) => {
  if (!availableVoices || availableVoices.length === 0) return [];

  // High-quality voices in order of preference
  const naturalVoices = {
    en: [
      // Premium/Neural voices (highest quality)
      'Microsoft Aria Online (Natural) - English (United States)',
      'Microsoft Jenny Online (Natural) - English (United States)',
      'Microsoft Guy Online (Natural) - English (United States)',
      'Microsoft Ava Online (Natural) - English (United States)',
      'Microsoft Brian Online (Natural) - English (United States)',
      'Microsoft Emma Online (Natural) - English (United States)',
      'Google UK English Female',
      'Google UK English Male',
      'Google US English',
      // Standard high-quality voices
      'Microsoft Zira Desktop - English (United States)',
      'Microsoft David Desktop - English (United States)',
      'Microsoft Mark - English (United States)',
      'Microsoft Hazel - English (Great Britain)',
      'Alex', // macOS
      'Samantha', // macOS
      'Victoria', // macOS
      'Karen', // macOS
      // Fallbacks
      'en-US',
      'en-GB'
    ],
    ar: [
      // Premium Neural Arabic voices (highest quality)
      'Microsoft Salma Online (Natural) - Arabic (Egypt)',
      'Microsoft Shakir Online (Natural) - Arabic (Egypt)',
      'Microsoft Hamed Online (Natural) - Arabic (Saudi Arabia)',
      'Microsoft Zariyah Online (Natural) - Arabic (Saudi Arabia)',
      'Microsoft Amina Online (Natural) - Arabic (Saudi Arabia)',
      'Microsoft Bassel Online (Natural) - Arabic (Syria)',

      // Google Arabic voices
      'Google العربية',
      'Google Arabic',
      'Arabic Google',

      // Standard Microsoft Arabic voices
      'Microsoft Naayf - Arabic (Saudi Arabia)',
      'Microsoft Hoda - Arabic (Egypt)',
      'Microsoft Amira - Arabic (Egypt)',

      // Regional variations
      'Arabic (Saudi Arabia)',
      'Arabic (Egypt)',
      'Arabic (UAE)',
      'Arabic (Jordan)',
      'Arabic (Lebanon)',

      // Browser fallbacks
      'ar-SA',
      'ar-EG',
      'ar-AE',
      'ar-JO',
      'ar-LB',
      'ar'
    ]
  };

  const preferredNames = naturalVoices[language] || naturalVoices.en;
  const filtered = [];

  // First pass: Find exact matches
  for (const preferredName of preferredNames) {
    const voice = availableVoices.find(v =>
      v.name === preferredName ||
      v.name.includes(preferredName) ||
      preferredName.includes(v.name)
    );
    if (voice && !filtered.find(f => f.name === voice.name)) {
      filtered.push(voice);
    }
  }

  // Second pass: Find by language if no exact matches
  if (filtered.length === 0) {
    const langVoices = availableVoices.filter(v => {
      if (!v.lang) return false;
      const lowerLang = v.lang.toLowerCase();

      if (language === 'ar') {
        // More comprehensive Arabic detection
        return lowerLang.startsWith('ar') ||
               lowerLang.includes('arabic') ||
               lowerLang.includes('عربي') ||
               v.name.toLowerCase().includes('arabic') ||
               v.name.includes('العربية');
      } else {
        return lowerLang.startsWith('en');
      }
    });
    filtered.push(...langVoices);
  }

  // Third pass: Very loose Arabic detection if still nothing found
  if (language === 'ar' && filtered.length === 0) {
    const anyArabicVoice = availableVoices.find(v =>
      v.name.toLowerCase().includes('arab') ||
      v.name.includes('عرب') ||
      v.name.includes('سعود') ||
      v.name.includes('مصر') ||
      v.name.toLowerCase().includes('saudi') ||
      v.name.toLowerCase().includes('egypt')
    );
    if (anyArabicVoice) {
      filtered.push(anyArabicVoice);
    }
  }

  return filtered.slice(0, 10); // Return top 10 natural voices
};

// Without an installed Arabic voice, the browser is asked for Arabic by
// language tag alone, and these entries let the learner choose the accent
const SYNTHETIC_ARABIC_VOICES = [
  { name: 'ar-SA', label: { en: 'Arabic (Saudi Arabia)', ar: 'العربية (السعودية)' }, lang: 'ar-SA', synthetic: true },
  { name: 'ar-EG', label: { en: 'Arabic (Egypt)', ar: 'العربية (مصر)' }, lang: 'ar-EG', synthetic: true },
  { name: 'ar-AE', label: { en: 'Arabic (UAE)', ar: 'العربية (الإمارات)' }, lang: 'ar-AE', synthetic: true }
];

// Enhanced Arabic Voice Getter - Always returns at least one Arabic voice
const getArabicVoices = (availableVoices) => {
  const arabicVoices = getNaturalVoices('ar', availableVoices);
  return arabicVoices.length === 0 ? SYNTHETIC_ARABIC_VOICES : arabicVoices;
};

// Voice Commands System
const getVoiceCommands = (language) => {
  if (language === 'ar') {
    return {
      'مسح المحادثة': { action: 'clearChat', response: 'تم مسح المحادثة' },
      'حفظ المحادثة': { action: 'saveChat', response: 'جاري حفظ المحادثة' },
      'التبديل للمحادثة': { action: 'switchMode', response: 'التبديل إلى وضع المحادثة' },
      'توقف عن الكلام': { action: 'stopSpeaking', response: null },
      'كرر ذلك': { action: 'repeatLast', response: 'إعادة الرسالة الأخيرة' }
    };
  }

  return {
    'clear chat': { action: 'clearChat', response: 'Chat cleared' },
    'save conversation': { action: 'saveChat', response: 'Saving conversation' },
    'switch to chat': { action: 'switchMode', response: 'Switching to chat mode' },
    'stop speaking': { action: 'stopSpeaking', response: null },
    'repeat that': { action: 'repeatLast', response: 'Repeating last message' }
  };
};

/** ---------- Enhanced AI Integration ----------
 * Provider selection lives in src/utils/aiClient.js; this screen only builds
 * the prompt. `askAI` has a time limit and throws an error if no AI service
 * answers, so a dropped connection cannot leave the voice screen waiting. */
const getVoiceAIResponse = async (prompt, conversationContext = "") => {
  // Enhanced memory and context instructions
  const memoryInstruction = conversationContext
    ? "\n\nIMPORTANT MEMORY CONTEXT: You have access to our full conversation history above. When the user refers to something they mentioned before (like 'the book I mentioned', 'what I said earlier', 'that thing from before'), look back through the conversation history to find what they're referring to and respond accordingly. Use this context to provide more relevant and connected responses."
    : "";

  // Add bullet point formatting instruction for voice
  const bulletPointInstruction = "\n\nIMPORTANT FORMATTING: Reply in plain text only. Do NOT use Markdown: no asterisks, no **bold**, no # headings, no --- lines, no backticks. Put each main point on its own line starting with • and keep it conversational, short and easy to read aloud.";

  const enhancedPrompt = conversationContext
    ? prompt + conversationContext + memoryInstruction + bulletPointInstruction
    : prompt + bulletPointInstruction;

  const { text } = await askAI(enhancedPrompt);
  return text;
};

// Interface copy for the voice tutor (calm, short, no exclamation marks)
const TRANSLATIONS = {
  en: {
    voiceAssistant: "Voice tutor",
    listening: "Listening — tap to stop",
    speaking: "Speaking",
    processing: "Thinking",
    ready: "Tap to speak",
    save: "Save",
    explore: "Explore",
    chatMode: "Chat",
    home: "Home",
    stop: "Stop speaking",
    stopWaiting: "Stop",
    slow: "This is taking longer than usual.",
    clear: "Clear",
    voice: "Voice",
    autoVoice: "Automatic",
    you: "You",
    tutor: "Tutor",
    replay: "Play again",
    micStart: "Start listening",
    micStop: "Stop listening",
    heard: "Heard",
    welcomeMessage: "Tap the microphone and ask me about Arabic letters, words or sentences. I'll answer out loud.",
    chatCleared: "Conversation cleared",
    conversationSaved: "Conversation saved",
    memoryRestored: "Your last conversation is back",
    syntheticVoice: "Using a basic Arabic voice. Add an Arabic voice in your system settings for clearer speech",
    errorUnreachable: "I can't connect right now. Check the internet, then try again.",
    errorOffline: "You're offline. Connect to the internet, then try again.",
    stopped: "Stopped. Ask again when you're ready.",
    tryAgain: "Try again",
    unsupported: "Voice input doesn't work in this browser. You can type to the tutor instead, or open this page in Chrome or Edge.",
    openChat: "Type instead",
    micDenied: "The microphone is blocked. Allow it in the browser's site settings, then tap the microphone again.",
    micMissing: "No microphone was found. Connect one, or type to the tutor instead.",
    clearTitle: "Clear this conversation",
    clearConfirmTitle: "Clear this conversation?",
    clearConfirmBody: "The messages on this screen will be removed. Conversations you saved stay in Saved voice chats.",
    cancel: "Cancel"
  },
  ar: {
    voiceAssistant: "المساعد الصوتي",
    listening: "أستمع إليك — اضغط للإيقاف",
    speaking: "أتحدث",
    processing: "أفكّر",
    ready: "اضغط وتحدّث",
    save: "حفظ",
    explore: "استكشاف",
    chatMode: "محادثة",
    home: "الرئيسية",
    stop: "إيقاف الصوت",
    stopWaiting: "إيقاف",
    slow: "يستغرق هذا وقتًا أطول من المعتاد.",
    clear: "مسح",
    voice: "الصوت",
    autoVoice: "تلقائي",
    you: "أنت",
    tutor: "المساعد",
    replay: "إعادة التشغيل",
    micStart: "ابدأ الاستماع",
    micStop: "أوقف الاستماع",
    heard: "سمعت",
    welcomeMessage: "اضغط على الميكروفون واسألني عن الحروف أو الكلمات أو الجمل العربية، وسأجيبك بصوت مسموع.",
    chatCleared: "تم مسح المحادثة",
    conversationSaved: "تم حفظ المحادثة",
    memoryRestored: "عادت محادثتك السابقة",
    syntheticVoice: "يُستخدم صوت عربي بسيط. أضف صوتًا عربيًا من إعدادات النظام لنطق أوضح",
    errorUnreachable: "تعذّر الاتصال الآن. تحقّق من الإنترنت ثم حاول مرة أخرى.",
    errorOffline: "أنت غير متصل بالإنترنت. اتصل بالإنترنت ثم حاول مرة أخرى.",
    stopped: "توقفتُ. اسألني من جديد عندما تكون مستعدًا.",
    tryAgain: "حاول مرة أخرى",
    unsupported: "الإدخال الصوتي لا يعمل في هذا المتصفح. يمكنك الكتابة إلى المساعد بدلًا من ذلك، أو فتح الصفحة في Chrome أو Edge.",
    openChat: "اكتب بدلًا من ذلك",
    micDenied: "الميكروفون محظور. اسمح به من إعدادات الموقع في المتصفح، ثم اضغط على الميكروفون مرة أخرى.",
    micMissing: "لم يتم العثور على ميكروفون. وصّل ميكروفونًا، أو اكتب إلى المساعد بدلًا من ذلك.",
    clearTitle: "مسح هذه المحادثة",
    clearConfirmTitle: "مسح هذه المحادثة؟",
    clearConfirmBody: "ستُحذف الرسائل الظاهرة على هذه الشاشة. المحادثات التي حفظتها تبقى في المحادثات الصوتية المحفوظة.",
    cancel: "إلغاء"
  }
};

// The greeting is stored with the conversation; any known greeting is
// shown in the current language instead of the one it was saved in
const KNOWN_WELCOMES = new Set([TRANSLATIONS.en.welcomeMessage, TRANSLATIONS.ar.welcomeMessage]);
// Older versions saved the "can't connect" notice as an ordinary reply
const LEGACY_ERRORS = new Set([
  "I can't connect right now. Try again in a moment.",
  "تعذّر الاتصال الآن. حاول مرة أخرى بعد قليل."
]);

const readVoices = () => {
  try {
    return window.speechSynthesis?.getVoices?.() || [];
  } catch (error) {
    return [];
  }
};

export default function VoiceInterface({
  language,
  voices: extVoices,
  selectedVoice,
  setSelectedVoice,
  speed,
  setSpeed,
  pitch,
  setPitch,
  setLanguage,
  speak: extSpeak,
  highContrast,
  fontSize,
  reducedMotion,
  onSwitchMode,
  onSignOut,
  onBack
}) {

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const isArabic = language === 'ar';
  const timeFormat = new Intl.DateTimeFormat(isArabic ? 'ar-u-nu-latn' : 'en', { hour: 'numeric', minute: '2-digit' });

  // Initialize messages with memory or welcome message (simplified like chat interface)
  const [messages, setMessages] = useState(() => {
    const savedMessages = loadVoiceConversationMemory();
    if (savedMessages && savedMessages.length > 0) {
      return savedMessages;
    }
    return [{ sender: "assistant", text: t.welcomeMessage, id: newMessageId(), welcome: true }];
  });

  // Voice System State
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [lastTranscript, setLastTranscript] = useState("");
  const [confidence, setConfidence] = useState(0);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [micIssue, setMicIssue] = useState(null); // 'denied' | 'missing' | null

  // UI State
  const [showExploreModal, setShowExploreModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [notification, setNotification] = useState(null);
  const [showMemoryStatus, setShowMemoryStatus] = useState(false);
  const [userEmail, setUserEmail] = useState(null);

  // Voice Settings. The voice list comes from the browser itself and
  // updates when it finishes loading: the app passes English voices only,
  // which left Arabic replies being read by an English voice.
  const [voices, setVoices] = useState(() => {
    const live = readVoices();
    return live.length ? live : (extVoices || []);
  });
  const [voicesChecked, setVoicesChecked] = useState(false);
  const [selectedVoiceLocal, setSelectedVoiceLocal] = useState(selectedVoice || "");
  const [speedLocal] = useState(speed || 1.0);
  const [pitchLocal] = useState(pitch || 1.0);
  const [volumeLocal] = useState(0.9);
  const [autoSpeak] = useState(true);
  const [commandMode] = useState(true);

  // Refs
  const recognitionRef = useRef(null);
  const messagesRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animationFrameRef = useRef(null);
  const micStreamRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const bottomRef = useRef(null);
  const silenceTimeoutRef = useRef(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const stopRequestedRef = useRef(false);
  const confidenceRef = useRef(0);
  const handleVoiceInputCallbackRef = useRef(null);
  const notificationTimerRef = useRef(null);
  const latestMessagesRef = useRef(messages);
  latestMessagesRef.current = messages;
  const requestIdRef = useRef(0);
  const utterancesRef = useRef([]);
  const speakTokenRef = useRef(0);
  const speechEngineRef = useRef(null); // 'browser' | 'elevenlabs' | null
  const clearButtonRef = useRef(null);
  const clearCancelRef = useRef(null);

  // Save messages to memory whenever they change (like chat interface)
  useEffect(() => {
    if (messages.length > 1) {
      // Clear previous timeout
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      // Set new timeout to save after 1 second of no changes
      saveTimeoutRef.current = setTimeout(() => {
        saveVoiceConversationMemory(messages);
      }, 1000);
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [messages]);

  // Auto-scroll function for voice chat
  const scrollToBottom = useCallback((immediate = false) => {
    if (bottomRef.current) {
      if (immediate) {
        bottomRef.current.scrollIntoView({
          behavior: "auto",
          block: "end"
        });
      } else {
        bottomRef.current.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "end"
        });
      }
    }
  }, [reducedMotion]);

  // Auto-scroll when messages change
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage) {
      if (lastMessage.sender === "user" || lastMessage.loading) {
        scrollToBottom(true);
      } else {
        const timeout = setTimeout(() => scrollToBottom(false), 100);
        return () => clearTimeout(timeout);
      }
    }
  }, [messages, scrollToBottom]);

  // Show memory status notification
  useEffect(() => {
    const savedMessages = loadVoiceConversationMemory();
    if (savedMessages && savedMessages.length > 1) {
      setShowMemoryStatus(true);
      const timer = setTimeout(() => setShowMemoryStatus(false), 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  // Keep the voice list current: browsers load voices after the page
  useEffect(() => {
    const synth = window.speechSynthesis;
    const update = () => {
      const live = readVoices();
      if (live.length) setVoices(live);
    };
    update();
    // Voices that never arrive are treated as "none" after a short wait
    const settle = setTimeout(() => { update(); setVoicesChecked(true); }, 1500);
    if (synth && typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', update);
    }
    return () => {
      clearTimeout(settle);
      if (synth && typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', update);
      }
    };
  }, []);

  // Arabic voice status notification, once the voice list is known
  const [showArabicVoiceInfo, setShowArabicVoiceInfo] = useState(false);
  const hasRealArabicVoice = getNaturalVoices('ar', voices).length > 0;
  useEffect(() => {
    if (isArabic && voicesChecked && !hasRealArabicVoice && !isElevenLabsConfigured()) {
      setShowArabicVoiceInfo(true);
      const timer = setTimeout(() => setShowArabicVoiceInfo(false), 8000);
      return () => clearTimeout(timer);
    }
    setShowArabicVoiceInfo(false);
    return undefined;
  }, [isArabic, voicesChecked, hasRealArabicVoice]);

  // Initialize user email from session
  useEffect(() => {
    try {
      const session = JSON.parse(localStorage.getItem("stellar_session") || "{}");
      if (session.email) {
        setUserEmail(session.email);

        // Initialize user stats if they don't exist
        const users = JSON.parse(localStorage.getItem("stellar_users") || "{}");
        const user = users[session.email.toLowerCase()];
        if (user) {
          initializeUserStats(session.email, user.name);
        }
      }
    } catch (error) {
      console.error("Error loading user session:", error);
    }
  }, []);

  useEffect(() => () => clearTimeout(notificationTimerRef.current), []);

  // Utility Functions
  const showNotification = useCallback((message, type = "info") => {
    // A new notice replaces the old one and gets its own full three seconds
    clearTimeout(notificationTimerRef.current);
    setNotification({ message, type });
    notificationTimerRef.current = setTimeout(() => setNotification(null), 3000);
  }, []);

  // Voice Recognition Setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      // Shown on the screen itself (with a way to type instead), not as a toast
      setSpeechSupported(false);
      recognitionRef.current = null;
      return;
    }
    setSpeechSupported(true);

    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Enable continuous listening
    recognition.interimResults = true;
    recognition.lang = language === 'ar' ? 'ar-SA' : 'en-US';
    recognition.maxAlternatives = 3;


    recognition.onstart = () => {
      setIsListening(true);
      setLastTranscript("");
      setConfidence(0);
      setMicIssue(null);
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      stopRequestedRef.current = false;
    };

    recognition.onresult = (event) => {
      let interimTranscript = "";

      // Process all results
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        const confidence = result[0].confidence;

        if (result.isFinal) {
          // Added to what was already heard: two phrases finalised within
          // the silence window used to overwrite each other
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${transcript}`.trim();
          confidenceRef.current = confidence;

          // Start 0.8-second silence timer
          if (silenceTimeoutRef.current) {
            clearTimeout(silenceTimeoutRef.current);
          }

          silenceTimeoutRef.current = setTimeout(() => {
            if (finalTranscriptRef.current.trim()) {
              const heard = finalTranscriptRef.current.trim();
              finalTranscriptRef.current = "";
              interimTranscriptRef.current = "";
              handleVoiceInputCallbackRef.current?.(heard, confidence);
            }
            // Stop listening after processing
            if (recognitionRef.current) {
              recognitionRef.current.stop();
            }
          }, 800); // 0.8-second buffer
        } else {
          interimTranscript += transcript;
          setConfidence(confidence);
        }
      }
      interimTranscriptRef.current = interimTranscript;
      setLastTranscript(`${finalTranscriptRef.current} ${interimTranscript}`.trim());
    };

    recognition.onend = () => {
      setIsListening(false);
      setVoiceLevel(0);
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      // Speech finalised just before the end (for example when the learner
      // taps Stop mid-sentence, which makes the browser deliver its last
      // result and then end) used to be dropped with the silence timer.
      // It is sent now instead. After a tap on Stop, words still marked
      // as interim are sent too.
      const heard = finalTranscriptRef.current.trim() ||
        (stopRequestedRef.current ? interimTranscriptRef.current.trim() : "");
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      stopRequestedRef.current = false;
      setLastTranscript("");
      if (heard) {
        handleVoiceInputCallbackRef.current?.(heard, confidenceRef.current);
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setVoiceLevel(0);
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      // An expected condition (no speech, blocked mic), shown to the learner below
      console.warn("Speech recognition error:", event.error);

      // Surface a clear, actionable message instead of failing silently
      const messages = language === 'ar' ? {
        'not-allowed': "تم رفض إذن الميكروفون. فعّله من إعدادات المتصفح.",
        'service-not-allowed': "خدمة التعرّف على الصوت غير مسموح بها.",
        'audio-capture': "لم يتم العثور على ميكروفون.",
        'no-speech': "لم أسمع أي صوت. حاول مرة أخرى.",
        'network': "تعذّر الاتصال بخدمة التعرّف على الصوت.",
      } : {
        'not-allowed': "Microphone permission denied. Enable it in your browser settings.",
        'service-not-allowed': "Speech recognition service isn't allowed.",
        'audio-capture': "No microphone was found.",
        'no-speech': "I didn't hear anything. Please try again.",
        'network': "Couldn't reach the speech recognition service.",
      };
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') setMicIssue('denied');
      if (event.error === 'audio-capture') setMicIssue('missing');
      if (messages[event.error]) {
        showNotification(messages[event.error], event.error === 'no-speech' ? "info" : "error");
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      if (recognition) {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onend = null;
        recognition.onerror = null;
        // Leaving the screen must not leave the microphone on
        try { recognition.abort(); } catch (error) { /* not started */ }
      }
    };
  }, [language, showNotification]);

  // Audio Level Monitoring
  useEffect(() => {
    if (!isListening) return;
    // Set when this effect is cleaned up. getUserMedia can resolve after
    // listening has already ended; without this flag that late stream was
    // never stopped (the browser's mic indicator stayed on) and its level
    // loop ran forever.
    let cancelled = false;

    const setupAudioContext = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        micStreamRef.current = stream;
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
        analyserRef.current = audioContextRef.current.createAnalyser();

        const source = audioContextRef.current.createMediaStreamSource(stream);
        source.connect(analyserRef.current);

        analyserRef.current.fftSize = 256;
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const updateLevel = () => {
          if (cancelled) return;

          analyserRef.current.getByteFrequencyData(dataArray);
          const average = dataArray.reduce((sum, value) => sum + value, 0) / bufferLength;
          setVoiceLevel(Math.min(average / 128, 1));

          animationFrameRef.current = requestAnimationFrame(updateLevel);
        };

        updateLevel();
      } catch (error) {
        console.warn("Failed to setup audio monitoring:", error);
      }
    };

    setupAudioContext();

    return () => {
      cancelled = true;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      // Release the microphone so the browser's mic indicator turns off
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((track) => track.stop());
        micStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(err => {
          console.warn("AudioContext cleanup error:", err);
        });
      }
    };
  }, [isListening]);

  // The voice the tutor speaks with: the learner's pick when it suits the
  // language, otherwise the best one found for it
  const voiceOptions = isArabic ? getArabicVoices(voices) : getNaturalVoices(language, voices);
  const pickVoice = useCallback(() => {
    const options = isArabic ? getArabicVoices(voices) : getNaturalVoices(language, voices);
    const chosen = (selectedVoiceLocal && options.find((v) => v.name === selectedVoiceLocal)) || options[0] || null;
    if (chosen) return chosen;
    const fallback = voices.find((v) => (v.lang || '').toLowerCase().startsWith(isArabic ? 'ar' : 'en'));
    return fallback || null;
  }, [isArabic, language, voices, selectedVoiceLocal]);

  // Enhanced Voice Synthesis for Arabic/English
  const speak = useCallback((text) => {
    if (!text || !autoSpeak) return;
    const cleanText = speechText(text);
    if (!cleanText) return;

    // Speaking and listening at once would make the tutor hear itself
    if (recognitionRef.current && isListening) {
      try { recognitionRef.current.stop(); } catch (error) { /* already stopped */ }
      setIsListening(false);
    }

    const token = speakTokenRef.current + 1;
    speakTokenRef.current = token;

    // Use ElevenLabs for Arabic when API key is configured
    if (isArabic && isElevenLabsConfigured()) {
      window.speechSynthesis?.cancel();
      speechEngineRef.current = 'elevenlabs';
      setIsSpeaking(true);
      speakWithElevenLabs(cleanText, {
        rate: speedLocal,
        onStart: () => { if (speakTokenRef.current === token) setIsSpeaking(true); },
        onEnd: () => { if (speakTokenRef.current === token) setIsSpeaking(false); },
      }).catch((err) => {
        console.warn('ElevenLabs TTS error, falling back to browser TTS:', err);
        if (speakTokenRef.current !== token) return;
        setIsSpeaking(false);
        speakWithBrowser(cleanText, token);
      });
      return;
    }

    speakWithBrowser(cleanText, token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSpeak, isArabic, isListening, speedLocal, pickVoice, pitchLocal, volumeLocal, voices]);

  // Browser speech: the text is queued a sentence or two at a time. The
  // utterances are kept in a ref, because Chrome can drop an utterance that
  // nothing references and then never report that it ended.
  const speakWithBrowser = (cleanText, token) => {
    const synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') {
      console.warn('SpeechSynthesis not supported in this browser');
      return;
    }

    synth.cancel();
    speechEngineRef.current = 'browser';
    const uiLang = isArabic ? 'ar' : 'en';
    // The learner's chosen voice for the interface language; the best
    // available voice for the other language
    const voiceFor = (lang) => {
      if (lang === uiLang) return pickVoice();
      const options = lang === 'ar' ? getArabicVoices(voices) : getNaturalVoices('en', voices);
      return options[0] || null;
    };
    const chunks = splitForSpeech(cleanText);
    if (chunks.length === 0) return;

    const utterances = chunks.map((chunk, index) => {
      const lang = chunkLanguage(chunk, uiLang);
      const voice = voiceFor(lang);
      // Natural speech settings, a little slower for the premium voices
      const premium = Boolean(voice && !voice.synthetic && /Natural/.test(voice.name));
      const utterance = new window.SpeechSynthesisUtterance(chunk);
      if (voice && !voice.synthetic) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        // A synthetic entry (or none): ask for the language and let the browser choose
        utterance.lang = voice?.lang || (lang === 'ar' ? 'ar-SA' : 'en-US');
      }
      utterance.rate = premium ? Math.max(0.85, Math.min(speedLocal, 1.0)) : Math.max(0.8, Math.min(speedLocal, 1.1));
      utterance.pitch = premium ? Math.max(0.9, Math.min(pitchLocal, 1.1)) : Math.max(0.8, Math.min(pitchLocal, 1.2));
      utterance.volume = volumeLocal;
      utterance.onstart = () => {
        if (speakTokenRef.current === token) setIsSpeaking(true);
      };
      utterance.onend = () => {
        if (speakTokenRef.current === token && index === chunks.length - 1) setIsSpeaking(false);
      };
      utterance.onerror = (event) => {
        if (speakTokenRef.current !== token) return;
        // "interrupted"/"canceled" come from our own cancel() and are expected
        if (event?.error !== 'interrupted' && event?.error !== 'canceled') {
          console.warn(`Speech synthesis error: ${event?.error}`);
        }
        setIsSpeaking(false);
      };
      return utterance;
    });

    utterancesRef.current = utterances;
    setIsSpeaking(true);
    utterances.forEach((utterance) => synth.speak(utterance));
  };

  // Safety net: if the browser never reports the end of speech, the
  // "Speaking" state still ends once nothing is speaking or queued
  useEffect(() => {
    if (!isSpeaking || speechEngineRef.current !== 'browser') return undefined;
    let idleChecks = 0;
    const timer = setInterval(() => {
      const synth = window.speechSynthesis;
      if (!synth || (!synth.speaking && !synth.pending)) {
        idleChecks += 1;
        if (idleChecks >= 2) setIsSpeaking(false);
      } else {
        idleChecks = 0;
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isSpeaking]);

  const stopSpeaking = useCallback(() => {
    speakTokenRef.current += 1;
    stopElevenLabsSpeech();
    window.speechSynthesis?.cancel();
    utterancesRef.current = [];
    setIsSpeaking(false);
  }, []);

  // Stop speaking when leaving the screen
  useEffect(() => () => {
    stopElevenLabsSpeech();
    window.speechSynthesis?.cancel();
  }, []);

  const clearCurrentSession = useCallback(() => {
    // Clear enhanced memory system
    clearVoiceConversationMemory();
    requestIdRef.current += 1;
    setIsProcessing(false);
    setIsSlow(false);

    // Reset to just welcome message (like chat interface)
    const fresh = [{ sender: "assistant", text: t.welcomeMessage, id: newMessageId(), welcome: true }];
    latestMessagesRef.current = fresh;
    setMessages(fresh);
    setShowClearConfirm(false);
  }, [t.welcomeMessage]);

  const repeatLastMessage = useCallback(() => {
    const lastAssistantMessage = [...latestMessagesRef.current]
      .reverse()
      .find(m => m.sender !== "user" && !m.isCommand && !m.error && m.text);

    if (lastAssistantMessage) {
      speak(lastAssistantMessage.text);
    }
  }, [speak]);

  // Voice Command Processing
  const processVoiceCommand = useCallback((text) => {
    const lowerText = text.toLowerCase().trim();
    const voiceCommands = getVoiceCommands(language);

    for (const [command, config] of Object.entries(voiceCommands)) {
      if (lowerText.includes(command.toLowerCase())) {
        if (config.response) {
          showNotification(config.response, "success");
        }

        switch (config.action) {
          case 'clearChat':
            clearCurrentSession();
            break;
          case 'saveChat':
            setShowSaveModal(true);
            break;
          case 'switchMode':
            onSwitchMode?.('chat');
            break;
          case 'stopSpeaking':
            stopSpeaking();
            break;
          case 'repeatLast':
            repeatLastMessage();
            break;
          default:
            break;
        }
        return true;
      }
    }
    return false;
  }, [onSwitchMode, stopSpeaking, language, showNotification, clearCurrentSession, repeatLastMessage]);

  /**
   * Send what was heard to the tutor. `retry` asks again for the last
   * question after an error, without adding it a second time.
   */
  const askTutor = useCallback(async (transcript, { retry = false, confidence: heardConfidence } = {}) => {
    const text = (transcript || '').trim();
    if (!text) return;

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsProcessing(true);
    setIsSlow(false);

    const current = latestMessagesRef.current.filter((m) => !m.error);
    const next = retry
      ? current
      : [...current, { sender: "user", text, id: newMessageId(), confidence: heardConfidence }];
    latestMessagesRef.current = next;
    setMessages(next);
    saveVoiceConversationMemory(next);

    // Track message and award points
    if (!retry && userEmail) {
      recordMessage(userEmail);
      awardPoints(userEmail, 'VOICE_MESSAGE');
      // The "send messages" daily task counts spoken questions too
      updateTaskProgress(userEmail, 'chat_messages', 1);
    }

    const slowTimer = setTimeout(() => {
      if (requestIdRef.current === requestId) setIsSlow(true);
    }, SLOW_REPLY_MS);

    const append = (message) => {
      const updated = [...latestMessagesRef.current, message];
      latestMessagesRef.current = updated;
      setMessages(updated);
      saveVoiceConversationMemory(updated);
    };

    try {
      const responseText = await getVoiceAIResponse(text, buildConversationContext(next));
      if (requestIdRef.current !== requestId) return; // stopped or cleared meanwhile

      append({ sender: "assistant", text: responseText, id: newMessageId() });
      if (autoSpeak) {
        speak(responseText);
      }
    } catch (error) {
      if (requestIdRef.current !== requestId) return;
      console.warn("AI processing error:", error?.message || error);
      const code = typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'unreachable';
      append({ sender: "assistant", error: code, text: '', id: newMessageId() });
      // A voice learner may not be reading the screen, so the notice is spoken too
      speak(code === 'offline' ? t.errorOffline : t.errorUnreachable);
    } finally {
      clearTimeout(slowTimer);
      if (requestIdRef.current === requestId) {
        setIsProcessing(false);
        setIsSlow(false);
      }
    }
  }, [autoSpeak, speak, userEmail, t.errorOffline, t.errorUnreachable]);

  // Handle Voice Input - defined after speak and processVoiceCommand to satisfy dependencies
  const handleVoiceInputCallback = useCallback(async (transcript, heardConfidence) => {
    if (!transcript.trim()) return;

    // Check for voice commands first
    if (commandMode && processVoiceCommand(transcript)) {
      return;
    }

    await askTutor(transcript, { confidence: heardConfidence });
  }, [commandMode, processVoiceCommand, askTutor]);

  // Keep ref in sync so the recognition useEffect always calls the latest version
  handleVoiceInputCallbackRef.current = handleVoiceInputCallback;

  const handleRetry = () => {
    const lastUser = [...latestMessagesRef.current].reverse().find((m) => m.sender === 'user');
    if (lastUser) askTutor(lastUser.text, { retry: true });
  };

  // Stop waiting for a slow reply
  const handleStopWaiting = () => {
    requestIdRef.current += 1;
    setIsProcessing(false);
    setIsSlow(false);
    const updated = [...latestMessagesRef.current, { sender: "assistant", error: 'stopped', text: '', id: newMessageId() }];
    latestMessagesRef.current = updated;
    setMessages(updated);
  };

  const startListening = async () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      showNotification(
        language === 'ar' ? "التعرّف على الصوت غير متاح في هذا المتصفح" : "Speech recognition isn't available in this browser",
        "error"
      );
      return;
    }

    if (isSpeaking) {
      stopSpeaking();
    }

    // Microphone needs a secure context (https) — except on localhost during dev
    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    if (!window.isSecureContext && !isLocal) {
      showNotification(
        language === 'ar'
          ? "يحتاج الميكروفون إلى اتصال آمن (https)."
          : "Microphone needs a secure (https) connection.",
        "error"
      );
      return;
    }

    // Proactively request mic permission so a denial is explicit rather than silent.
    // SpeechRecognition opens its own stream, so we release this one immediately.
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch (err) {
      console.warn("Microphone permission error:", err);
      // "No microphone" and "permission denied" need different next steps
      const missing = err && (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError' || err.name === 'OverconstrainedError');
      setMicIssue(missing ? 'missing' : 'denied');
      showNotification(
        missing
          ? t.micMissing
          : (language === 'ar'
            ? "لا يمكن الوصول إلى الميكروفون. يرجى السماح بالإذن من المتصفح."
            : "Can't access the microphone. Please allow mic permission in your browser."),
        "error"
      );
      return;
    }

    // Guard against the common "recognition has already started" InvalidStateError,
    // which otherwise throws and leaves the mic doing nothing.
    try {
      recognition.start();
    } catch (err) {
      if (err && err.name === 'InvalidStateError') {
        try { recognition.stop(); } catch (_) { /* ignore */ }
        setTimeout(() => {
          try { recognition.start(); } catch (e) { console.error("Retry start failed:", e); }
        }, 250);
      } else {
        console.error("recognition.start() failed:", err);
        showNotification(
          language === 'ar' ? "تعذّر بدء الاستماع. حاول مرة أخرى." : "Couldn't start listening. Please try again.",
          "error"
        );
      }
    }
  };

  const stopListening = () => {
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
    }

    // Process any accumulated speech before stopping
    if (finalTranscriptRef.current.trim()) {
      const heard = finalTranscriptRef.current.trim();
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      handleVoiceInputCallback(heard, confidence);
    } else {
      // Nothing final yet: what the browser delivers as it ends is sent (see onend)
      stopRequestedRef.current = true;
    }

    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }
  };

  // Load a saved conversation. "continue" adds it after the current one.
  const handleLoadSaved = (loaded, mode = 'replace') => {
    const saved = (Array.isArray(loaded) ? loaded : loaded?.messages || [])
      .filter((m) => m && typeof m.text === 'string' && !m.error);
    setShowExploreModal(false);
    if (saved.length === 0) return;
    requestIdRef.current += 1;
    setIsProcessing(false);
    stopSpeaking();
    const current = latestMessagesRef.current.filter((m) => !m.error);
    const incoming = (mode === 'continue' ? saved.slice(1) : saved)
      .map((m) => ({ ...m, sender: m.sender === 'user' ? 'user' : 'assistant' }));
    // Unique ids, so a conversation continued twice never repeats a React key
    const taken = new Set(mode === 'continue' ? current.map((m) => m.id) : []);
    const withIds = incoming.map((m) => {
      const id = typeof m.id === 'number' && !taken.has(m.id) ? m.id : newMessageId();
      taken.add(id);
      return { ...m, id };
    });
    const next = mode === 'continue' ? [...current, ...withIds] : withIds;
    latestMessagesRef.current = next;
    setMessages(next);
    saveVoiceConversationMemory(next);
  };

  // Escape closes the clear confirmation; focus returns to the Clear button
  useEffect(() => {
    if (!showClearConfirm) return undefined;
    clearCancelRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setShowClearConfirm(false);
        clearButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showClearConfirm]);

  const hasConversation = messages.some((m) => m.sender === 'user');

  // Navigation: where to go (start side) and what to do with the conversation (end side)
  const leftButtons = [
    ...(onBack ? [{
      id: 'home',
      Icon: Home,
      label: t.home,
      onClick: onBack
    }] : []),
    {
      id: 'chat-mode',
      Icon: MessageSquare,
      label: t.chatMode,
      onClick: () => onSwitchMode?.('chat')
    }
  ];

  const rightButtons = [
    {
      id: 'save',
      Icon: Bookmark,
      label: t.save,
      onClick: () => setShowSaveModal(true),
      disabled: !hasConversation
    },
    {
      id: 'explore',
      Icon: Compass,
      label: t.explore,
      onClick: () => setShowExploreModal(true),
      className: 'explore-button'
    }
  ];

  // One state at a time for the microphone, shown as a steady ring + a word
  const micState = isProcessing ? 'processing' : isListening ? 'listening' : isSpeaking ? 'speaking' : 'idle';
  const idleText = !speechSupported
    ? t.unsupported
    : micIssue === 'denied' ? t.micDenied
    : micIssue === 'missing' ? t.micMissing
    : t.ready;
  const statusText = {
    processing: t.processing,
    listening: t.listening,
    speaking: t.speaking,
    idle: idleText
  }[micState];

  const fade = reducedMotion
    ? { initial: false, animate: { opacity: 1 } }
    : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } };

  const toastMotion = {
    initial: { opacity: 0, y: -6 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0 },
    transition: { duration: reducedMotion ? 0 : 0.2 }
  };

  const errorText = (code) => (
    code === 'offline' ? t.errorOffline : code === 'stopped' ? t.stopped : t.errorUnreachable
  );
  const lastIndex = messages.length - 1;

  const renderNavButton = (button) => (
    <button
      key={button.id}
      type="button"
      className={`header-button mz-conv-btn ${button.className || ''}`}
      onClick={button.onClick}
      disabled={button.disabled}
      aria-label={button.label}
    >
      <button.Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="button-text">{button.label}</span>
    </button>
  );

  return (
    <motion.div
      className="voice-area"
      dir={isArabic ? 'rtl' : 'ltr'}
      lang={isArabic ? 'ar' : 'en'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.2 }}
    >
      <h1 className="mz-visually-hidden">{t.voiceAssistant}</h1>

      {/* Notices */}
      <div className="mz-toast-stack">
        <AnimatePresence>
          {notification && (
            <motion.div
              key="notification"
              className={`mz-conv-toast voice-notification is-${notification.type}`}
              role={notification.type === 'error' ? 'alert' : 'status'}
              {...toastMotion}
            >
              {notification.type === 'error'
                ? <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
                : notification.type === 'success'
                  ? <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                  : <Info size={18} strokeWidth={1.75} aria-hidden="true" />}
              <span>{notification.message}</span>
            </motion.div>
          )}
          {showMemoryStatus && (
            <motion.div key="memory" className="mz-conv-toast is-success" role="status" {...toastMotion}>
              <History size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.memoryRestored}</span>
            </motion.div>
          )}
          {showArabicVoiceInfo && (
            <motion.div key="arabic-voice" className="mz-conv-toast" role="status" {...toastMotion}>
              <Info size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.syntheticVoice}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <header className="voice-topbar">
        <div className="mz-conv-group floating-nav-buttons-left">
          {leftButtons.map(renderNavButton)}
        </div>
        <div className="mz-conv-group floating-nav-buttons-right">
          {rightButtons.map(renderNavButton)}
        </div>
      </header>

      {/* The moment: one big, calm microphone */}
      <section className="voice-stage voice-main-controls" aria-label={t.voiceAssistant}>
        <motion.button
          type="button"
          className={`voice-main-button is-${micState} ${speechSupported ? '' : 'is-unsupported'}`}
          onClick={isListening ? stopListening : startListening}
          disabled={isProcessing || !speechSupported}
          aria-pressed={isListening}
          aria-label={isListening ? t.micStop : t.micStart}
          aria-describedby="mz-voice-status"
          title={isListening ? t.micStop : t.micStart}
          whileTap={!isProcessing && speechSupported && !reducedMotion ? { scale: 0.97 } : undefined}
        >
          {isProcessing ? (
            <LoaderCircle size={40} strokeWidth={1.75} className="mz-spin" aria-hidden="true" />
          ) : isListening ? (
            <Square size={32} strokeWidth={1.75} fill="currentColor" aria-hidden="true" />
          ) : !speechSupported || micIssue ? (
            <MicOff size={40} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Mic size={40} strokeWidth={1.75} aria-hidden="true" />
          )}
        </motion.button>

        {/* Live input level while listening (real data, not decoration) */}
        <div className={`voice-level ${isListening ? 'is-on' : ''}`} aria-hidden="true">
          <span style={{ transform: `scaleX(${isListening ? Math.max(0.04, voiceLevel) : 0})` }} />
        </div>

        <p id="mz-voice-status" className={`voice-status ${micState === 'idle' && idleText !== t.ready ? 'is-note' : ''}`} role="status" aria-live="polite">{statusText}</p>

        {/* What the microphone has heard so far, so the learner knows it is working */}
        {isListening && lastTranscript && (
          <p className="voice-heard" dir="auto">
            <span className="mz-visually-hidden">{t.heard}: </span>
            {lastTranscript}
          </p>
        )}

        <div className="voice-controls-row">
          {!speechSupported && onSwitchMode && (
            <button type="button" className="mz-voice-btn is-primary" onClick={() => onSwitchMode('chat')}>
              <MessageSquare size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.openChat}</span>
            </button>
          )}
          {isProcessing && isSlow && (
            <button type="button" className="mz-voice-btn secondary-btn" onClick={handleStopWaiting}>
              <Square size={14} strokeWidth={1.75} fill="currentColor" aria-hidden="true" />
              <span>{t.stopWaiting}</span>
            </button>
          )}
          {isSpeaking && (
            <button type="button" className="mz-voice-btn secondary-btn" onClick={stopSpeaking}>
              <VolumeX size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.stop}</span>
            </button>
          )}
          <button
            ref={clearButtonRef}
            type="button"
            className="mz-voice-btn is-quiet"
            onClick={() => setShowClearConfirm(true)}
            disabled={messages.length <= 1}
            aria-label={t.clearTitle}
          >
            <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.clear}</span>
          </button>
        </div>
        {isProcessing && isSlow && <p className="voice-slow">{t.slow}</p>}

        <label className="voice-picker">
          <span className="voice-picker-label">{t.voice}</span>
          <select
            value={voiceOptions.some((v) => v.name === selectedVoiceLocal) ? selectedVoiceLocal : ''}
            onChange={(e) => setSelectedVoiceLocal(e.target.value)}
          >
            <option value="">{t.autoVoice}</option>
            {voiceOptions.map(voice => {
              const name = voice.synthetic ? (voice.label?.[isArabic ? 'ar' : 'en'] || voice.name) : voice.name;
              return (
                <option key={voice.name} value={voice.name}>
                  {name.length > 40 ? name.substring(0, 40) + '…' : name}
                </option>
              );
            })}
          </select>
        </label>
      </section>

      {/* Conversation */}
      <section className="voice-conversation" ref={messagesRef} role="log" aria-live="polite" aria-relevant="additions">
        {messages.map((message, index) => {
          const isUser = message.sender === 'user';
          const isWelcome = index === 0 && !isUser && (message.welcome || KNOWN_WELCOMES.has(message.text));
          const shownText = isWelcome ? t.welcomeMessage : message.text;

          if (message.error) {
            return (
              <motion.div key={message.id} className="message-container assistant" {...fade}>
                <div className="chat-bubble mz-error-bubble" role={message.error === 'stopped' ? undefined : 'alert'}>
                  <p className="mz-error-text">
                    <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>{errorText(message.error)}</span>
                  </p>
                  {index === lastIndex && !isProcessing && (
                    <button type="button" className="mz-retry-btn" onClick={handleRetry}>
                      <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{t.tryAgain}</span>
                    </button>
                  )}
                </div>
              </motion.div>
            );
          }

          return (
            <motion.div key={message.id} className={`message-container ${isUser ? 'user' : 'assistant'}`} {...fade}>
              <div className="chat-bubble">
                {isWelcome
                  ? <div dir="auto">{shownText}</div>
                  : <div dangerouslySetInnerHTML={{ __html: chatHtml(shownText) }} />}
                {(!isWelcome || !isUser) && (
                  <div className="mz-msg-meta">
                    {!isWelcome && (
                      <>
                        <span>{isUser ? t.you : t.tutor}</span>
                        <span aria-hidden="true">·</span>
                        <time>{timeFormat.format(new Date(message.id))}</time>
                      </>
                    )}
                    {!isUser && !message.isCommand && (
                      <button
                        type="button"
                        className="replay-btn mz-replay"
                        onClick={() => speak(shownText)}
                      >
                        <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.replay}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
        <div ref={bottomRef} />
      </section>

      {/* Clear confirmation */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div
            className="mz-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.15 }}
            onClick={() => setShowClearConfirm(false)}
          >
            <motion.div
              className="mz-modal mz-confirm"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="mz-voice-clear-title"
              aria-describedby="mz-voice-clear-body"
              dir={isArabic ? 'rtl' : 'ltr'}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={trapTab}
            >
              <h2 id="mz-voice-clear-title" className="mz-modal-title">{t.clearConfirmTitle}</h2>
              <p id="mz-voice-clear-body" className="mz-confirm-body">{t.clearConfirmBody}</p>
              <div className="mz-actions">
                <button
                  ref={clearCancelRef}
                  type="button"
                  className="mz-btn mz-btn-secondary"
                  onClick={() => { setShowClearConfirm(false); clearButtonRef.current?.focus(); }}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  className="mz-btn mz-btn-danger"
                  onClick={() => { stopSpeaking(); clearCurrentSession(); }}
                >
                  <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t.clear}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <SaveVoiceChatModal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSave={(result) => {
          if (result.success) {
            showNotification(t.conversationSaved, 'success');
          }
        }}
        messages={messages.filter((m) => !m.error)}
        t={t}
        language={language}
        reducedMotion={reducedMotion}
      />

      <ExploreModal
        isOpen={showExploreModal}
        onClose={() => setShowExploreModal(false)}
        currentUserEmail={userEmail}
        t={t}
        language={language}
        onSignOut={onSignOut}
        onLoadVoiceChat={handleLoadSaved}
        onLoadChat={handleLoadSaved}
      />
    </motion.div>
  );
}
