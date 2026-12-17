import { pathLength, onGuideShare, judgeTrace, MIN_INK, ON_GUIDE_PASS } from './handwritingScore';

/** A width × height RGBA buffer with the given rectangle filled. */
const maskWith = (width, height, rect) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      data[(y * width + x) * 4 + 3] = 255;
    }
  }
  return data;
};

describe('pathLength', () => {
  it('adds up the segments', () => {
    expect(pathLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }])).toBe(11);
  });
  it('is 0 for a dot or nothing', () => {
    expect(pathLength([{ x: 1, y: 1 }])).toBe(0);
    expect(pathLength([])).toBe(0);
  });
});

describe('onGuideShare', () => {
  const mask = maskWith(100, 100, { x: 40, y: 0, w: 20, h: 100 });

  it('counts the share of points on the guide', () => {
    const points = [{ x: 50, y: 10 }, { x: 45, y: 50 }, { x: 5, y: 50 }, { x: 95, y: 95 }];
    expect(onGuideShare(points, mask, 100, 100)).toBe(0.5);
  });

  it('treats points off the sheet as misses', () => {
    expect(onGuideShare([{ x: -5, y: 10 }, { x: 50, y: 150 }], mask, 100, 100)).toBe(0);
  });

  it('returns null when there is nothing to judge', () => {
    expect(onGuideShare([], mask, 100, 100)).toBeNull();
    expect(onGuideShare([{ x: 50, y: 50 }], null, 100, 100)).toBeNull();
  });
});

describe('judgeTrace', () => {
  it('asks for some ink before anything counts', () => {
    expect(judgeTrace({ inkLength: 0, onGuide: null, guided: true })).toBe('too-little');
    expect(judgeTrace({ inkLength: MIN_INK - 1, onGuide: 1, guided: true })).toBe('too-little');
  });

  it('asks a guided trace to follow the letter, leniently', () => {
    expect(judgeTrace({ inkLength: MIN_INK, onGuide: ON_GUIDE_PASS - 0.01, guided: true })).toBe('off-guide');
    expect(judgeTrace({ inkLength: MIN_INK, onGuide: ON_GUIDE_PASS, guided: true })).toBe('ok');
  });

  it('does not judge position when no guide is shown (writing from memory)', () => {
    expect(judgeTrace({ inkLength: MIN_INK, onGuide: 0, guided: false })).toBe('ok');
  });

  it('passes when the mask could not be built', () => {
    expect(judgeTrace({ inkLength: MIN_INK, onGuide: null, guided: true })).toBe('ok');
  });
});
