// src/utils/savedChatsUtils.js - Saved Chats Management Utilities

const SAVED_CHATS_KEY = "stellar_saved_chats";
const MAX_SAVED_CHATS = 50; // Limit to prevent storage overflow

/**
 * Generate a unique ID for saved chats
 */
const generateChatId = () => {
  return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * A stored chat with every field the Saved chats list reads, so one damaged
 * or hand-edited record can't crash the list (it reads title, tags,
 * summary and messages without checking).
 */
export const sanitizeStoredChat = (chat) => {
  if (!chat || typeof chat !== 'object') return null;
  const messages = Array.isArray(chat.messages) ? chat.messages.filter((m) => m && typeof m === 'object') : [];
  return {
    ...chat,
    id: typeof chat.id === 'string' || typeof chat.id === 'number' ? chat.id : generateChatId(),
    title: typeof chat.title === 'string' ? chat.title : '',
    tags: Array.isArray(chat.tags) ? chat.tags.filter((tag) => typeof tag === 'string') : [],
    summary: typeof chat.summary === 'string' ? chat.summary : '',
    messages,
    messageCount: Number.isFinite(chat.messageCount) ? chat.messageCount : messages.length
  };
};

/** Reads a saved-chats list, tolerating a missing, damaged or non-list value. */
export const readChatList = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.map(sanitizeStoredChat).filter(Boolean) : [];
  } catch (error) {
    console.error("Error loading saved chats:", error);
    return [];
  }
};

/**
 * Get all saved chats from localStorage
 */
export const getSavedChats = () => readChatList(SAVED_CHATS_KEY);

/**
 * Save a chat conversation
 */
/**
 * Save Conversation (Algorithm 7, success criterion 6).
 * Stores a named copy of the chat. It is a copy, so pressing Clear History
 * afterwards does not remove it.
 */
export const saveChat = (messages, title = null, tags = []) => {
  try {
    const savedChats = getSavedChats();

    // The title is optional. If the box is left empty, one is made from the
    // learner's first question, so a saved chat is never nameless.
    const chatTitle = title || generateChatTitle(messages);

    const chatData = {
      id: generateChatId(),
      title: chatTitle,
      messages: messages,
      tags: tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messageCount: messages.length,
      summary: generateChatSummary(messages)
    };

    // unshift() puts the new chat at the front, so the list is always
    // newest first and never needs sorting when it is shown
    savedChats.unshift(chatData);

    // Keep at most 50. LocalStorage is small, so the oldest saved chats
    // are dropped from the end of the list once the limit is passed.
    if (savedChats.length > MAX_SAVED_CHATS) {
      savedChats.splice(MAX_SAVED_CHATS);
    }

    localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(savedChats));
    return { success: true, chatId: chatData.id, title: chatTitle };
  } catch (error) {
    console.error("Error saving chat:", error);
    return { success: false, error: error.message };
  }
};

/**
 * Load a specific saved chat by ID
 */
export const loadSavedChat = (chatId) => {
  try {
    const savedChats = getSavedChats();
    const chat = savedChats.find(c => c.id === chatId);

    if (chat) {
      // Update last accessed time
      chat.lastAccessed = new Date().toISOString();
      updateSavedChat(chatId, chat);
      return { success: true, chat };
    }

    return { success: false, error: "Chat not found" };
  } catch (error) {
    console.error("Error loading chat:", error);
    return { success: false, error: error.message };
  }
};

/**
 * Update an existing saved chat
 */
export const updateSavedChat = (chatId, updatedData) => {
  try {
    const savedChats = getSavedChats();
    const chatIndex = savedChats.findIndex(c => c.id === chatId);

    if (chatIndex !== -1) {
      savedChats[chatIndex] = {
        ...savedChats[chatIndex],
        ...updatedData,
        updatedAt: new Date().toISOString()
      };

      localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(savedChats));
      return { success: true };
    }

    return { success: false, error: "Chat not found" };
  } catch (error) {
    console.error("Error updating chat:", error);
    return { success: false, error: error.message };
  }
};

/**
 * Delete a saved chat
 */
