import { chatHtml, chatPlainText } from './chatFormatting';

// Each line comes back as its own direction-aware block
const line = (html) => `<div dir="auto">${html}</div>`;
const MARKER = (m) => `<span class="mz-marker" style="display: inline-block; margin-inline-end: 8px;">${m}</span>`;

describe('chatHtml', () => {
  it('turns bold and headings into tags instead of leaving asterisks', () => {
    expect(chatHtml('**Hello** there')).toBe(line('<strong>Hello</strong> there'));
    expect(chatHtml('### Greetings')).toBe(line('<strong>Greetings</strong>'));
    expect(chatHtml('**Hello** there')).not.toContain('*');
  });

  it('renders markdown and unicode bullets the same way', () => {
    const star = chatHtml('* one\n- two\n• three');
    expect(star.match(/•/g)).toHaveLength(3);
    expect(star).not.toContain('*');
    expect(star).not.toContain('- two');
  });

  it('drops horizontal rules and stray asterisks', () => {
    expect(chatHtml('a\n***\nb')).toBe(line('a') + line('b'));
    expect(chatHtml('odd *** marks ** here')).toBe(line('odd  marks  here'));
  });

  it('keeps italics but leaves arithmetic alone', () => {
    expect(chatHtml('say *marhaba* now')).toBe(line('say <em>marhaba</em> now'));
    expect(chatHtml('2 * 3 = 6')).toBe(line('2  3 = 6'));
  });

  it('collapses blank lines and escapes html', () => {
    expect(chatHtml('a\n\n\n\nb')).toBe(line('a') + '<br/>' + line('b'));
    expect(chatHtml('<img onerror=1>')).toBe(line('&lt;img onerror=1&gt;'));
  });

  it('handles Arabic text with bold', () => {
    expect(chatHtml('• **مرحبا** means hello')).toBe(
      line(`${MARKER('•')}<strong>مرحبا</strong> means hello`)
    );
  });

  it('gives every line its own direction, so mixed English and Arabic lines read correctly', () => {
    const html = chatHtml('Ba is the second letter.\nباب means door.');
    expect(html).toBe(line('Ba is the second letter.') + line('باب means door.'));
    // A logical margin, never a physical one that is wrong in Arabic
    expect(chatHtml('1. one')).toContain('margin-inline-end');
    expect(chatHtml('1. one')).not.toContain('margin-right');
  });

  it('returns an empty string for empty input', () => {
    expect(chatHtml('')).toBe('');
    expect(chatHtml(null)).toBe('');
    expect(chatHtml('\n\n')).toBe('');
  });
});

describe('chatPlainText', () => {
  it('strips every marker for speech', () => {
    expect(chatPlainText('### Hi\n* **one**\n---\n> two')).toBe('Hi\n• one\ntwo');
  });
});
