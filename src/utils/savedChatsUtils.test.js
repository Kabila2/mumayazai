import {
  getSavedChats,
  importSavedChats,
  normalizeImportedChat,
  searchSavedChats,
  saveChat
} from './savedChatsUtils';
import { getSavedVoiceChats, importSavedVoiceChats } from './savedVoiceChatsUtils';

const conversation = [
  { sender: 'gpt', text: 'Hello', id: 1 },
  { sender: 'user', text: 'What is alif?', id: 2 },
  { sender: 'gpt', text: 'Alif (ا) is the first letter.', id: 3 }
];

beforeEach(() => {
  localStorage.clear();
});

describe('importSavedChats', () => {
  it('imports a valid export file and counts only new chats', () => {
    const file = JSON.stringify({ version: '1.0', chats: [{ title: 'Letters', messages: conversation, tags: ['alif'], createdAt: '2026-12-01T10:00:00.000Z' }] });
    expect(importSavedChats(file)).toMatchObject({ success: true, imported: 1 });
    // The same file again adds nothing
    expect(importSavedChats(file)).toMatchObject({ success: true, imported: 0 });
    expect(getSavedChats()).toHaveLength(1);
  });

  it('rejects a file that is not JSON or has no conversations, without touching the list', () => {
    saveChat(conversation, 'Mine');
    expect(importSavedChats('not json')).toEqual({ success: false, error: 'not-json' });
    expect(importSavedChats(JSON.stringify({ hello: 1 }))).toEqual({ success: false, error: 'no-chats' });
    expect(importSavedChats(JSON.stringify({ chats: [{ foo: 1 }, null, 'x'] }))).toEqual({ success: false, error: 'no-chats' });
    expect(getSavedChats().map((c) => c.title)).toEqual(['Mine']);
  });

  it('repairs chats with missing fields so the list and search cannot crash', () => {
    const file = JSON.stringify({ chats: [{ messages: [{ sender: 'user', text: 'Teach me ba' }, { text: 'Ba is ب' }] }] });
    expect(importSavedChats(file)).toMatchObject({ success: true, imported: 1 });
    const [chat] = getSavedChats();
    expect(chat.title).toBe('Teach me ba');
    expect(chat.tags).toEqual([]);
    expect(chat.messages.map((m) => m.sender)).toEqual(['user', 'gpt']);
    expect(() => searchSavedChats('ba')).not.toThrow();
    expect(searchSavedChats('ba')).toHaveLength(1);
  });

  it('survives a damaged stored list', () => {
    localStorage.setItem('stellar_saved_chats', JSON.stringify([{ id: 'x' }, null, 5]));
    const chats = getSavedChats();
    expect(chats).toHaveLength(1); // null and 5 are not chats
    expect(chats[0]).toMatchObject({ title: '', tags: [], messages: [], summary: '' });
    localStorage.setItem('stellar_saved_chats', '{"not":"a list"}');
    expect(getSavedChats()).toEqual([]);
  });
});

describe('importSavedVoiceChats', () => {
  it('reads a voice export into the voice list, not the text list', () => {
    const file = JSON.stringify({ voiceChats: [{ title: 'Voice', messages: conversation, createdAt: '2026-12-02T10:00:00.000Z' }] });
    expect(importSavedVoiceChats(file)).toMatchObject({ success: true, imported: 1 });
    expect(getSavedVoiceChats()).toHaveLength(1);
    expect(getSavedVoiceChats()[0].type).toBe('voice');
    expect(getSavedVoiceChats()[0].messages[0].sender).toBe('assistant');
    expect(getSavedChats()).toHaveLength(0);
  });
});

describe('normalizeImportedChat', () => {
  it('drops empty messages and caps tags', () => {
    const chat = normalizeImportedChat({
      title: '  Hi  ',
      messages: [{ sender: 'user', text: '  ' }, { sender: 'user', text: 'ok' }],
      tags: ['a', 'a', 7, ' b ']
    });
    expect(chat.title).toBe('Hi');
    expect(chat.messages).toHaveLength(1);
    expect(chat.tags).toEqual(['a', 'b']);
  });
});