export const deleteSavedChat = (chatId) => {
  try {
    const savedChats = getSavedChats();
    const filteredChats = savedChats.filter(c => c.id !== chatId);

    localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(filteredChats));
    return { success: true };
  } catch (error) {
    console.error("Error deleting chat:", error);
    return { success: false, error: error.message };
  }
};

/**
 * Search saved chats by title, tags, or content
 */
export const searchSavedChats = (query) => {
  try {
    const savedChats = getSavedChats();
    const searchTerm = query.toLowerCase().trim();

    if (!searchTerm) return savedChats;

    return savedChats.filter(chat => {
      // Search in title
      if (chat.title.toLowerCase().includes(searchTerm)) return true;

      // Search in tags
      if (chat.tags.some(tag => tag.toLowerCase().includes(searchTerm))) return true;

      // Search in summary
      if (chat.summary.toLowerCase().includes(searchTerm)) return true;

      // Search in message content (first few messages only for performance)
      const messagesToSearch = chat.messages.slice(0, 10);
      return messagesToSearch.some(msg =>
        msg.text && msg.text.toLowerCase().includes(searchTerm)
      );
    });
  } catch (error) {
    console.error("Error searching chats:", error);
    return [];
  }
};

/**
 * Get chats by tag
 */
export const getChatsByTag = (tag) => {
  try {
    const savedChats = getSavedChats();
    return savedChats.filter(chat =>
      chat.tags.includes(tag)
    );
  } catch (error) {
    console.error("Error getting chats by tag:", error);
    return [];
  }
};

/**
 * Get all unique tags from saved chats
 */
export const getAllTags = () => {
  try {
    const savedChats = getSavedChats();
    const allTags = savedChats.flatMap(chat => chat.tags);
    return [...new Set(allTags)].sort();
  } catch (error) {
    console.error("Error getting tags:", error);
    return [];
  }
};

/**
 * Export saved chats to JSON
 */
