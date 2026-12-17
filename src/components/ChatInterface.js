import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import './ChatInterface.css';
import SaveChatModal from './SaveChatModal';
import ExploreModal from './ExploreModal';
import {
  isChildLinkedToParent,
  startChildSession,
  endChildSession,
  updateChildSession,
  isWithinAllowedHours
} from '../utils/parentTrackingUtils';
import {
  initializeUserStats,
  recordMessage,
  recordChatSession
} from '../utils/leaderboardUtils';
import { awardPoints } from '../utils/pointsUtils';
import { updateTaskProgress } from '../utils/learningUtils';
import { askAI } from '../utils/aiClient';
import { chatHtml } from '../utils/chatFormatting';
import {
  Home, Mic, Trash2, Bookmark, Compass, SendHorizontal, LoaderCircle, History,
  Check, CircleAlert, RotateCcw, Square, ArrowDown, Type, BookA, MessageSquareText, Palette
} from 'lucide-react';

/** ---------- Chat history (Algorithm 7, success criterion 6) ----------
 * The history is saved in LocalStorage after every message, so it is still
 * there after the learner signs out, closes the browser or loses power. */
const MEMORY_STORAGE_KEY = "stellar_chat_memory";
// Limits. 100 saved messages keeps the stored text small, because
// LocalStorage only has about 5 MB for the whole app. Only the last 20
// messages are sent to the AI with each question, which keeps the prompt
// short and the reply fast.
const MAX_MEMORY_MESSAGES = 100;
const CONTEXT_WINDOW = 20;
// A message longer than this is cut off by the text box itself
const MAX_INPUT_LENGTH = 2000;
// After this long without a reply, the "Thinking" bubble offers a Stop button
const SLOW_REPLY_MS = 8000;

// Interface copy. These local strings win over the shared `t` bundle for
// the keys defined here, so the chrome and greeting stay calm and short.
const TRANSLATIONS = {
  en: {
    chatAssistant: "Tutor",
    welcomeMessage: "I'm your Arabic tutor. Ask me about a letter, a word or a sentence you are learning, and I'll explain it step by step.",
    placeholder: "Message",
    inputLabel: "Message the tutor",
    send: "Send",
    sending: "Sending",
    saveChat: "Save",
    explore: "Explore",
    clearChat: "Clear",
    voiceMode: "Voice",
    home: "Home",
    you: "You",
    tutor: "Tutor",
    thinking: "Thinking",
    slow: "This is taking longer than usual.",
    stop: "Stop",
    memoryRestored: "Your last conversation is back",
    conversationSaved: "Conversation saved",
    errorUnreachable: "I can't connect right now. Check the internet, then try again.",
    errorOffline: "You're offline. Connect to the internet, then try again.",
    stopped: "Stopped. Ask again when you're ready.",
    tryAgain: "Try again",
    clearTitle: "Clear this conversation",
    clearConfirmTitle: "Clear this conversation?",
    clearConfirmBody: "The messages on this screen will be removed. Conversations you saved stay in Saved chats.",
    cancel: "Cancel",
    saveTitle: "Save this conversation",
    exploreTitle: "Daily tasks and saved chats",
    shortcutHint: "Enter to send, Shift+Enter for a new line",
    startersLabel: "Try asking",
    latest: "Latest message",
    charsLeft: (n) => `${n} characters left`
  },
  ar: {
    chatAssistant: "المساعد",
    welcomeMessage: "أنا مساعدك في تعلّم العربية. اسألني عن حرف أو كلمة أو جملة تتعلمها، وسأشرحها لك خطوة بخطوة.",
    placeholder: "اكتب رسالة",
    inputLabel: "اكتب رسالة إلى المساعد",
    send: "إرسال",
    sending: "جارٍ الإرسال",
    saveChat: "حفظ",
    explore: "استكشاف",
    clearChat: "مسح",
    voiceMode: "صوت",
    home: "الرئيسية",
    you: "أنت",
    tutor: "المساعد",
    thinking: "أفكّر",
    slow: "يستغرق هذا وقتًا أطول من المعتاد.",
    stop: "إيقاف",
    memoryRestored: "عادت محادثتك السابقة",
    conversationSaved: "تم حفظ المحادثة",
    errorUnreachable: "تعذّر الاتصال الآن. تحقّق من الإنترنت ثم حاول مرة أخرى.",
    errorOffline: "أنت غير متصل بالإنترنت. اتصل بالإنترنت ثم حاول مرة أخرى.",
    stopped: "توقفتُ. اسألني من جديد عندما تكون مستعدًا.",
    tryAgain: "حاول مرة أخرى",
    clearTitle: "مسح هذه المحادثة",
    clearConfirmTitle: "مسح هذه المحادثة؟",
    clearConfirmBody: "ستُحذف الرسائل الظاهرة على هذه الشاشة. المحادثات التي حفظتها تبقى في المحادثات المحفوظة.",
    cancel: "إلغاء",
    saveTitle: "حفظ هذه المحادثة",
    exploreTitle: "المهام اليومية والمحادثات المحفوظة",
    shortcutHint: "Enter للإرسال، وShift+Enter لسطر جديد",
    startersLabel: "جرّب أن تسأل",
    latest: "أحدث رسالة",
    charsLeft: (n) => `بقي ${n} حرفًا`
  }
};

