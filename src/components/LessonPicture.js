import React, { useLayoutEffect, useRef, useState } from 'react';
import './LessonPicture.css';

/**
 * The picture on a lesson page (a word, a sentence, a story page).
 *
 * The photos are remote Unsplash URLs. On a slow connection the frame used to
 * sit as an empty grey box, and on a dead link it showed a broken-image icon
 * with alt text — neither of which tells a child anything. This draws the
 * lesson's own exercise-book paper with the word's picture (an emoji that IS
 * the learning content) and the Arabic word while the photo loads, keeps it if
 * the photo never arrives, and lets the photo settle in on top once it does.
 *
 * The paper picks up the module's `--lesson-paper` / `--lesson-rule` /
 * `--lesson-ink` variables, so it is violet in the alphabet, green in words,
 * sky in sentences and teal in stories without any per-module code.
 */
const LessonPicture = ({ src, alt = '', emoji, caption, className = '', loading = 'eager' }) => {
  // Status is stored with the src it belongs to, so moving to the next word
  // starts at "loading" on the very first render — no flash of the previous
  // photo's state.
  const [status, setStatus] = useState({ src, value: src ? 'loading' : 'failed' });
  const imgRef = useRef(null);
  const current = !src ? 'failed' : status.src === src ? status.value : 'loading';

  // A cached image can finish before React attaches onLoad.
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setStatus({ src, value: 'loaded' });
    }
  }, [src]);

  const showPaper = current !== 'loaded';

  return (
    <div className={`lesson-picture is-${current} ${className}`.trim()}>
      {showPaper && (
        <div
          className="lesson-picture-paper"
          // While the photo loads it carries the description; once the photo
          // has failed, the paper IS the picture, so it takes the label.
          role={current === 'failed' ? 'img' : undefined}
          aria-label={current === 'failed' ? alt : undefined}
          aria-hidden={current === 'failed' ? undefined : 'true'}
        >
          {emoji && <span className="lesson-picture-emoji" aria-hidden="true">{emoji}</span>}
          {caption && (
            <span className="lesson-picture-caption mz-arabic-display" lang="ar" aria-hidden="true">
              {caption}
            </span>
          )}
        </div>
      )}
      {src && current !== 'failed' && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className="lesson-picture-img"
          loading={loading}
          decoding="async"
          onLoad={() => setStatus({ src, value: 'loaded' })}
          onError={() => setStatus({ src, value: 'failed' })}
        />
      )}
    </div>
  );
};

export default LessonPicture;
