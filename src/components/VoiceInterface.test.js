import { splitForSpeech } from './VoiceInterface';

describe('splitForSpeech', () => {
  it('keeps short replies in one piece', () => {
    expect(splitForSpeech('Ba is the second letter. It has one dot.')).toEqual([
      'Ba is the second letter. It has one dot.'
    ]);
  });

  it('splits long replies at sentence ends, never above the limit', () => {
    const text = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} is here.`).join(' ');
    const chunks = splitForSpeech(text, 80);
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach((chunk) => {
      expect(chunk.length).toBeLessThanOrEqual(80);
      expect(chunk).toMatch(/\.$/);
    });
    expect(chunks.join(' ')).toBe(text);
  });

  it('cuts a single very long sentence at a space', () => {
    const word = 'letters ';
    const chunks = splitForSpeech(word.repeat(60), 100);
    chunks.forEach((chunk) => {
      expect(chunk.length).toBeLessThanOrEqual(100);
      expect(chunk.startsWith(' ')).toBe(false);
    });
    expect(chunks.join(' ').split(' ').filter(Boolean)).toHaveLength(60);
  });

  it('understands Arabic punctuation', () => {
    const chunks = splitForSpeech('ما هذا الحرف؟ هذا حرف الباء.', 16);
    expect(chunks[0]).toBe('ما هذا الحرف؟');
  });

  it('returns nothing for empty text', () => {
    expect(splitForSpeech('')).toEqual([]);
    expect(splitForSpeech('   ')).toEqual([]);
  });
});