// Starter questions for an empty conversation. One per lesson family, in
// that lesson's color and icon, so a child who doesn't know what to type
// has four calm, tappable ways in.
const STARTERS = {
  en: [
    { id: 'letters', Icon: Type, color: '#8b5cf6', text: 'What sound does the letter ب make?' },
    { id: 'words', Icon: BookA, color: '#10b981', text: 'Teach me three easy Arabic words' },
    { id: 'sentences', Icon: MessageSquareText, color: '#0ea5e9', text: 'How do I say "My name is" in Arabic?' },
    { id: 'colors', Icon: Palette, color: '#ec4899', text: 'What is the Arabic word for red?' }
  ],
  ar: [
    { id: 'letters', Icon: Type, color: '#8b5cf6', text: 'ما صوت حرف الباء (ب)؟' },
    { id: 'words', Icon: BookA, color: '#10b981', text: 'علّمني ثلاث كلمات عربية سهلة' },
    { id: 'sentences', Icon: MessageSquareText, color: '#0ea5e9', text: 'ساعدني أقرأ جملة قصيرة' },
    { id: 'colors', Icon: Palette, color: '#ec4899', text: 'ما أسماء الألوان بالعربية؟' }
  ]
};

// The greeting is stored with the conversation, so a conversation started
// in one language and opened in the other would greet in the wrong one.
// Any known greeting is shown in the current language instead.
const KNOWN_WELCOMES = new Set([TRANSLATIONS.en.welcomeMessage, TRANSLATIONS.ar.welcomeMessage]);
// Older versions saved the "can't connect" notice as an ordinary reply.
// It is dropped on loading so it never reaches the AI as part of the context.
const LEGACY_ERRORS = new Set([
  "I can't connect right now. Try again in a moment.",
  "تعذّر الاتصال الآن. حاول مرة أخرى بعد قليل."
]);

let lastMessageId = 0;
/**
 * Message ids double as React keys and as the time shown under a bubble, so
 * they are the current time in milliseconds, nudged forward when two
 * messages land in the same millisecond.
 */
const newMessageId = () => {
  lastMessageId = Math.max(Date.now(), lastMessageId + 1);
  return lastMessageId;
};

/**
 * Messages from a saved chat keep their own ids (their times), except where
 * an id is missing or already used on screen, which would repeat a React key.
 */
const withUniqueIds = (messages, taken = new Set()) => messages.map((m) => {
  const id = typeof m.id === 'number' && !taken.has(m.id) ? m.id : newMessageId();
  taken.add(id);
  return id === m.id ? m : { ...m, id };
});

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

const welcomeMessage = (text) => ({ sender: "gpt", text, id: newMessageId(), welcome: true });

const saveConversationMemory = (messages) => {
  try {
    const memoryData = {
      // Error notices are about this moment only, so they are not kept
      messages: messages.filter((m) => !m.error).slice(-MAX_MEMORY_MESSAGES), // newest 100 only
      timestamp: Date.now(), // used on loading to tell how old the history is
      version: "2.0"
    };
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memoryData));
  } catch (error) {
    // Storage full or blocked. The chat itself still works, so the learner
    // is not interrupted. Only the saved copy is missing.
    console.warn("Failed to save conversation memory:", error);
  }
};