export const exportSavedChats = () => {
  try {
    const savedChats = getSavedChats();
    const exportData = {
      version: "1.0",
      exportDate: new Date().toISOString(),
      chats: savedChats
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `stellar_saved_chats_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return { success: true };
  } catch (error) {
    console.error("Error exporting chats:", error);
    return { success: false, error: error.message };
  }
};

const validDate = (value) => (value && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null);

/**
 * One chat from an import file, rebuilt from the fields we understand.
 * Returns null for anything that isn't a conversation, so a wrong or
 * hand-edited file is reported instead of crashing the Saved chats list.
 * `assistantSender` is the tutor's sender name in the target store
 * ("gpt" for text chats, "assistant" for voice chats).
 */
export const normalizeImportedChat = (raw, assistantSender = 'gpt') => {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.messages)) return null;
  const base = Date.now();
  const messages = raw.messages
    .filter((m) => m && typeof m === 'object' && typeof m.text === 'string' && m.text.trim())
    .map((m, index) => ({
      sender: m.sender === 'user' ? 'user' : assistantSender,
      text: m.text.slice(0, 20000),
      id: Number.isFinite(m.id) ? m.id : base + index
    }));
  if (messages.length === 0) return null;

  const createdAt = validDate(raw.createdAt) || new Date().toISOString();
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 120) : generateChatTitle(messages);
  return {
    title,
    messages,
    tags: Array.isArray(raw.tags)
      ? [...new Set(raw.tags.filter((tag) => typeof tag === 'string' && tag.trim()).map((tag) => tag.trim().slice(0, 30)))].slice(0, 10)
      : [],
    createdAt,
    updatedAt: validDate(raw.updatedAt) || createdAt,
    messageCount: messages.length,
    summary: generateChatSummary(messages)
  };
};

/**
 * Merge the chats of an export file into a saved-chats list.
 * Accepts a text export ({ chats }), a voice export ({ voiceChats }) or a
 * plain list. Chats already present (same title and date) are skipped.
 * @returns {{ success: boolean, imported?: number, skipped?: number, total?: number, error?: string }}
 */
export const importChatList = (jsonData, { key, max, assistantSender, makeId, extra = {} }, mergeMode = true) => {
  let parsed;
  try {
    parsed = JSON.parse(jsonData);
  } catch (error) {
    return { success: false, error: 'not-json' };
  }

  const incoming = Array.isArray(parsed) ? parsed
    : Array.isArray(parsed?.chats) ? parsed.chats
    : Array.isArray(parsed?.voiceChats) ? parsed.voiceChats
    : null;
  if (!incoming) return { success: false, error: 'no-chats' };

  const valid = incoming.map((chat) => normalizeImportedChat(chat, assistantSender)).filter(Boolean);
  if (valid.length === 0) return { success: false, error: 'no-chats' };

  try {
    const existing = mergeMode ? readChatList(key) : [];
    const merged = [...existing];
    let imported = 0;
    valid.forEach((chat) => {
      const exists = merged.some((other) => other.title === chat.title && other.createdAt === chat.createdAt);
      if (!exists) {
        merged.push({ ...chat, ...extra, id: makeId() });
        imported += 1;
      }
    });

    // Newest first, and never more than the list's limit
    merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (merged.length > max) merged.splice(max);

    localStorage.setItem(key, JSON.stringify(merged));
    return { success: true, imported, skipped: incoming.length - imported, total: merged.length };
  } catch (error) {
    console.error("Error importing chats:", error);
    return { success: false, error: 'storage' };
  }
};

/**
 * Import saved chats from JSON
 */
export const importSavedChats = (jsonData, mergeMode = true) =>
  importChatList(jsonData, {
    key: SAVED_CHATS_KEY,
    max: MAX_SAVED_CHATS,
    assistantSender: 'gpt',
    makeId: generateChatId
  }, mergeMode);

/**
 * Generate a title from chat messages
 */
const generateChatTitle = (messages) => {
  if (!messages || messages.length === 0) {
    return `Chat ${new Date().toLocaleDateString()}`;
  }

  // Find the first user message
  const firstUserMessage = messages.find(msg => msg.sender === "user");

  if (firstUserMessage && firstUserMessage.text) {
    // Take first 50 characters and clean up
    let title = firstUserMessage.text
      .substring(0, 50)
      .replace(/\n/g, " ")
      .trim();

    if (firstUserMessage.text.length > 50) {
      title += "...";
    }

    return title;
  }

  return `Chat ${new Date().toLocaleDateString()}`;
};

/**
 * Generate a summary from chat messages
 */
const generateChatSummary = (messages) => {
  if (!messages || messages.length === 0) {
    return "Empty conversation";
  }

  const userMessages = messages.filter(msg => msg.sender === "user").slice(0, 3);
  const topics = userMessages.map(msg => {
    if (msg.text && msg.text.length > 0) {
      return msg.text.substring(0, 100).replace(/\n/g, " ").trim();
    }
    return "";
  }).filter(text => text.length > 0);

  if (topics.length === 0) {
    return `${messages.length} messages exchanged`;
  }

  return topics.join(" • ");
};

/**
 * Get chat statistics
 */
export const getChatStatistics = () => {
  try {
    const savedChats = getSavedChats();

    const stats = {
      totalChats: savedChats.length,
      totalMessages: savedChats.reduce((sum, chat) => sum + chat.messageCount, 0),
      oldestChat: savedChats.length > 0 ?
        savedChats.reduce((oldest, chat) =>
          new Date(chat.createdAt) < new Date(oldest.createdAt) ? chat : oldest
        ).createdAt : null,
      newestChat: savedChats.length > 0 ? savedChats[0].createdAt : null,
      averageMessagesPerChat: savedChats.length > 0 ?
        Math.round(savedChats.reduce((sum, chat) => sum + chat.messageCount, 0) / savedChats.length) : 0,
      allTags: getAllTags()
    };

    return stats;
  } catch (error) {
    console.error("Error getting chat statistics:", error);
    return null;
  }
};

/**
 * Clean up old chats (remove chats older than specified days)
 */
export const cleanupOldChats = (daysToKeep = 365) => {
  try {
    const savedChats = getSavedChats();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const filteredChats = savedChats.filter(chat =>
      new Date(chat.createdAt) > cutoffDate
    );

    const removedCount = savedChats.length - filteredChats.length;

    if (removedCount > 0) {
      localStorage.setItem(SAVED_CHATS_KEY, JSON.stringify(filteredChats));
    }

    return { success: true, removedCount };
  } catch (error) {
    console.error("Error cleaning up chats:", error);
    return { success: false, error: error.message };
  }
};