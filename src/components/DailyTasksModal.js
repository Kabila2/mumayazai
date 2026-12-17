import React, { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { getDailyTasks, updateTaskProgress } from "../utils/learningUtils";
import { getTotalPoints } from "../utils/leaderboardUtils";
import { getDailyActivity } from "../utils/pointsUtils";
import { getStreak } from "../utils/streakUtils";
import { getLearningMinutesToday } from "../utils/learningTime";
import { playClickSound, playSuccessSound } from "../utils/soundEffects";
import { ListChecks, X, Circle, RotateCcw } from "lucide-react";
import StarMark from "./StarMark";
import "./DailyTasksModal.css";

/**
 * The words for each task, in both languages. The task data only carries an
 * English description, which used to show in the Arabic interface.
 */
const TASK_TEXT = {
  daily_login: {
    en: ["Say hello", "Open Stellar today"],
    ar: ["قل مرحبًا", "افتح مميّز اليوم"]
  },
  lesson_complete: {
    en: ["One activity", "Finish any lesson, game or quiz"],
    ar: ["نشاط واحد", "أنهِ أي درس أو لعبة أو اختبار"]
  },
  chat_messages: {
    en: ["Chat practice", "Send 10 messages to your AI tutor"],
    ar: ["تدرّب على المحادثة", "أرسل 10 رسائل إلى مساعدك الذكي"]
  },
  time_spent: {
    en: ["Study time", "Spend 30 minutes on lessons and games"],
    ar: ["وقت الدراسة", "اقضِ 30 دقيقة في الدروس والألعاب"]
  },
  streak_maintain: {
    en: ["Three days in a row", "Learn on 3 days in a row"],
    ar: ["ثلاثة أيام متتالية", "تعلّم 3 أيام متتالية"]
  }
};

/**
 * How far each task really is, from the data the rest of the app keeps.
 *
 * These tasks used to have nothing feeding them: apart from the login claim,
 * every one sat at zero forever. Now "one activity" reads today's goal count,
 * "three days" reads the streak, and "study time" reads the minutes counted
 * on the learning screens. Chat messages are counted by the chat screen
 * itself (stored on the task).
 */
const liveProgress = (task, email) => {
  const target = task.target || 1;
  switch (task.id) {
    case "daily_login":
      return target; // signed in and looking at this list
    case "lesson_complete":
      return Math.min(target, getDailyActivity(email).count || 0);
    case "streak_maintain":
      return Math.min(target, getStreak(email).currentStreak || 0);
    case "time_spent":
      return Math.min(target, getLearningMinutesToday(email));
    default:
      return Math.min(target, task.progress || 0);
  }
};

export default function DailyTasksModal({ isOpen, onClose, userEmail, language }) {
  const [dailyTasks, setDailyTasks] = useState(null);
  const [totalPoints, setTotalPoints] = useState(0);
  const [justClaimed, setJustClaimed] = useState(null);
  const closeRef = useRef(null);
  const modalRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const en = language !== "ar";

  const loadTasks = () => {
    setDailyTasks(getDailyTasks(userEmail));
    setTotalPoints(getTotalPoints(userEmail));
  };

  useEffect(() => {
    if (isOpen && userEmail) loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, userEmail]);

  // Dialog keyboard: focus in, Escape out, Tab kept inside, focus back after.
  useEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    const raf = requestAnimationFrame(() => closeRef.current?.focus());
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !modalRef.current) return;
      const focusable = [...modalRef.current.querySelectorAll("button:not([disabled])")];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      if (opener && typeof opener.focus === "function" && document.contains(opener)) opener.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!justClaimed) return undefined;
    const timer = setTimeout(() => setJustClaimed(null), 2500);
    return () => clearTimeout(timer);
  }, [justClaimed]);

  // Claiming is the learner's own tap: the reward is collected, not dropped
  // on them. The stored progress is topped up to the live figure, which
  // completes the task and pays its points through the one points path.
  const claim = (task) => {
    const target = task.target || 1;
    const live = liveProgress(task, userEmail);
    if (live < target) return;
    playClickSound();
    const result = updateTaskProgress(userEmail, task.id, Math.max(1, target - (task.progress || 0)));
    if (result.success && result.completed) {
      playSuccessSound();
      setJustClaimed(task.id);
    }
    loadTasks();
  };

  if (!isOpen || !dailyTasks) return null;

  const tasks = Object.values(dailyTasks.tasks);
  const completedCount = tasks.filter((task) => task.completed).length;
  const totalTasks = tasks.length;
  const completionPercentage = totalTasks ? (completedCount / totalTasks) * 100 : 0;
  const pointsToday = tasks.filter((task) => task.completed).reduce((sum, task) => sum + (task.points || 0), 0);
  const text = (task) => (TASK_TEXT[task.id] || {})[en ? "en" : "ar"] || [en ? task.nameEn : task.nameAr, task.description];

  return (
    <div className="daily-tasks-overlay" onClick={onClose}>
      <motion.div
        ref={modalRef}
        className="daily-tasks-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-tasks-title"
        dir={en ? "ltr" : "rtl"}
        lang={en ? "en" : "ar"}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="tasks-header">
          <div className="header-content">
            <h2 id="daily-tasks-title">
              <ListChecks size={20} strokeWidth={1.75} aria-hidden="true" />
              {en ? "Daily tasks" : "المهام اليومية"}
            </h2>
            <div className="points-display">
              <div className="total-points">
                <span className="points-value">{totalPoints.toLocaleString(en ? "en" : "ar-u-nu-latn")}</span>
                <span className="points-label">{en ? "Total points" : "مجموع النقاط"}</span>
              </div>
              <div className="daily-points">
                <span className="points-value"><bdi dir="ltr">+{pointsToday}</bdi></span>
                <span className="points-label">{en ? "From tasks today" : "من مهام اليوم"}</span>
              </div>
            </div>
          </div>
          <button type="button" ref={closeRef} className="tasks-close" onClick={onClose} aria-label={en ? "Close" : "إغلاق"}>
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="progress-section">
          <div className="progress-header">
            <h3>{en ? "Today's progress" : "تقدّم اليوم"}</h3>
            <span className="progress-text">
              {completedCount}/{totalTasks} {en ? "done" : "منجزة"}
            </span>
          </div>
          <div
            className="progress-bar-container"
            role="progressbar"
            aria-label={en ? "Tasks done today" : "المهام المنجزة اليوم"}
            aria-valuemin={0}
            aria-valuemax={totalTasks}
            aria-valuenow={completedCount}
          >
            <div className="progress-bar" style={{ width: `${completionPercentage}%` }} />
          </div>
          {completionPercentage === 100 && (
            <div className="completion-badge">
              <StarMark size={16} />
              {en ? "All tasks done for today" : "أنجزت كل مهام اليوم"}
            </div>
          )}
        </div>

        <ul className="tasks-list">
          {tasks.map((task, index) => {
            const target = task.target || 1;
            const progress = task.completed ? target : liveProgress(task, userEmail);
            const ready = !task.completed && progress >= target;
            const [title, description] = text(task);
            return (
              <motion.li
                key={task.id}
                className={`task-item ${task.completed ? "completed" : ""} ${justClaimed === task.id ? "just-completed" : ""} ${ready ? "is-ready" : ""}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.04, 0.24), duration: 0.24 }}
              >
                <div className="task-icon" aria-hidden="true">
                  {task.completed
                    ? <StarMark size={18} />
                    : <Circle size={18} strokeWidth={1.75} />}
                </div>

                <div className="task-content">
                  <div className="task-title">{title}</div>
                  <div className="task-description">{description}</div>

                  {target > 1 && !task.completed && (
                    <div className="task-progress">
                      <div className="progress-info">
                        <span><bdi dir="ltr">{progress}/{target}</bdi></span>
                        <div className="mini-progress-bar" aria-hidden="true">
                          <div
                            className="mini-progress-fill"
                            style={{ width: `${Math.min(100, (progress / target) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  {task.completed && task.completedAt && (
                    <div className="completion-time">
                      {en ? "Done at" : "أُنجزت عند"}{" "}
                      {new Date(task.completedAt).toLocaleTimeString(en ? "en-GB" : "ar-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  )}
                </div>

                <div className="task-reward">
                  <div className="points-badge">
                    <bdi dir="ltr">+{task.points}</bdi>
                  </div>

                  {ready && (
                    <button
                      type="button"
                      className="complete-task-btn"
                      onClick={() => claim(task)}
                      aria-label={en ? `Collect ${task.points} points for ${title}` : `استلم ${task.points} نقطة من ${title}`}
                    >
                      {en ? "Collect" : "استلم"}
                    </button>
                  )}
                </div>
              </motion.li>
            );
          })}
        </ul>

        <div className="tasks-footer">
          <div className="next-reset">
            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
            {en ? "New tasks every day at midnight" : "مهام جديدة كل يوم عند منتصف الليل"}
          </div>
          <div className="tips">
            {en
              ? "When a task is done, tap Collect to add its points"
              : "عندما تنتهي مهمة، اضغط «استلم» لإضافة نقاطها"}
          </div>
        </div>

        {/* Announces a collected task without moving focus. */}
        <p className="sr-only" role="status" aria-live="polite">
          {justClaimed ? (en ? "Points collected" : "تم استلام النقاط") : ""}
        </p>
      </motion.div>
    </div>
  );
}