const loadConversationMemory = () => {
  try {
    const stored = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!stored) return null;

    const memoryData = JSON.parse(stored);
    // A history older than 30 days is ignored, so a learner who comes back
    // after a long break starts with a clean chat
    const isRecent = Date.now() - memoryData.timestamp < 30 * 24 * 60 * 60 * 1000;

    if (isRecent && Array.isArray(memoryData.messages) && memoryData.messages.length) {
      const messages = memoryData.messages.filter(
        (m) => m && typeof m.text === 'string' && !m.error && !LEGACY_ERRORS.has(m.text)
      );
      return messages.length ? messages : null;
    }
  } catch (error) {
    // Saved text that is damaged and cannot be read as JSON ends up here.
    // Returning null starts a new chat instead of crashing the screen.
    console.warn("Failed to load conversation memory:", error);
  }
  return null;
};

const clearConversationMemory = () => {
  try {
    localStorage.removeItem(MEMORY_STORAGE_KEY);
  } catch (error) {
    console.warn("Failed to clear conversation memory:", error);
  }
};

// Enhanced context building with full conversation history
const buildConversationContext = (messages) => {
  if (messages.length <= 1) return "";

  // Get ALL conversation messages (excluding welcome message)
  const conversationMessages = messages
    .slice(1) // Skip welcome message
    .filter(msg => !msg.loading && !msg.error && msg.text) // no loading, empty or error bubbles
    .slice(-CONTEXT_WINDOW) // Take most recent messages for context
    .map(msg => {
      const role = msg.sender === "user" ? "Human" : "Assistant";
      return `${role}: ${msg.text}`;
    });

  if (conversationMessages.length === 0) return "";

  return `\n\nConversation History:\n${conversationMessages.join('\n')}\n\nCurrent Request:\n`;
};

/** ---------- AI Integration with Enhanced Memory ----------
 * The provider is chosen by src/utils/aiClient.js rather than here: this
 * screen's job is to assemble the prompt (memory context + formatting rules)
 * and hand it over. If no AI service answers, `askAI` throws an error and
 * the catch block in ask() shows a calm notice with a Try again button. */
const getAIResponse = async (prompt, conversationContext = "", hasImages = false) => {
  // Enhanced memory and context instructions
  const memoryInstruction = conversationContext
    ? "\n\nIMPORTANT MEMORY CONTEXT: You have access to our full conversation history above. When the user refers to something they mentioned before (like 'the book I mentioned', 'what I said earlier', 'that thing from before'), look back through the conversation history to find what they're referring to and respond accordingly. Use this context to provide more relevant and connected responses."
    : "";

  // Add bullet point formatting instruction
  const bulletPointInstruction = "\n\nIMPORTANT FORMATTING: Reply in plain text only. Do NOT use Markdown: no asterisks, no **bold**, no # headings, no --- lines, no backticks. Put each main point on its own line starting with • and keep every point short and clear.";

  const imageInstruction = hasImages
    ? "\n\nThe learner has attached one or more images; describe what is relevant to their question."
    : "";

  const enhancedPrompt = conversationContext
    ? prompt + conversationContext + memoryInstruction + bulletPointInstruction + imageInstruction
    : prompt + bulletPointInstruction + imageInstruction;

  const { text } = await askAI(enhancedPrompt);
  return text;
};

/** ---------- Mobile Detection Hook ---------- */
const useMobileDetection = () => {
  const [state, setState] = useState({
    isMobile: false,
    isLandscape: false,
    keyboardOpen: false,
    viewportHeight: window.innerHeight
  });

  useEffect(() => {
    const updateState = () => {
      const mobile = window.innerWidth <= 768 ||
                   /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      const landscape = window.innerWidth > window.innerHeight;
      const height = window.visualViewport?.height || window.innerHeight;
      const keyboard = window.visualViewport ?
                      (window.screen.height - height > 150) : false;

      setState({
        isMobile: mobile,
        isLandscape: landscape,
        keyboardOpen: keyboard,
        viewportHeight: height
      });
    };

    updateState();

    const events = ['resize', 'orientationchange'];
    events.forEach(event => window.addEventListener(event, updateState));

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateState);
    }

    return () => {
      events.forEach(event => window.removeEventListener(event, updateState));
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateState);
      }
    };
  }, []);

  return state;
};

