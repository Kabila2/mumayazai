import React, { useState, useRef, useEffect, useCallback } from "react";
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
import { askAI } from '../utils/aiClient';
import { chatHtml } from '../utils/chatFormatting';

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

const saveConversationMemory = (messages) => {
  try {
    const memoryData = {
      messages: messages.slice(-MAX_MEMORY_MESSAGES), // newest 100 only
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

    if (isRecent && memoryData.messages?.length) {
      return memoryData.messages;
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
    .filter(msg => !msg.loading && msg.text) // Filter out loading/empty messages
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
 * the catch block in handleSend shows a "try again" message in the chat. */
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

  // Enhanced translations
  const translations = {
    en: {
      chatAssistant: "Stellar Chat Assistant",
      welcomeMessage: "Welcome to Stellar Chat Assistant! I'm here to help answer questions, provide information, and assist with various tasks. How can I help you today?",
      placeholder: "Type your message here...",
      send: "Send Message",
      saveChat: "Save Conversation",
      explore: "Explore",
      clearChat: "Clear History",
      voiceMode: "Switch to Voice",
      thinking: "Thinking...",
      memoryEnabled: "Context memory is active",
      chatSaved: "Conversation saved successfully!",
      chatCleared: "Conversation history cleared",
      errorMessage: "I apologize, but I'm experiencing technical difficulties. Please try again in a moment.",
      retrying: "Retrying...",
      connectingMsg: "Connecting to AI service...",
      shortcutHint: "Press Ctrl+Enter to send"
    },
    ar: {
      chatAssistant: "مساعد مميز للمحادثة",
      welcomeMessage: "مرحباً بك في مساعد مميز للمحادثة! أنا هنا لمساعدتك في الإجابة على الأسئلة وتقديم المعلومات والمساعدة في مختلف المهام. كيف يمكنني مساعدتك اليوم؟",
      placeholder: "اكتب رسالتك هنا...",
      send: "إرسال الرسالة",
      saveChat: "حفظ المحادثة",
      explore: "استكشاف",
      clearChat: "مسح المحفوظات",
      voiceMode: "التبديل للصوت",
      thinking: "أفكر...",
      memoryEnabled: "ذاكرة السياق نشطة",
      chatSaved: "تم حفظ المحادثة بنجاح!",
      chatCleared: "تم مسح محفوظات المحادثة",
      errorMessage: "أعتذر، ولكنني أواجه صعوبات تقنية. يرجى المحاولة مرة أخرى بعد قليل.",
      retrying: "إعادة المحاولة...",
      connectingMsg: "الاتصال بخدمة الذكاء الاصطناعي...",
      shortcutHint: "اضغط Ctrl+Enter للإرسال"
    }
  };

  const tr = { ...translations[language] || translations.en, ...t };
  
  const { isMobile, isLandscape, keyboardOpen, viewportHeight } = useMobileDetection();
  
  // Initialize messages with memory or welcome message
  const [messages, setMessages] = useState(() => {
    const savedMessages = loadConversationMemory();
    if (savedMessages && savedMessages.length > 0) {
      return savedMessages;
    }
    return [{
      sender: "gpt",
      text: tr.welcomeMessage,
      id: Date.now()
    }];
  });
  
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [, setIsInputFocused] = useState(false);
  const [showMemoryStatus, setShowMemoryStatus] = useState(false);
  const [showSaveChatModal, setShowSaveChatModal] = useState(false);
  const [showExploreModal, setShowExploreModal] = useState(false);
  const [, setIsChildLinked] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [userEmail, setUserEmail] = useState(null);
  
  const bottomRef = useRef(null);
  const messagesRef = useRef(null);
  const inputRef = useRef(null);
  
  // Save messages to memory whenever they change (with debouncing)
  const saveTimeoutRef = useRef(null);
  useEffect(() => {
    if (messages.length > 1) {
      // Clear previous timeout
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      
      // Set new timeout to save after 1 second of no changes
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
  
  // Enhanced auto-scroll function
  const scrollToBottom = useCallback((immediate = false) => {
    if (bottomRef.current) {
      if (immediate) {
        bottomRef.current.scrollIntoView({ 
          behavior: "auto",
          block: "end"
        });
        if (messagesRef.current) {
          messagesRef.current.parentElement?.classList.add('auto-scroll-active');
        }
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
    const savedMessages = loadConversationMemory();
    if (savedMessages && savedMessages.length > 1) {
      setShowMemoryStatus(true);
      const timer = setTimeout(() => setShowMemoryStatus(false), 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  // Initialize child tracking
  useEffect(() => {
    const initChildTracking = () => {
      try {
        // Get user email from session
        const session = JSON.parse(localStorage.getItem("stellar_session") || "{}");
        if (session.email) {
          setUserEmail(session.email);

          // Initialize user stats for leaderboard
          const users = JSON.parse(localStorage.getItem("stellar_users") || "{}");
          const user = users[session.email.toLowerCase()];
          if (user) {
            initializeUserStats(session.email, user.name);
          }

          // Check if this child is linked to a parent
          const linkInfo = isChildLinkedToParent(session.email);
          if (linkInfo) {
            setIsChildLinked(true);

            // Check time restrictions
            const withinHours = isWithinAllowedHours(session.email);

            if (withinHours) {
              // Start session tracking
              const result = startChildSession(session.email);
              if (result.success) {
                setSessionActive(true);
              }
            }
          }
        }
      } catch (error) {
        console.error("Error initializing child tracking:", error);
      }
    };

    initChildTracking();

    // End session on page unload
    const handleBeforeUnload = () => {
      if (sessionActive && userEmail) {
        endChildSession(userEmail);
      }
      // Record chat session for leaderboard
      if (userEmail && messages.length > 1) {
        const userMessages = messages.filter(msg => msg.sender === "user").length;
        recordChatSession(userEmail, 0, userMessages); // Duration will be calculated elsewhere
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (sessionActive && userEmail) {
        endChildSession(userEmail);
      }
      // Record chat session for leaderboard on cleanup
      if (userEmail && messages.length > 1) {
        const userMessages = messages.filter(msg => msg.sender === "user").length;
        recordChatSession(userEmail, 0, userMessages);
      }
    };
  }, [sessionActive, userEmail, messages]);


  // Clear History button: removes the saved history and shows only the
  // welcome message. Chats stored with Save Conversation are kept, because
  // they are separate copies under their own key.
  const handleClearConversation = useCallback(() => {
    // Record chat session before clearing if there were messages
    if (userEmail && messages.length > 1) {
      const userMessages = messages.filter(msg => msg.sender === "user").length;
      recordChatSession(userEmail, 0, userMessages);
    }

    clearConversationMemory();
    setMessages([{
      sender: "gpt",
      text: tr.welcomeMessage,
      id: Date.now()
    }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, userEmail, messages]);

  // FIX: load a chat chosen in Saved Chats back into this screen.
  // "replace" shows the saved chat on its own. "continue" adds it after the
  // messages already on screen, without its welcome message.
  const handleLoadSavedChat = useCallback((chat, mode = 'replace') => {
    const saved = Array.isArray(chat?.messages) ? chat.messages : [];
    if (saved.length === 0) return; // an empty or damaged record is ignored
    setMessages((current) => {
      const next = mode === 'continue' ? [...current, ...saved.slice(1)] : saved;
      saveConversationMemory(next); // so the loaded chat survives a sign-out
      return next;
    });
    setShowExploreModal(false);
  }, []);

  // Sends the learner's message and waits for the reply (Algorithm 6)
  const handleSend = useCallback(async () => {
    // trim() removes spaces at both ends, so a message of only spaces is
    // empty and is not sent. isSending blocks a second send while the first
    // reply is still on its way.
    const text = input.trim();
    if (!text || isSending) return;

    // Haptic feedback for mobile
    if (navigator.vibrate && isMobile) {
      navigator.vibrate(50);
    }

    setIsSending(true);

    const userId = Date.now();

    const newUserMessage = {
      sender: "user",
      text,
      id: userId
    };

    // Update messages immediately with user message
    setMessages(prev => {
      const updated = [...prev, newUserMessage];
      // Save immediately when user sends message
      saveConversationMemory(updated);
      return updated;
    });

    // Track message for leaderboard and award points
    if (userEmail) {
      recordMessage(userEmail);
      awardPoints(userEmail, 'MESSAGE_SENT');
    }

    // Track activity for child users
    if (sessionActive && userEmail) {
      updateChildSession(userEmail, {
        type: 'message_sent',
        content: text.substring(0, 100) // First 100 chars for topic analysis
      });
    }

    // Clear input immediately
    setInput("");

    // Blur input to hide keyboard on mobile
    if (isMobile && inputRef.current) {
      inputRef.current.blur();
      setIsInputFocused(false);
    }

    try {
      // Build conversation context from ALL previous messages
      const updatedMessages = [...messages, newUserMessage];
      const conversationContext = buildConversationContext(updatedMessages);


      const responseText = await getAIResponse(text, conversationContext, false);

      // Add AI response to messages
      setMessages(prev => {
        const updated = [...prev, { sender: "gpt", text: responseText, id: Date.now() + 1 }];
        // Save after AI response
        saveConversationMemory(updated);
        return updated;
      });

      // Track chat completion for child users
      if (sessionActive && userEmail) {
        updateChildSession(userEmail, {
          type: 'chat_completed',
          responseLength: responseText.length
        });
      }

      // Success haptic feedback
      if (navigator.vibrate && isMobile) {
        navigator.vibrate([50, 50, 50]);
      }

    } catch (err) {
      // askAI throws an error when no AI service answers in time. The error
      // is shown as a chat message, so the learner knows to try again.
      const errorMsg = "I'm having trouble connecting right now. Please try again in a moment.";
      setMessages(prev => {
        const updated = [...prev, { sender: "gpt", text: errorMsg, id: Date.now() + 1 }];
        saveConversationMemory(updated);
        return updated;
      });

      // Error haptic feedback
      if (navigator.vibrate && isMobile) {
        navigator.vibrate([100, 50, 100]);
      }
    } finally {
      setIsSending(false);
    }
  }, [input, isSending, isMobile, messages, sessionActive, userEmail]);

  // Handle keyboard events
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  // Handle input focus/blur
  const handleInputFocus = useCallback(() => {
    setIsInputFocused(true);
    if (isMobile) {
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
          });
        }
      }, 300);
    }
  }, [isMobile]);

  const handleInputBlur = useCallback(() => {
    setIsInputFocused(false);
  }, []);

  // Save chat handlers
  const handleSaveChat = useCallback(() => {
    if (messages.length > 1) { // Only save if there are actual messages beyond the welcome
      setShowSaveChatModal(true);
    }
  }, [messages.length]);




  // Animation variants
  const headerVariants = {
    hidden: { y: -80, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: { 
        type: "spring", 
        stiffness: 100, 
        damping: 15,
        duration: reducedMotion ? 0.1 : 0.6
      }
    }
  };

  const inputVariants = {
    hidden: { y: 100, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: { 
        type: "spring", 
        stiffness: 100, 
        damping: 15,
        delay: reducedMotion ? 0 : 0.3,
        duration: reducedMotion ? 0.1 : 0.6
      }
    }
  };

  return (
    <div
      className="chat-container"
      style={{
        fontSize: `${fontSize}rem`,
        height: isMobile ? `${viewportHeight}px` : '100vh',
        direction: language === 'ar' ? 'rtl' : 'ltr'
      }}
    >
      {/* Floating Particles */}
      <div className="floating-particles">
        {[...Array(9)].map((_, i) => (
          <div key={i} className="particle"></div>
        ))}
      </div>

      {/* Shimmer Effect */}
      <div className="chat-shimmer"></div>

      {/* Memory Status Notification */}
      <AnimatePresence>
        {showMemoryStatus && (
          <motion.div
            style={{
              position: 'fixed',
              top: '20px',
              right: '20px',
              background: 'rgba(16, 185, 129, 0.9)',
              color: 'white',
              padding: '12px 16px',
              borderRadius: '12px',
              fontSize: '0.9rem',
              fontWeight: '500',
              zIndex: 1001,
              backdropFilter: 'blur(10px)',
              boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)'
            }}
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
          >
            {t.memoryRestored || "Previous conversation restored!"}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Professional Header */}
      <motion.header
        className="chat-header"
        variants={headerVariants}
        initial="hidden"
        animate="visible"
      >

        {/* Header Actions */}
        <div className="header-actions" style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          {/* Left side - Mode buttons */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {onBack && (
              <motion.button
                className="header-button white"
                onClick={onBack}
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                initial={{ x: -50, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: reducedMotion ? 0 : 0.2 }}
              >
                <span>🏠</span>
                <span className="button-text">{language === 'ar' ? 'الرئيسية' : 'Home'}</span>
              </motion.button>
            )}

            {onSwitchMode && (
              <motion.button
                className="header-button white"
                onClick={onSwitchMode}
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: reducedMotion ? 0 : 0.24 }}
              >
                <span>🎤</span>
                <span className="button-text">{tr.voiceMode}</span>
              </motion.button>
            )}
          </div>

          {/* Right side - Chat management buttons */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <motion.button
              className="header-button white"
              onClick={handleClearConversation}
              title="Clear conversation and memory"
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: reducedMotion ? 0 : 0.22 }}
            >
              <span>🗑️</span>
              <span className="button-text">{tr.clearChat}</span>
            </motion.button>

            <motion.button
              className="header-button white"
              onClick={handleSaveChat}
              disabled={messages.length <= 1}
              title="Save current chat"
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              initial={{ x: 60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: reducedMotion ? 0 : 0.3 }}
            >
              <span>💾</span>
              <span className="button-text">{tr.saveChat}</span>
            </motion.button>

            <motion.button
              className="header-button white explore-button"
              onClick={() => setShowExploreModal(true)}
              title="Explore daily tasks and saved chats"
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              initial={{ x: 80, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: reducedMotion ? 0 : 0.34 }}
            >
              <span>🌟</span>
              <span className="button-text">{tr.explore}</span>
            </motion.button>

          </div>
        </div>
      </motion.header>

      {/* Messages Container */}
      <div
        className="chat-messages"
        ref={messagesRef}
        style={{
          height: isMobile ?
            `calc(${viewportHeight}px - ${isLandscape ? '3.5rem' : '4rem'} - ${keyboardOpen ? '0px' : '140px'})` :
            'auto'
        }}
      >
        <AnimatePresence mode="popLayout">
          {messages.map((message, index) => (
            <motion.div
              key={message.id}
              className={`message-container ${message.sender}`}
              initial={{ opacity: 0, y: 30, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{
                type: "spring",
                stiffness: 200,
                damping: 20,
                duration: reducedMotion ? 0.1 : 0.4
              }}
              layout
            >
              {/* Message Avatar */}
              <motion.div
                className="message-avatar"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: reducedMotion ? 0 : 0.2, type: "spring" }}
              >
                {message.sender === 'user' ? '👤' : '🤖'}
              </motion.div>

              {/* Message Bubble */}
              <motion.div
                className="chat-bubble"
                whileHover={!reducedMotion ? {
                  y: -2,
                  scale: 1.01,
                  transition: { duration: 0.2 }
                } : {}}
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: reducedMotion ? 0 : 0.1 }}
                >
                {message.text && (
                  <div
                    style={{
                      marginBottom: message.images?.length ? '12px' : 0,
                      fontSize: '1.1rem',
                      lineHeight: '1.6',
                      color: 'var(--text-color)',
                      fontWeight: '500'
                    }}
                    dangerouslySetInnerHTML={{
                      __html: chatHtml(message.text)
                    }}
                  />
                )}
                {message.images && message.images.length > 0 && (
                  <motion.div 
                    style={{ 
                      display: 'flex', 
                      gap: '8px', 
                      flexWrap: 'wrap',
                      marginTop: '8px'
                    }}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reducedMotion ? 0 : 0.2 }}
                  >
                    {message.images.map((img, imgIndex) => (
                      <motion.img 
                        key={imgIndex}
                        src={img.url} 
                        alt={`${img.name || `attachment-${imgIndex}`}`}
                        style={{ 
                          width: '120px', 
                          height: '90px', 
                          objectFit: 'cover', 
                          borderRadius: '8px',
                          border: '1px solid rgba(209, 213, 219, 0.3)'
                        }}
                        whileHover={!reducedMotion ? { scale: 1.05 } : {}}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: imgIndex * 0.1 }}
                      />
                    ))}
                  </motion.div>
                )}
                  
                {/* Message metadata */}
                {index > 0 && (
                  <div style={{
                    fontSize: '0.9rem',
                    opacity: 0.7,
                    marginTop: '12px',
                    textAlign: message.sender === 'user' ? 'right' : 'left',
                    fontWeight: '500'
                  }}>
                    {message.sender === 'gpt' ? 'AI Response' : 'You'} • {new Date(message.id).toLocaleTimeString()}
                  </div>
                )}
                </motion.div>
              </motion.div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* Professional Input Area */}
      <motion.div
        className="chat-input-area"
        variants={inputVariants}
        initial="hidden"
        animate="visible"
      >


        <div className="input-container">
          <motion.textarea
            ref={inputRef}
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            placeholder={messages.length > 1 ?
              `${tr.placeholder} (${tr.memoryEnabled})` :
              tr.placeholder}
            disabled={isSending}
            rows={1}
            style={{
              fontSize: isMobile ? 'max(16px, 1rem)' : '1rem',
              fontFamily: 'var(--font-family)'
            }}
            whileFocus={!reducedMotion ? {
              scale: 1.01,
              transition: { duration: 0.2 }
            } : {}}
          />
        </div>


        <motion.button
          className="send-button"
          onClick={handleSend}
          disabled={isSending || !input.trim()}
          whileHover={!isSending && input.trim() && !reducedMotion ? {
            scale: 1.05,
            y: -2,
            transition: { duration: 0.2 }
          } : {}}
          whileTap={!isSending && input.trim() ? { 
            scale: 0.95 
          } : {}}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: reducedMotion ? 0 : 0.5 }}
        >
          <AnimatePresence mode="wait">
            {isSending ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <div className="loading-dots">
                  <div className="dot"></div>
                  <div className="dot"></div>
                  <div className="dot"></div>
                </div>
                <span>{t.sending || "Sending..."}</span>
              </motion.div>
            ) : (
              <motion.div
                key="send"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <span>🚀</span>
                <span>{tr.send}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.button>
      </motion.div>

      {/* Save Chat Modal */}
      <SaveChatModal
        isOpen={showSaveChatModal}
        onClose={() => setShowSaveChatModal(false)}
        messages={messages}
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
      />
    </div>
  );
};

export default ChatInterface;