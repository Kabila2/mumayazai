import {
  createConversation,
  sendMessage,
  getUserConversations,
  getTotalUnreadCount,
  markConversationAsRead,
  archiveConversation,
  unarchiveConversation,
  getInitials
} from './conversationUtils';

const TEACHER = 'teacher@example.com';
const PARENT = 'parent@example.com';

beforeEach(() => {
  localStorage.clear();
});

const conversationWithUnread = (count) => {
  const { conversationId } = createConversation(TEACHER, PARENT);
  for (let i = 0; i < count; i += 1) sendMessage(conversationId, PARENT, `Message ${i}`);
  return conversationId;
};

describe('unread count', () => {
  it('counts messages from the other person only', () => {
    const id = conversationWithUnread(2);
    sendMessage(id, TEACHER, 'My reply');
    expect(getTotalUnreadCount(TEACHER)).toBe(2);
    expect(getTotalUnreadCount(PARENT)).toBe(1);
  });

  it('reports whether marking as read changed anything', () => {
    const id = conversationWithUnread(1);
    expect(markConversationAsRead(id, TEACHER)).toEqual({ success: true, changed: true });
    expect(markConversationAsRead(id, TEACHER)).toEqual({ success: true, changed: false });
    expect(getTotalUnreadCount(TEACHER)).toBe(0);
  });

  it('leaves archived conversations out, so the menu badge matches the inbox', () => {
    const id = conversationWithUnread(3);
    archiveConversation(id);
    expect(getTotalUnreadCount(TEACHER)).toBe(0);
    unarchiveConversation(id);
    expect(getTotalUnreadCount(TEACHER)).toBe(3);
  });
});

describe('archive', () => {
  it('a new message moves an archived conversation back to the inbox', () => {
    const id = conversationWithUnread(0);
    archiveConversation(id);
    expect(getUserConversations(TEACHER)[0].archived).toBe(true);
    sendMessage(id, PARENT, 'Are you there?');
    expect(getUserConversations(TEACHER)[0].archived).toBe(false);
    expect(getTotalUnreadCount(TEACHER)).toBe(1);
  });

  it('re-opening an archived conversation with the same person un-archives it', () => {
    const id = conversationWithUnread(0);
    archiveConversation(id);
    const again = createConversation(TEACHER, PARENT);
    expect(again).toMatchObject({ success: true, conversationId: id, existing: true });
    expect(getUserConversations(TEACHER)[0].archived).toBe(false);
  });

  it('reports a missing conversation', () => {
    expect(archiveConversation('nope')).toMatchObject({ success: false });
  });
});

describe('getInitials', () => {
  it('uses up to two initials for Latin names', () => {
    expect(getInitials('Sara Ahmed')).toBe('SA');
    expect(getInitials('omar')).toBe('O');
    expect(getInitials('')).toBe('?');
  });

  it('uses one letter for Arabic names, since joined letters read as a word', () => {
    expect(getInitials('ليلى العتيبي')).toBe('ل');
    expect(getInitials('سارة')).toBe('س');
  });
});
