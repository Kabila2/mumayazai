import React from 'react';

/**
 * Stellar's mark: a flat four-point star. Used for the logo and for progress
 * the learner has earned (points, streak, finished lessons) and nowhere else,
 * so the star always means "you did this".
 */
const StarMark = ({ size = 18, className = '', title, style }) => (
  <svg
    className={className}
    style={style}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : 'true'}
    aria-label={title}
  >
    <path d="M12 1.5c.5 0 .9.35 1 .85.85 4.6 2.9 7.15 7.65 8.6.45.15.75.55.75 1.05s-.3.9-.75 1.05c-4.75 1.45-6.8 4-7.65 8.6-.1.5-.5.85-1 .85s-.9-.35-1-.85c-.85-4.6-2.9-7.15-7.65-8.6-.45-.15-.75-.55-.75-1.05s.3-.9.75-1.05C8.1 9.5 10.15 6.95 11 2.35c.1-.5.5-.85 1-.85z" />
  </svg>
);

export default StarMark;
