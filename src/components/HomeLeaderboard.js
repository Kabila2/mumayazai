import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  getLeaderboardData,
  getPointsStanding,
  POINTS_CHANGED_EVENT
} from '../utils/leaderboardUtils';
import { getInitials } from '../utils/conversationUtils';
import { arCount } from '../utils/arabicCounts';
import StarMark from './StarMark';
import './HomeLeaderboard.css';

/**
 * The leaderboard, on the home page.
 *
 * It used to be reachable only from inside the Explore modal (and a second,
 * unrelated `Leaderboard` modal in the platform was wired to a `showLeaderboard`
 * flag nothing ever set, so it was dead code). Two clicks deep behind a modal
 * is no place for the one screen that answers "am I doing well?", so it lives
 * on the home page now.
 *
 * It is deliberately SMALL: a top five and the learner's own row. The home
 * page is already the busiest screen in the app, and a full eight-tab
 * leaderboard there would be exactly the overload this pass is trying to undo.
 * There is no "See all": the top five is the whole board.
 */
const VISIBLE_ROWS = 5;

/**
 * Ranks with ties shared ("1, 2, 2, 4"): two learners on the same points are
 * level, and showing one of them a place lower for no reason reads as unfair.
 * `rows` must already be sorted highest first.
 */
export const rankRows = (rows) =>
  rows.map((row, index) => ({
    ...row,
    rank: 1 + rows.slice(0, index).filter((other) => other.totalPoints > row.totalPoints).length
  }));

/**
 * The name to show: the account's current name, so a rename in Profile
 * settings shows here at once. The leaderboard stats keep a copy of the name
 * from when they were created, which is only the fallback.
 */
const readNames = () => {
  try {
    const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
    return Object.fromEntries(
      Object.entries(users).map(([email, user]) => [email.toLowerCase(), user?.name])
    );
  } catch (error) {
    return {};
  }
};

const ORDINALS_EN = ['1st', '2nd', '3rd'];
const ordinalEn = (n) => ORDINALS_EN[n - 1] || `${n}th`;

const HomeLeaderboard = ({ userEmail, language = 'en' }) => {
  const [rows, setRows] = useState([]);
  const [standing, setStanding] = useState({ rank: null, total: 0, points: 0 });

  const tr = (en, ar) => (language === 'ar' ? ar : en);

  const load = useCallback(() => {
    const data = getLeaderboardData();
    const names = readNames();
    // A student with 0 points is left out, so a new class starts with an
    // empty board and a message, not a list of zeros
    const top = (data.topPointsTotal || [])
      .filter((user) => user.totalPoints > 0)
      .map((user) => ({ ...user, name: names[user.email?.toLowerCase()] || user.name }));
    setRows(rankRows(top).slice(0, VISIBLE_ROWS)); // the home page shows the top five
    setStanding(getPointsStanding(userEmail)); // the learner's own rank
  }, [userEmail]);

  useEffect(() => {
    load();
    // Listen for the "points changed" event, so the board redraws as soon as
    // points are earned while the home page is open. A rename in Profile
    // settings fires `userDataUpdated`. Both listeners go when the page closes.
    window.addEventListener(POINTS_CHANGED_EVENT, load);
    window.addEventListener('userDataUpdated', load);
    return () => {
      window.removeEventListener(POINTS_CHANGED_EVENT, load);
      window.removeEventListener('userDataUpdated', load);
    };
  }, [load]);

  const isMe = (email) => userEmail && email?.toLowerCase() === userEmail.toLowerCase();
  const myRow = rows.find((row) => isMe(row.email));

  // The one line under the board: where the learner stands and the next small
  // step, in points, rather than "you are behind".
  const nextStep = (() => {
    if (!myRow) return null;
    const ahead = rows.filter((row) => row.totalPoints > myRow.totalPoints);
    if (!ahead.length) {
      const shared = rows.some((row) => !isMe(row.email) && row.totalPoints === myRow.totalPoints);
      return shared
        ? tr('You share first place. One more activity puts you ahead', 'أنت تتشارك المركز الأول. نشاط واحد آخر يضعك في المقدمة')
        : tr('You are in first place. Keep learning to stay there', 'أنت في المركز الأول. واصل التعلّم لتبقى فيه');
    }
    // The nearest learner above: the smallest gap to close.
    const target = ahead[ahead.length - 1];
    const gap = target.totalPoints - myRow.totalPoints + 1;
    return tr(
      `${gap} more ${gap === 1 ? 'point' : 'points'} to move up to ${ordinalEn(target.rank)} place`,
      `اجمع ${arCount(gap, 'point')} لتصعد إلى المركز ${target.rank}`
    );
  })();

  return (
    <motion.section
      className="home-leaderboard"
      aria-labelledby="home-leaderboard-title"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="home-leaderboard-header">
        <h3 className="home-leaderboard-title" id="home-leaderboard-title">
          {tr('Leaderboard', 'لوحة المتصدرين')}
        </h3>
      </header>

      {rows.length === 0 ? (
        // An empty board is a starting line, not a blank card: three still
        // steps with the first one waiting for this learner's star.
        <div className="home-leaderboard-empty">
          <div className="home-leaderboard-podium" aria-hidden="true">
            <span className="hlp-step hlp-step--2" />
            <span className="hlp-step hlp-step--1">
              <StarMark size={22} className="hlp-star" />
            </span>
            <span className="hlp-step hlp-step--3" />
          </div>
          <p className="home-leaderboard-empty-title">
            {tr('First place is free', 'المركز الأول ما زال فارغًا')}
          </p>
          <p className="home-leaderboard-empty-text">
            {tr(
              'Learn a letter or a word to take it',
              'تعلّم حرفًا أو كلمة لتأخذه'
            )}
          </p>
        </div>
      ) : (
        <ol className="home-leaderboard-list">
          {rows.map((user, index) => {
            const me = isMe(user.email);
            const displayName = user.name || user.email?.split('@')[0] || tr('Learner', 'متعلم');
            return (
              <li
                key={user.email || index}
                className={`home-leaderboard-row ${me ? 'is-me' : ''} ${user.rank === 1 ? 'is-first' : ''}`}
              >
                <span className="home-leaderboard-rank">
                  <span className="sr-only">{tr('Place ', 'المركز ')}</span>
                  {user.rank}
                </span>
                <span className="home-leaderboard-avatar" aria-hidden="true">
                  {getInitials(displayName)}
                </span>
                <span className="home-leaderboard-name">
                  <bdi className="home-leaderboard-name-text">{displayName}</bdi>
                  {me && (
                    <span className="home-leaderboard-you">{tr('you', 'أنت')}</span>
                  )}
                </span>
                <span className="home-leaderboard-points">
                  <StarMark size={14} className="home-leaderboard-star" />
                  {user.totalPoints}
                  <span className="sr-only">{tr(' points', ' نقطة')}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* Own standing, when the learner is not already in the visible rows —
          otherwise the board tells everyone outside the top five nothing. */}
      {!myRow && rows.length > 0 && (
        <p className="home-leaderboard-mine">
          {standing.rank && standing.points > 0
            ? tr(
                `You are #${standing.rank} of ${standing.total} with ${standing.points} points`,
                `أنت في المركز ${standing.rank} من ${standing.total}، ولديك ${arCount(standing.points, 'point')}`
              )
            : tr(
                'Finish one activity to join the board',
                'أكمل نشاطًا واحدًا لتنضم إلى اللوحة'
              )}
        </p>
      )}

      {nextStep && <p className="home-leaderboard-mine home-leaderboard-next">{nextStep}</p>}
    </motion.section>
  );
};

export default HomeLeaderboard;
