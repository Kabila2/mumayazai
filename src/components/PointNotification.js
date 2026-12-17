import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import StarMark from './StarMark';
import './PointNotification.css';
import {
  getPendingNotifications,
  clearNotifications,
  getMilestoneNotification,
  getThresholdNotification,
  getPointDescription
} from '../utils/pointsUtils';
import { POINTS_CHANGED_EVENT } from '../utils/leaderboardUtils';

const PointNotification = ({ userEmail, language = 'en' }) => {
  const [notifications, setNotifications] = useState([]);
  const [milestoneNotification, setMilestoneNotification] = useState(null);
  const [thresholdNotification, setThresholdNotification] = useState(null);

  useEffect(() => {
    if (!userEmail) return;

    const checkNotifications = () => {
      // Check for regular point notifications
      const pending = getPendingNotifications(userEmail);
      if (pending.length > 0) {
        // Group notifications that happened close together
        const groupedNotification = {
          id: Date.now(),
          totalPoints: pending.reduce((sum, n) => sum + n.points, 0),
          activities: pending.map(n => ({
            type: n.pointType,
            points: n.points,
            description: getPointDescription(n.pointType, language)
          })),
          timestamp: Date.now()
        };

        setNotifications(prev => [...prev, groupedNotification]);
        clearNotifications(userEmail);

        // Auto-remove after 4 seconds
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== groupedNotification.id));
        }, 4000);
      }

      // Check for milestone notification
      const milestone = getMilestoneNotification(userEmail);
      if (milestone) {
        setMilestoneNotification(milestone);
        setTimeout(() => setMilestoneNotification(null), 5000);
      }

      // Check for threshold notification
      const threshold = getThresholdNotification(userEmail);
      if (threshold) {
        setThresholdNotification(threshold);
        setTimeout(() => setThresholdNotification(null), 3000);
      }
    };

    // Check immediately
    checkNotifications();

    // Points announce themselves the instant they land (every awardPoints
    // call emits this), so the toast appears right away. The old 500 ms poll
    // ran twice a second for the whole lesson; a slow backstop poll is kept
    // only for writes made from another tab.
    window.addEventListener(POINTS_CHANGED_EVENT, checkNotifications);
    const interval = setInterval(checkNotifications, 4000);

    return () => {
      window.removeEventListener(POINTS_CHANGED_EVENT, checkNotifications);
      clearInterval(interval);
    };
  }, [userEmail, language]);

  const ar = language === 'ar';
  // One short fade and rise for every card. No spin, no wiggle, no particles.
  const enter = {
    initial: { opacity: 0, y: -8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0 },
    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
  };

  return (
    <div className="point-notifications-container" aria-live="polite">
      {/* Regular point notifications */}
      <AnimatePresence mode="popLayout">
        {notifications.map((notification) => (
          <motion.div key={notification.id} className="point-notification" {...enter}>
            <span className="notification-icon" aria-hidden="true">
              <StarMark size={18} />
            </span>
            <div className="notification-content">
              <div className="notification-points">
                <bdi dir="ltr">+{notification.totalPoints}</bdi> {ar ? 'نقطة' : (notification.totalPoints === 1 ? 'point' : 'points')}
              </div>
              <div className="notification-description">
                {notification.activities.length === 1
                  ? notification.activities[0].description
                  : (ar
                      ? `${notification.activities.length} أنشطة`
                      : `${notification.activities.length} activities`)}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Milestone */}
      <AnimatePresence>
        {milestoneNotification && (
          <motion.div className="milestone-notification" {...enter}>
            <span className="milestone-icon" aria-hidden="true">
              <StarMark size={24} />
            </span>
            <div className="milestone-content">
              <div className="milestone-title">
                {ar
                  ? `وصلت إلى ${milestoneNotification.milestone} نقطة`
                  : `You reached ${milestoneNotification.milestone} points`}
              </div>
              <div className="milestone-message">
                {ar ? 'كل نشاط تكمله يضيف إليها' : 'Every activity you finish adds to it'}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Threshold */}
      <AnimatePresence>
        {thresholdNotification && (
          <motion.div className="threshold-notification" {...enter}>
            <span className="threshold-icon" aria-hidden="true">
              <StarMark size={18} />
            </span>
            <div className="threshold-content">
              <div className="threshold-text">{ar ? 'مجموع نقاطك' : 'Total points'}</div>
              <div className="threshold-points">{thresholdNotification.totalPoints}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PointNotification;
