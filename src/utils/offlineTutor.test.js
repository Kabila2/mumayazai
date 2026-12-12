/**
 * The offline tutor must answer the question the learner asked.
 *
 * These tests were added after an abnormal test (AI service blocked) found
 * two faults. The tutor gave its answer about points to every question,
 * because it searched the formatting rules at the end of the prompt and not
 * the question at the start. Once that was fixed, a second fault showed:
 * any question starting with "How" was answered as "how are you?". The
 * tests keep both faults from coming back.
 */
import { askAI } from './aiClient';

// The same rules the chat screen adds after every question. They contain the
// word "point", which is what used to trigger the wrong answer.
const RULES =
  '\n\nIMPORTANT FORMATTING: Reply in plain text only. Do NOT use Markdown: ' +
  'no asterisks, no **bold**, no # headings, no --- lines, no backticks. ' +
  'Put each main point on its own line starting with • and keep every point short and clear.';

const HISTORY =
  '\n\nConversation History:\nHuman: hello\nAssistant: Hello!\n\nCurrent Request:\n' +
  '\n\nIMPORTANT MEMORY CONTEXT: You have access to our full conversation history above.';

beforeEach(() => {
  // Stand-in for the online AI: it fails at once, like a device with no
  // connection, so askAI has to fall back to the offline tutor
  window.puter = { ai: { chat: () => Promise.reject(new Error('no connection')) } };
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  delete window.puter;
  jest.restoreAllMocks();
});

describe('when the AI service cannot be reached', () => {
  it('still gives a reply, and says that it came from the offline tutor', async () => {
    const reply = await askAI('How do I say water in Arabic?' + RULES);
    expect(reply.offline).toBe(true);
    expect(reply.text.length).toBeGreaterThan(0);
  });

  it('answers the question that was asked, not the formatting rules', async () => {
    const reply = await askAI('How do I say water in Arabic?' + RULES);
    expect(reply.text).toContain('مَاء');
    expect(reply.text).not.toMatch(/earn points/i);
  });

  it('finds the question when the conversation history is attached as well', async () => {
    const reply = await askAI('Tell me a colour in Arabic' + HISTORY + RULES);
    expect(reply.text).toMatch(/أَحْمَر/);
  });

  it('answers about points only when the learner asks about points', async () => {
    const reply = await askAI('How do I earn a point?' + RULES);
    expect(reply.text).toMatch(/earn points/i);
  });

  it('does not treat every question that starts with "How" as "how are you?"', async () => {
    const reply = await askAI('How do I say yellow in Arabic?' + RULES);
    expect(reply.text).not.toContain('كَيْفَ حَالُك');
  });

  it('still answers a whole phrase from the lessons', async () => {
    const reply = await askAI('How do I say how are you in Arabic?' + RULES);
    expect(reply.text).toContain('كَيْفَ حَالُك');
  });

  it('says it is offline when the question is outside the lessons', async () => {
    const reply = await askAI('Who won the football match?' + RULES);
    expect(reply.text).toMatch(/offline/i);
  });

  it('sets out every reply as bullet points', async () => {
    const reply = await askAI('How do I say water in Arabic?' + RULES);
    reply.text.split('\n').forEach((line) => expect(line.startsWith('• ')).toBe(true));
  });
});

describe('boundary: the shortest and the emptiest questions', () => {
  it('handles a one-character question without an error', async () => {
    const reply = await askAI('a' + RULES);
    expect(reply.text).toMatch(/offline/i);
  });

  it('handles an empty prompt without an error', async () => {
    const reply = await askAI('');
    expect(reply.offline).toBe(true);
  });
});
