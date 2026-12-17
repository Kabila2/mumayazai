/**
 * Deciding whether a letter was actually traced.
 *
 * "I traced it" used to award points for an empty sheet: pressing the button
 * was the whole exercise. These checks are deliberately lenient — the
 * learners include children with motor difficulties, and a wobbly line that
 * follows the letter is a success — but they ask for two things:
 *
 *   1. some ink (MIN_INK canvas units of line, about a third of the letter),
 *   2. when a guide letter is shown, that a fair share of the line sits on or
 *      near it (ON_GUIDE_PASS), rather than a scribble in a corner.
 *
 * The "near" part comes from the mask: the guide glyph is drawn thick (see
 * GUIDE_MASK_STROKE) so a line a finger-width off the letter still counts.
 */

export const MIN_INK = 140;
export const ON_GUIDE_PASS = 0.4;
export const GUIDE_MASK_STROKE = 44;

/** Length of a polyline [{x,y}, ...]. */
export const pathLength = (points) => {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    total += Math.sqrt(dx * dx + dy * dy);
  }
  return total;
};

/**
 * Share (0–1) of the sampled points that fall on the mask. `mask` is RGBA
 * pixel data (ImageData.data) of a width × height canvas; a pixel counts when
 * its alpha is non-zero. Returns null when there is nothing to judge.
 */
export const onGuideShare = (points, mask, width, height) => {
  if (!mask || !points || points.length === 0) return null;
  let hits = 0;
  points.forEach(({ x, y }) => {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= width || py >= height) return;
    if (mask[(py * width + px) * 4 + 3] > 0) hits += 1;
  });
  return hits / points.length;
};

/**
 * 'ok' | 'too-little' | 'off-guide'.
 * `guided` is true when the learner can see the guide letter.
 */
export const judgeTrace = ({ inkLength, onGuide, guided }) => {
  if (!inkLength || inkLength < MIN_INK) return 'too-little';
  if (guided && onGuide !== null && onGuide !== undefined && onGuide < ON_GUIDE_PASS) return 'off-guide';
  return 'ok';
};
