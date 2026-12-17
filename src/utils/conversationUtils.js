/**
 * Utility functions for managing teacher-parent conversations
 */

/**
 * Create a new conversation between a teacher and a parent
 * @param {string} teacherEmail - Email of the teacher
 * @param {string} parentEmail - Email of the parent
 * @param {string} childName - Name of the child (optional)
 * @returns {Object} - Created conversation object
 */
export const createConversation = (teacherEmail, parentEmail, childName = '') => {
  try {
    // Generate unique conversation ID
    const conversationId = `conv_${teacherEmail}_${parentEmail}_${Date.now()}`;

    // Get existing conversations
    const stored = localStorage.getItem('stellar_conversations') || '{}';
    const conversations = JSON.parse(stored);

    // Check if conversation already exists
    const existingConv = Object.values(conversations).find(conv =>
      Array.isArray(conv?.participants) &&
      conv.participants.includes(teacherEmail) &&
      conv.participants.includes(parentEmail)
    );

    if (existingConv) {
      const existingId = Object.keys(conversations).find(
        key => conversations[key] === existingConv
      );

      // Re-opening an archived conversation brings it back into the inbox
      if (existingConv.archived) {
        existingConv.archived = false;
        localStorage.setItem('stellar_conversations', JSON.stringify(conversations));
      }

      return { success: true, conversationId: existingId, existing: true };
    }

    // Create new conversation
    const newConversation = {
      participants: [teacherEmail, parentEmail],
      createdAt: Date.now(),
      lastMessage: '',
      lastMessageTime: Date.now(),
      lastSender: null,
      unreadCount: 0,
      childName: childName || '',
      archived: false
    };

    conversations[conversationId] = newConversation;
    localStorage.setItem('stellar_conversations', JSON.stringify(conversations));

    return { success: true, conversationId, existing: false };
  } catch (error) {
    console.error('Error creating conversation:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get all conversations for a user
 * @param {string} userEmail - Email of the user
 * @returns {Array} - Array of conversation objects
 */
export const getUserConversations = (userEmail) => {
  try {
    const stored = localStorage.getItem('stellar_conversations') || '{}';
    const allConversations = JSON.parse(stored);

    const userConversations = Object.entries(allConversations)
      .filter(([_, conv]) => Array.isArray(conv?.participants) && conv.participants.includes(userEmail))
      .map(([id, conv]) => ({
        id,
        ...conv,
        otherParticipant: conv.participants.find(email => email !== userEmail)
      }))
      .sort((a, b) => (b.lastMessageTime || 0) - (a.lastMessageTime || 0));

    return userConversations;
  } catch (error) {
    console.error('Error getting user conversations:', error);
    return [];
  }
};

/**
 * Send a message in a conversation
 * @param {string} conversationId - ID of the conversation
 * @param {string} senderEmail - Email of the sender
 * @param {string} messageText - Text of the message
 * @param {Array} attachments - Optional `{ name, type, size, data }` files (data is a data URL)
 * @returns {Object} - Result of the operation
 */
/**
 * Saves one message (Algorithm 5, success criterion 3).
 *
 * Each conversation keeps its messages in its own LocalStorage entry. The
 * list of conversations is a second, smaller entry. Keeping them apart
 * means the inbox can be drawn without reading every message of every
 * conversation.
 */
export const sendMessage = (conversationId, senderEmail, messageText, attachments = []) => {
  try {
    const now = Date.now();
    const message = {
      id: now, // the time in milliseconds is unique enough on one device
      sender: senderEmail,
      text: (messageText || '').trim(),
      timestamp: now,
      read: false,
      attachments: attachments.length > 0 ? attachments : undefined
    };

    // push() adds the message at the end, so the list stays in time order
    // and never needs to be sorted when the thread is shown
    const messagesKey = `stellar_messages_${conversationId}`;
    const stored = localStorage.getItem(messagesKey) || '[]';
    const messages = JSON.parse(stored);
    messages.push(message);
    localStorage.setItem(messagesKey, JSON.stringify(messages));

    // Update the inbox entry: the preview text, the time used to sort the
    // inbox, and the unread count shown to the other person
    const conversationsStored = localStorage.getItem('stellar_conversations') || '{}';
    const conversations = JSON.parse(conversationsStored);

    if (conversations[conversationId]) {
      // A new message brings an archived conversation back to the inbox,
      // so it can never arrive unseen in the archive
      conversations[conversationId].archived = false;
      // Attachment-only messages keep an empty preview; the UI labels them
      conversations[conversationId].lastMessage = message.text;
      conversations[conversationId].lastAttachmentCount = attachments.length;
      conversations[conversationId].lastMessageTime = now;
      conversations[conversationId].lastSender = senderEmail;

      // Increment unread count for other participant
      conversations[conversationId].unreadCount =
        (conversations[conversationId].unreadCount || 0) + 1;

      localStorage.setItem('stellar_conversations', JSON.stringify(conversations));
    }

    return { success: true, message };
  } catch (error) {
    // Reached when the saved text is damaged or the storage is full. The
    // caller gets success: false and shows the user that sending failed.
    console.error('Error sending message:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get all messages in a conversation
 * @param {string} conversationId - ID of the conversation
 * @returns {Array} - Array of message objects
 */
export const getConversationMessages = (conversationId) => {
  try {
    const messagesKey = `stellar_messages_${conversationId}`;
    const stored = localStorage.getItem(messagesKey) || '[]';
    return JSON.parse(stored);
  } catch (error) {
    console.error('Error getting conversation messages:', error);
    return [];
  }
};

/**
 * Mark all messages in a conversation as read for a user
 * @param {string} conversationId - ID of the conversation
 * @param {string} userEmail - Email of the user
 * @returns {Object} - Result of the operation
 */
export const markConversationAsRead = (conversationId, userEmail) => {
  try {
    const messagesKey = `stellar_messages_${conversationId}`;
    const stored = localStorage.getItem(messagesKey) || '[]';
    const messages = JSON.parse(stored);

    // Nothing to mark — skip the writes (this runs on every chat refresh)
    if (!messages.some(msg => !msg.read && msg.sender !== userEmail)) {
      return { success: true, changed: false };
    }

    const updatedMessages = messages.map(msg => ({
      ...msg,
      read: msg.sender !== userEmail ? true : msg.read
    }));

    localStorage.setItem(messagesKey, JSON.stringify(updatedMessages));

    // Update unread count in conversation
    const conversationsStored = localStorage.getItem('stellar_conversations') || '{}';
    const conversations = JSON.parse(conversationsStored);

    if (conversations[conversationId]) {
      conversations[conversationId].unreadCount = 0;
      localStorage.setItem('stellar_conversations', JSON.stringify(conversations));
    }

    return { success: true, changed: true };
  } catch (error) {
    console.error('Error marking conversation as read:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Archive a conversation, or bring it back to the inbox
 * @param {string} conversationId - ID of the conversation
 * @param {boolean} archived - true to archive, false to move back to the inbox
 * @returns {Object} - Result of the operation
 */
export const setConversationArchived = (conversationId, archived) => {
  try {
    const conversationsStored = localStorage.getItem('stellar_conversations') || '{}';
    const conversations = JSON.parse(conversationsStored);

    if (conversations[conversationId]) {
      conversations[conversationId].archived = Boolean(archived);
      localStorage.setItem('stellar_conversations', JSON.stringify(conversations));
      return { success: true };
    }

    return { success: false, error: 'Conversation not found' };
  } catch (error) {
    console.error('Error archiving conversation:', error);
    return { success: false, error: error.message };
  }
};

/** Archive a conversation (it leaves the inbox and stops counting as unread) */
export const archiveConversation = (conversationId) => setConversationArchived(conversationId, true);

/** Move an archived conversation back to the inbox */
export const unarchiveConversation = (conversationId) => setConversationArchived(conversationId, false);

/**
 * Delete a conversation and all its messages
 * @param {string} conversationId - ID of the conversation
 * @returns {Object} - Result of the operation
 */
export const deleteConversation = (conversationId) => {
  try {
    // Delete conversation
    const conversationsStored = localStorage.getItem('stellar_conversations') || '{}';
    const conversations = JSON.parse(conversationsStored);
    delete conversations[conversationId];
    localStorage.setItem('stellar_conversations', JSON.stringify(conversations));

    // Delete messages
    const messagesKey = `stellar_messages_${conversationId}`;
    localStorage.removeItem(messagesKey);

    return { success: true };
  } catch (error) {
    console.error('Error deleting conversation:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get unread message count for a user across all conversations
 * @param {string} userEmail - Email of the user
 * @returns {number} - Total unread message count
 */
export const getTotalUnreadCount = (userEmail) => {
  try {
    // Archived conversations are out of the inbox, so they don't count:
    // the badge in the menu always matches the inbox's Unread tab
    const conversations = getUserConversations(userEmail).filter(conv => !conv.archived);
    return conversations.reduce((total, conv) => {
      // Count unread messages where the user is not the sender
      const messages = getConversationMessages(conv.id);
      const unreadCount = messages.filter(msg =>
        !msg.read && msg.sender !== userEmail
      ).length;
      return total + unreadCount;
    }, 0);
  } catch (error) {
    console.error('Error getting total unread count:', error);
    return 0;
  }
};

/**
 * Initialize a demo conversation for testing
 * This can be called to set up a sample conversation between a teacher and parent
 */
export const initializeDemoConversation = () => {
  try {
    // Get all users
    const usersStored = localStorage.getItem('stellar_users') || '{}';
    const users = JSON.parse(usersStored);

    // Find a teacher and a parent
    const teacher = Object.entries(users).find(([_, user]) => user.role === 'teacher');
    const parent = Object.entries(users).find(([_, user]) => user.role === 'parent');

    if (teacher && parent) {
      const result = createConversation(teacher[0], parent[0], 'Demo Student');

      if (result.success && !result.existing) {
        // Send a welcome message from the teacher
        sendMessage(
          result.conversationId,
          teacher[0],
          'Hello! Welcome to the Teacher-Parent Communication platform. Feel free to reach out if you have any questions about your child\'s progress.'
        );

        console.log('Demo conversation initialized successfully');
        return { success: true, conversationId: result.conversationId };
      }
    }

    return { success: false, error: 'Could not find teacher and parent users' };
  } catch (error) {
    console.error('Error initializing demo conversation:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Up to two initials for an avatar ("Sara Ahmed" -> "SA")
 * @param {string} name - Display name (or email as a fallback)
 * @returns {string} - Initials, or "?" when there is no name
 */
export const getInitials = (name) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  // Arabic letters join, so two initials read as a word ("ليلى العتيبي" -> "لا",
  // which means "no"). An Arabic name shows its first letter only.
  if (/[\u0600-\u06FF]/.test(first)) return first;
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
};