/** ---------- Enhanced Chat Interface Component ---------- */
const ChatInterface = ({
  onSwitchMode,
  fontSize = 1,
  highContrast = false,
  assistantTitle,
  t = {},
  language = "en",
  reducedMotion = false,
  onSignOut,
  onBack
}) => {
  const isArabic = language === 'ar';
  const tr = { ...t, ...(TRANSLATIONS[language] || TRANSLATIONS.en) };
  const starters = STARTERS[language] || STARTERS.en;
  const timeFormat = new Intl.DateTimeFormat(isArabic ? 'ar-u-nu-latn' : 'en', { hour: 'numeric', minute: '2-digit' });

  const { isMobile, viewportHeight } = useMobileDetection();

  // Initialize messages with memory or welcome message
  const [messages, setMessages] = useState(() => {
    const savedMessages = loadConversationMemory();
    if (savedMessages && savedMessages.length > 0) {
      return savedMessages;
    }
    return [welcomeMessage(tr.welcomeMessage)];
  });

  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [showMemoryStatus, setShowMemoryStatus] = useState(false);
  const [toast, setToast] = useState(null);
  const [showSaveChatModal, setShowSaveChatModal] = useState(false);
  const [showExploreModal, setShowExploreModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [userEmail, setUserEmail] = useState(null);

  const logRef = useRef(null);
  const inputRef = useRef(null);
  const clearButtonRef = useRef(null);
  const clearCancelRef = useRef(null);
  const toastTimerRef = useRef(null);
  // The latest values, for callbacks that must not go stale
  const latestMessagesRef = useRef(messages);
  latestMessagesRef.current = messages;
  const sendingRef = useRef(false);
  // Every request gets a number. A reply is shown only if its number is
  // still the current one, so Stop, Clear or opening a saved chat while the
  // tutor is thinking can never drop a late reply into the wrong conversation.
  const requestIdRef = useRef(0);
  const nearBottomRef = useRef(true);
  const trackingRef = useRef({ email: null, childSession: false, sentThisVisit: 0 });

  // Save messages to memory whenever they change (with debouncing)
  const saveTimeoutRef = useRef(null);
  useEffect(() => {
    if (messages.length > 1) {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      // Save after 1 second of no changes
      saveTimeoutRef.current = setTimeout(() => {
        saveConversationMemory(messages);
      }, 1000);
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [messages]);

  const scrollToBottom = useCallback((smooth = false) => {
    const log = logRef.current;
    if (!log) return;
    log.scrollTo({ top: log.scrollHeight, behavior: smooth && !reducedMotion ? 'smooth' : 'auto' });
    nearBottomRef.current = true;
    setShowJump(false);
  }, [reducedMotion]);

  // A reply taller than the screen is shown from its first line, so the
  // learner starts reading at the beginning instead of the end
  const revealReply = useCallback(() => {
    const log = logRef.current;
    const bubbles = log?.querySelectorAll('.message-container');
    const reply = bubbles?.[bubbles.length - 1];
    if (!log || !reply) return;
    if (reply.offsetHeight > log.clientHeight - 48) {
      const top = log.scrollTop + reply.getBoundingClientRect().top - log.getBoundingClientRect().top - 16;
      log.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
      setShowJump(false);
    } else {
      scrollToBottom(true);
    }
  }, [reducedMotion, scrollToBottom]);

  // Follow the conversation: the learner's own message always scrolls into
  // view; a reply only scrolls when they were already reading the bottom.
  // Otherwise a "Latest message" button appears instead of moving the page.
  const lastMessage = messages[messages.length - 1];
  const firstRenderRef = useRef(true);
  useEffect(() => {
    if (!lastMessage) return;
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      scrollToBottom(false);
    } else if (lastMessage.sender === 'user') {
      scrollToBottom(false);
    } else if (nearBottomRef.current) {
      revealReply();
    } else {
      setShowJump(true);
    }
  }, [lastMessage, scrollToBottom, revealReply]);

  // The Thinking bubble appearing also keeps the bottom in view
  useEffect(() => {
    if (isSending && nearBottomRef.current) scrollToBottom(false);
  }, [isSending, isSlow, scrollToBottom]);

  // Open at the newest message
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, []);

  const handleLogScroll = useCallback(() => {
    const log = logRef.current;
    if (!log) return;
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
    nearBottomRef.current = near;
    if (near) setShowJump(false);
  }, []);

  // Show memory status notification
  useEffect(() => {
    const savedMessages = loadConversationMemory();
    if (savedMessages && savedMessages.length > 1) {
      setShowMemoryStatus(true);
      const timer = setTimeout(() => setShowMemoryStatus(false), 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  const showToast = useCallback((text, type = 'success') => {
    clearTimeout(toastTimerRef.current);
    setShowMemoryStatus(false);
    setToast({ text, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  // Grow the message box with its text (Shift+Enter lines stay visible), up to its max height
  useLayoutEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight + 2, 160)}px`;
  }, [input]);

  // Leaderboard stats and the parent's activity log, once per visit.
  // This used to re-run on every message, which ended and restarted the
  // parent-tracked session and counted a whole "chat" each time.
  useEffect(() => {
    const tracking = trackingRef.current;
    try {
      const session = JSON.parse(localStorage.getItem("stellar_session") || "{}");
      if (session.email) {
        tracking.email = session.email;
        setUserEmail(session.email);

        const users = JSON.parse(localStorage.getItem("stellar_users") || "{}");
        const user = users[session.email.toLowerCase()];
        if (user) {
          initializeUserStats(session.email, user.name);
        }

        // A child linked to a parent has this visit logged, inside the allowed hours
        if (isChildLinkedToParent(session.email) && isWithinAllowedHours(session.email)) {
          const result = startChildSession(session.email);
          tracking.childSession = Boolean(result?.success);
        }
      }
    } catch (error) {
      console.error("Error initializing child tracking:", error);
    }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (tracking.childSession && tracking.email) {
        endChildSession(tracking.email);
        tracking.childSession = false;
      }
      // One chat session per visit with at least one question. Each message
      // was already counted by recordMessage, so none are added here.
      if (tracking.email && tracking.sentThisVisit > 0) {
        recordChatSession(tracking.email, 0, 0);
        tracking.sentThisVisit = 0;
      }
    };

    window.addEventListener('beforeunload', finish);
    return () => {
      window.removeEventListener('beforeunload', finish);
      finish();
    };
  }, []);

  /** Leave any pending request behind: its reply, if it ever comes, is ignored. */
  const abandonRequest = useCallback(() => {
    requestIdRef.current += 1;
    sendingRef.current = false;
    setIsSending(false);
    setIsSlow(false);
  }, []);

  /**
   * Ask the tutor (Algorithm 6). `retry` asks again for the learner's last
   * message after an error, without adding it a second time.
   */
  const ask = useCallback(async (rawText, { retry = false, fromInput = false } = {}) => {
    // trim() removes spaces at both ends, so a message of only spaces is
    // empty and is not sent. sendingRef blocks a second send while the
    // first reply is still on its way (a double tap or Enter + click).
    const text = (rawText || '').trim().slice(0, MAX_INPUT_LENGTH);
    if (!text || sendingRef.current) return;
    sendingRef.current = true;

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsSending(true);
    setIsSlow(false);


    // An earlier error notice is replaced by this attempt
    const current = latestMessagesRef.current.filter((m) => !m.error);
    const next = retry ? current : [...current, { sender: "user", text, id: newMessageId() }];
    latestMessagesRef.current = next;
    setMessages(next);
    saveConversationMemory(next);

    const tracking = trackingRef.current;
    if (fromInput) setInput("");
    if (!retry) {
      tracking.sentThisVisit += 1;
      if (tracking.email) {
        recordMessage(tracking.email);
        awardPoints(tracking.email, 'MESSAGE_SENT');
        // The "send messages" daily task counts the learner's own messages
        updateTaskProgress(tracking.email, 'chat_messages', 1);
        if (tracking.childSession) {
          updateChildSession(tracking.email, {
            type: 'message_sent',
            content: text.substring(0, 100) // First 100 chars for topic analysis
          });
        }
      }
    }

    // Hide the phone keyboard so the reply is visible
    if (isMobile && inputRef.current) inputRef.current.blur();

    const slowTimer = setTimeout(() => {
      if (requestIdRef.current === requestId) setIsSlow(true);
    }, SLOW_REPLY_MS);

    const append = (message) => {
      const updated = [...latestMessagesRef.current, message];
      latestMessagesRef.current = updated;
      setMessages(updated);
      saveConversationMemory(updated);
    };

    try {
      const responseText = await getAIResponse(text, buildConversationContext(next), false);
      if (requestIdRef.current !== requestId) return; // stopped, cleared or replaced

      append({ sender: "gpt", text: responseText, id: newMessageId() });

      if (tracking.childSession && tracking.email) {
        updateChildSession(tracking.email, {
          type: 'chat_completed',
          responseLength: responseText.length
        });
      }
    } catch (err) {
      if (requestIdRef.current !== requestId) return;
      // askAI throws when no AI service answers in time. A calm notice with
      // a Try again button goes in the conversation instead of a reply.
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      append({ sender: "gpt", error: offline ? 'offline' : 'unreachable', text: '', id: newMessageId() });
    } finally {
      clearTimeout(slowTimer);
      if (requestIdRef.current === requestId) {
        sendingRef.current = false;
        setIsSending(false);
        setIsSlow(false);
        // Back to typing on a computer; phones keep the keyboard closed
        if (!isMobile) inputRef.current?.focus();
      }
    }
  }, [isMobile]);

  const handleSend = useCallback(() => ask(input, { fromInput: true }), [ask, input]);

  const handleRetry = useCallback(() => {
    const lastUser = [...latestMessagesRef.current].reverse().find((m) => m.sender === 'user');
    if (lastUser) ask(lastUser.text, { retry: true });
  }, [ask]);

  // Stop waiting: the reply is dropped and the learner can ask again
  const handleStop = useCallback(() => {
    abandonRequest();
    const updated = [...latestMessagesRef.current, { sender: "gpt", error: 'stopped', text: '', id: newMessageId() }];
    latestMessagesRef.current = updated;
    setMessages(updated);
    if (!isMobile) inputRef.current?.focus();
  }, [abandonRequest, isMobile]);

  // Clear: removes the saved history and shows only the welcome message.
  // Chats stored with Save Conversation are kept, because they are separate
  // copies under their own key. Asked for first, because it can't be undone.
  const handleClearConversation = useCallback(() => {
    const tracking = trackingRef.current;
    if (tracking.email && tracking.sentThisVisit > 0) {
      recordChatSession(tracking.email, 0, 0);
      tracking.sentThisVisit = 0;
    }
    abandonRequest();
    clearConversationMemory();
    const fresh = [welcomeMessage(tr.welcomeMessage)];
    latestMessagesRef.current = fresh;
    setMessages(fresh);
    setShowClearConfirm(false);
    setShowJump(false);
    nearBottomRef.current = true;
    if (!isMobile) inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abandonRequest, isMobile, language]);

  // Load a chat chosen in Saved Chats back into this screen.
  // "replace" shows the saved chat on its own. "continue" adds it after the
  // messages already on screen, without its welcome message.
  const handleLoadSavedChat = useCallback((chat, mode = 'replace') => {
    const saved = (Array.isArray(chat) ? chat : chat?.messages || [])
      .filter((m) => m && typeof m.text === 'string' && !m.error);
    if (saved.length === 0) return; // an empty or damaged record is ignored
    // One sender name for the tutor, whether it was saved from text or voice
    const normalised = saved.map((m) => ({ ...m, sender: m.sender === 'user' ? 'user' : 'gpt' }));
    abandonRequest();
    const current = latestMessagesRef.current.filter((m) => !m.error);
    // Unique ids, so a chat continued twice never repeats a React key
    const next = mode === 'continue'
      ? [...current, ...withUniqueIds(normalised.slice(1), new Set(current.map((m) => m.id)))]
      : withUniqueIds(normalised);
    latestMessagesRef.current = next;
    setMessages(next);
    saveConversationMemory(next); // so the loaded chat survives a sign-out
    setShowExploreModal(false);
    nearBottomRef.current = true;
  }, [abandonRequest]);

  // Enter sends, Shift+Enter starts a new line. A key press that is part of
  // composing a character (Arabic or other input methods) is left alone.
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const handleInputFocus = useCallback(() => {
    if (isMobile) {
      setTimeout(() => {
        inputRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      }, 300);
    }
  }, [isMobile, reducedMotion]);

  const hasConversation = messages.some((m) => m.sender === 'user');

  const handleSaveChat = useCallback(() => {
    if (hasConversation) setShowSaveChatModal(true);
  }, [hasConversation]);

  // Escape closes the clear confirmation; focus goes back to the Clear button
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

  // One short fade for the screen; messages fade and rise a few pixels
  const fade = reducedMotion
    ? { initial: false, animate: { opacity: 1 } }
    : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } };

  const errorText = (code) => (
    code === 'offline' ? tr.errorOffline : code === 'stopped' ? tr.stopped : tr.errorUnreachable
  );
  const lastIndex = messages.length - 1;
  const charsLeft = MAX_INPUT_LENGTH - input.length;

  return (
    <div
      className="chat-container"
      dir={isArabic ? 'rtl' : 'ltr'}
      lang={isArabic ? 'ar' : 'en'}
      style={{
        fontSize: `${fontSize}rem`,
        height: isMobile ? `${viewportHeight}px` : '100vh'
      }}
    >
      <h1 className="mz-visually-hidden">{assistantTitle || tr.chatAssistant}</h1>

      {/* Notices: "previous conversation restored", "saved" */}
      <AnimatePresence>
        {(toast || showMemoryStatus) && (
          <motion.div
            key={toast ? `toast-${toast.text}` : 'memory'}
            className={`mz-conv-toast is-${toast ? toast.type : 'success'}`}
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            {toast
              ? <Check size={18} strokeWidth={1.75} aria-hidden="true" />
              : <History size={18} strokeWidth={1.75} aria-hidden="true" />}
            <span>{toast ? toast.text : tr.memoryRestored}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="chat-header">
        {/* Start side: where to go */}
        <div className="mz-conv-group">
          {onBack && (
            <button type="button" className="header-button mz-conv-btn" onClick={onBack} aria-label={tr.home}>
              <Home size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="button-text">{tr.home}</span>
            </button>
          )}
          {onSwitchMode && (
            <button type="button" className="header-button mz-conv-btn" onClick={onSwitchMode} aria-label={tr.voiceMode}>
              <Mic size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="button-text">{tr.voiceMode}</span>
            </button>
          )}
        </div>

        {/* End side: things to do with this conversation */}
        <div className="mz-conv-group">
          <button
            ref={clearButtonRef}
            type="button"
            className="header-button mz-conv-btn is-quiet"
            onClick={() => setShowClearConfirm(true)}
            disabled={messages.length <= 1}
            title={tr.clearTitle}
            aria-label={tr.clearTitle}
          >
            <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="button-text">{tr.clearChat}</span>
          </button>
          <button
            type="button"
            className="header-button mz-conv-btn"
            onClick={handleSaveChat}
            disabled={!hasConversation}
            title={tr.saveTitle}
            aria-label={tr.saveTitle}
          >
            <Bookmark size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="button-text">{tr.saveChat}</span>
          </button>
          <button
            type="button"
            className="header-button mz-conv-btn explore-button"
            onClick={() => setShowExploreModal(true)}
            title={tr.exploreTitle}
            aria-label={tr.exploreTitle}
          >
            <Compass size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="button-text">{tr.explore}</span>
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="chat-messages" ref={logRef} onScroll={handleLogScroll} role="log" aria-live="polite" aria-relevant="additions">
        {messages.map((message, index) => {
          const isUser = message.sender === 'user';
          const isWelcome = index === 0 && !isUser && (message.welcome || KNOWN_WELCOMES.has(message.text));
          if (message.error) {
            return (
              <motion.div key={message.id} className="message-container gpt" {...fade}>
                <div className="chat-bubble mz-error-bubble" role={message.error === 'stopped' ? undefined : 'alert'}>
                  <p className="mz-error-text">
                    <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>{errorText(message.error)}</span>
                  </p>
                  {index === lastIndex && !isSending && (
                    <button type="button" className="mz-retry-btn" onClick={handleRetry}>
                      <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{tr.tryAgain}</span>
                    </button>
                  )}
                </div>
              </motion.div>
            );
          }
          return (
            <motion.div key={message.id} className={`message-container ${isUser ? 'user' : 'gpt'}`} {...fade}>
              <div className="chat-bubble">
                {isWelcome ? (
                  <div dir="auto">{tr.welcomeMessage}</div>
                ) : message.text ? (
                  <div dangerouslySetInnerHTML={{ __html: chatHtml(message.text) }} />
                ) : null}
                {message.images && message.images.length > 0 && (
                  <div className="mz-msg-images">
                    {message.images.map((img, imgIndex) => (
                      <img key={imgIndex} src={img.url} alt={img.name || `attachment-${imgIndex}`} />
                    ))}
                  </div>
                )}
                {!isWelcome && (
                  <div className="mz-msg-meta">
                    <span>{isUser ? tr.you : tr.tutor}</span>
                    <span aria-hidden="true">·</span>
                    <time>{timeFormat.format(new Date(message.id))}</time>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {/* Empty conversation: four calm ways to start */}
        {!hasConversation && !isSending && (
          <motion.section className="mz-starters" aria-labelledby="mz-starters-label" {...fade}>
            <h2 id="mz-starters-label" className="mz-starters-label">{tr.startersLabel}</h2>
            <div className="mz-starters-grid">
              {starters.map(({ id, Icon, color, text }) => (
                <button key={id} type="button" className="mz-starter" onClick={() => ask(text)}>
                  <span className="mz-starter-tile" style={{ background: color }} aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  <span className="mz-starter-text">{text}</span>
                </button>
              ))}
            </div>
          </motion.section>
        )}

        {isSending && (
          <motion.div className="message-container gpt" {...fade}>
            <div className="chat-bubble mz-thinking-bubble">
              <span className="mz-thinking" role="status">
                <LoaderCircle size={16} strokeWidth={1.75} className="mz-spin" aria-hidden="true" />
                <span>{tr.thinking}</span>
              </span>
              {isSlow && (
                <span className="mz-slow">
                  <span className="mz-slow-text">{tr.slow}</span>
                  <button type="button" className="mz-retry-btn" onClick={handleStop}>
                    <Square size={14} strokeWidth={1.75} fill="currentColor" aria-hidden="true" />
                    <span>{tr.stop}</span>
                  </button>
                </span>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Input */}
      <div className="chat-input-area">
        {showJump && (
          <button type="button" className="mz-jump-btn" onClick={() => scrollToBottom(true)}>
            <ArrowDown size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{tr.latest}</span>
          </button>
        )}
        <div className="input-container">
          <label htmlFor="mz-chat-input" className="mz-visually-hidden">{tr.inputLabel}</label>
          <textarea
            id="mz-chat-input"
            ref={inputRef}
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={handleInputFocus}
            placeholder={tr.placeholder}
            title={tr.shortcutHint}
            aria-describedby={charsLeft <= 200 ? 'mz-chat-count' : undefined}
            maxLength={MAX_INPUT_LENGTH}
            dir="auto"
            rows={1}
            style={{ fontSize: isMobile ? 'max(16px, 1rem)' : '1rem' }}
          />
          {charsLeft <= 200 && (
            <p id="mz-chat-count" className="mz-char-count" aria-live="polite">{tr.charsLeft(charsLeft)}</p>
          )}
        </div>

        <motion.button
          type="button"
          className="send-button"
          onClick={handleSend}
          disabled={isSending || !input.trim()}
          whileTap={!isSending && input.trim() && !reducedMotion ? { scale: 0.97 } : undefined}
          aria-label={isSending ? tr.sending : tr.send}
        >
          {isSending ? (
            <LoaderCircle size={18} strokeWidth={1.75} className="mz-spin" aria-hidden="true" />
          ) : (
            <SendHorizontal size={18} strokeWidth={1.75} className="mz-icon-dir" aria-hidden="true" />
          )}
          <span className="mz-send-label">{isSending ? tr.sending : tr.send}</span>
        </motion.button>
      </div>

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
              aria-labelledby="mz-clear-title"
              aria-describedby="mz-clear-body"
              dir={isArabic ? 'rtl' : 'ltr'}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={trapTab}
            >
              <h2 id="mz-clear-title" className="mz-modal-title">{tr.clearConfirmTitle}</h2>
              <p id="mz-clear-body" className="mz-confirm-body">{tr.clearConfirmBody}</p>
              <div className="mz-actions">
                <button
                  ref={clearCancelRef}
                  type="button"
                  className="mz-btn mz-btn-secondary"
                  onClick={() => { setShowClearConfirm(false); clearButtonRef.current?.focus(); }}
                >
                  {tr.cancel}
                </button>
                <button type="button" className="mz-btn mz-btn-danger" onClick={handleClearConversation}>
                  <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{tr.clearChat}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Save Chat Modal */}
      <SaveChatModal
        isOpen={showSaveChatModal}
        onClose={() => setShowSaveChatModal(false)}
        onSave={(result) => { if (result?.success) showToast(tr.conversationSaved); }}
        messages={messages.filter((m) => !m.error)}
        language={language}
        reducedMotion={reducedMotion}
      />

      {/* Explore Modal */}
      <ExploreModal
        isOpen={showExploreModal}
        onClose={() => setShowExploreModal(false)}
        currentUserEmail={userEmail}
        t={t}
        language={language}
        onSignOut={onSignOut}
        onLoadChat={handleLoadSavedChat}
        onLoadVoiceChat={handleLoadSavedChat}
      />
    </div>
  );
};

export default ChatInterface;
