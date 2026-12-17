// src/utils/improvementAnalysisUtils.js - What a parent should know and do next
//
// Two sources feed it:
//   childStats  getChildStatistics() — time with the AI tutor, per day
//   learning    getLearnerSnapshot() — lessons, tests, streak and badges
// The tutor is one part of Stellar; most learning happens in the lessons and
// tests. So the lessons lead, and the tutor-only signals are only raised for a
// child who actually uses the tutor (a child who learns every day from the
// lessons is not "inactive" because they never opened the chat).
//
// Every function takes the interface language ('en' | 'ar') and returns text
// in it: sentence case, no exclamation marks, Arabic punctuation in Arabic.

import { TOPIC_NAMES, testsAreHard, getLearnerStatus } from './learnerSnapshot';

const L = (language) => (language === 'ar' ? 'ar' : 'en');

// Isolate numbers with % inside Arabic text so they read "50%" and not "%50"
const pct = (n) => `⁦${n}%⁩`;

const arDays = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? `${n} أيام` : `${n} يومًا`);
const arMinutes = (n) => (n === 1 ? 'دقيقة واحدة' : n === 2 ? 'دقيقتان' : n <= 10 ? `${n} دقائق` : `${n} دقيقة`);

const topicName = (id, language) => TOPIC_NAMES[L(language)][id] || id;

const sumTime = (days) => days.reduce((sum, day) => sum + (day.timeSpent || 0), 0);

/**
 * Areas that need attention, most important first (at most 6).
 * Each item: { category, issue, description, suggestion, severity }.
 */
export const analyzeAreasForImprovement = (childStats, childData, language = 'en', learning = null) => {
  const lang = L(language);
  const improvements = [];
  if (!childData || (!childStats && !learning)) return improvements;

  const add = (severity, category, en, ar) => {
    const s = lang === 'ar' ? ar : en;
    improvements.push({ category, severity, issue: s[0], description: s[1], suggestion: s[2] });
  };

  /* ---- Lessons and tests ---- */
  if (learning) {
    const status = getLearnerStatus(learning);
    const topic = topicName(learning.next?.id || 'alphabet', lang);

    if (status === 'new') {
      add('high', 'start',
        ['Not started yet', 'No lessons or tests are recorded yet', 'Sit together for the first lesson: the alphabet, one letter at a time'],
        ['لم يبدأ بعد', 'لم يُسجَّل أي درس أو اختبار بعد', 'اجلسا معًا لأول درس: الحروف، حرفًا بعد حرف']);
    } else if (status === 'away') {
      add('high', 'regularity',
        [`No learning for ${learning.idleDays} days`, 'Letters fade quickly without practice', 'A short 10-minute session today brings it back'],
        [`لا تعلّم منذ ${arDays(learning.idleDays)}`, 'تُنسى الحروف سريعًا من دون تدريب', 'جلسة قصيرة مدتها 10 دقائق اليوم تعيده إلى المسار']);
    } else if (status === 'quiet') {
      add('medium', 'regularity',
        ['A few quiet days', `Last visit ${learning.idleDays} days ago`, 'Short sessions on most days work better than one long one'],
        ['بضعة أيام هادئة', `آخر زيارة قبل ${arDays(learning.idleDays)}`, 'الجلسات القصيرة في معظم الأيام أفضل من جلسة واحدة طويلة']);
    }

    if (testsAreHard(learning)) {
      add('high', 'tests',
        ['Tests are hard right now', `Recent tests average ${learning.recentAvg}%`, `Go over ${topic} together before the next test`],
        ['الاختبارات صعبة الآن', `متوسط آخر الاختبارات ${pct(learning.recentAvg)}`, `راجعا ${topic} معًا قبل الاختبار التالي`]);
    }

    if (status !== 'new' && learning.testsCount === 0 && (learning.next?.percent || 0) >= 30) {
      add('low', 'tests',
        ['No tests yet', `${topic} is ${learning.next.percent}% learned`, 'A short test shows what has stuck and earns points'],
        ['لا اختبارات بعد', `تعلّم ${pct(learning.next.percent)} من ${topic}`, 'اختبار قصير يبيّن ما بقي في الذاكرة ويكسب نقاطًا']);
    }

    if (status !== 'new' && learning.badges.length === 0) {
      add('low', 'motivation',
        ['No badges yet', 'Badges come with finished lessons, tests and streaks', 'Aim for one small goal this week, like five letters'],
        ['لا شارات بعد', 'تأتي الشارات مع الدروس والاختبارات المكتملة والأيام المتتالية', 'ضعا هدفًا صغيرًا لهذا الأسبوع، مثل خمسة حروف']);
    }
  }

  /* ---- AI tutor (only for a child who uses it) ---- */
  const sessions = childStats?.totalSessions || 0;
  if (sessions > 0) {
    const avgTime = childStats.averageSessionTime || 0;
    if (avgTime > 0 && avgTime < 5) {
      add('medium', 'focus',
        ['Very short tutor chats', `About ${avgTime} minutes per chat`, 'Ask about what they talked about: it helps them stay a little longer'],
        ['محادثات قصيرة جدًا مع المعلم الذكي', `حوالي ${arMinutes(avgTime)} لكل محادثة`, 'اسأل عمّا تحدّثا عنه، فذلك يساعده على البقاء وقتًا أطول قليلًا']);
    } else if (avgTime > 45) {
      add('medium', 'balance',
        ['Very long tutor chats', `About ${avgTime} minutes per chat`, 'Shorter chats with a break in between help the learning stick'],
        ['محادثات طويلة جدًا مع المعلم الذكي', `حوالي ${arMinutes(avgTime)} لكل محادثة`, 'المحادثات الأقصر مع استراحة بينها تساعد على التذكّر']);
    }

    if ((childStats.averageMessagesPerSession || 0) < 3 && sessions > 3) {
      add('low', 'participation',
        ['Few questions to the tutor', 'Chats are short on questions', 'Suggest one question to ask, like how to say their name in Arabic'],
        ['أسئلة قليلة للمعلم الذكي', 'المحادثات فيها أسئلة قليلة', 'اقترح سؤالًا واحدًا، مثل كيف يُكتب اسمه بالعربية']);
    }

    // Activity falling off: the last 3 days against the 3 before them
    const recent = (childStats.dailyActivity || []).slice(-6);
    if (recent.length === 6) {
      const before = sumTime(recent.slice(0, 3)) / 3;
      const after = sumTime(recent.slice(3)) / 3;
      if (before > 0 && after < before * 0.5) {
        add('medium', 'engagement',
          ['Less time with the tutor lately', 'The last three days were much quieter than the three before', 'Check whether anything is in the way, and offer a short chat together'],
          ['وقت أقل مع المعلم الذكي مؤخرًا', 'كانت الأيام الثلاثة الأخيرة أهدأ بكثير من الثلاثة التي قبلها', 'تحقّق إن كان هناك ما يعيقه، واقترح محادثة قصيرة معًا']);
      }
    }
  }

  const order = { high: 3, medium: 2, low: 1 };
  improvements.sort((a, b) => order[b.severity] - order[a.severity]);
  return improvements.slice(0, 6);
};

/**
 * A 0–100 summary of how learning is going, from things that are measured:
 * regular learning (35), topic progress (25), recent test scores (25) and
 * badges (15). A child with nothing recorded scores 0, not a free 50.
 */
export const calculateImprovementScore = (childStats, childData, learning = null) => {
  if (!childData || !learning) return 0;
  if (!learning.hasActivity) return 0;

  let score = 0;

  // Regular learning
  const status = getLearnerStatus(learning);
  if (status === 'active') {
    score += learning.currentStreak >= 5 ? 35 : learning.currentStreak >= 3 ? 28 : 20;
  } else if (status === 'quiet') {
    score += 10;
  }

  // Topic progress: the share of the whole course learned
  const course = learning.topics.reduce((sum, t) => sum + Math.min(100, t.percent), 0) / (learning.topics.length * 100);
  score += Math.round(course * 25);

  // Recent tests
  if (learning.recentAvg !== null) score += Math.round((learning.recentAvg / 100) * 25);

  // Badges
  score += Math.min(learning.badges.length * 3, 15);

  return Math.min(Math.max(Math.round(score), 0), 100);
};

/**
 * What a parent can do next (at most 4), most useful first.
 * Each item: { title, description, priority, action? } — `action` is the
 * learner section it relates to.
 */
export const generateLearningRecommendations = (childStats, childData, language = 'en', learning = null) => {
  const lang = L(language);
  const recommendations = [];
  if (!childData || (!childStats && !learning)) return recommendations;

  const add = (priority, en, ar, action) => {
    const s = lang === 'ar' ? ar : en;
    recommendations.push({ priority, title: s[0], description: s[1], action });
  };

  if (learning) {
    const status = getLearnerStatus(learning);
    const nextId = learning.next?.id || 'alphabet';
    const topic = topicName(nextId, lang);
    const percent = learning.next?.percent || 0;

    if (status === 'new') {
      add('high',
        ['Start with the alphabet', 'Open Learn together and pick the first letter. Five minutes is enough'],
        ['ابدأ بالحروف', 'افتحا قسم التعلّم معًا واختارا أول حرف. خمس دقائق تكفي'], 'alphabet');
    } else if (learning.allDone) {
      add('medium',
        ['Keep it fresh', 'All four topics are finished. A quick review test now and then keeps them strong'],
        ['حافظ على ما تعلّمه', 'أنهى المواضيع الأربعة. اختبار مراجعة سريع من وقت لآخر يثبّتها'], 'quiz');
    } else {
      add(status === 'active' ? 'medium' : 'high',
        [`Continue ${topic}`, `${percent}% learned. Ten minutes a day finishes it steadily`],
        [`متابعة ${topic}`, `تعلّم ${pct(percent)}. عشر دقائق يوميًا تكفي لإنهائه بثبات`], nextId);
    }

    if (testsAreHard(learning)) {
      add('high',
        [`Review ${topic} together`, 'Go over the lesson once more before the next test'],
        [`مراجعة ${topic} معًا`, 'راجعا الدرس مرة أخرى قبل الاختبار التالي'], nextId);
    }

    if (status !== 'new' && learning.currentStreak <= 1) {
      add('medium',
        ['Build a daily habit', 'Learning at the same time each day, even for 10 minutes, starts a streak'],
        ['ابنِ عادة يومية', 'التعلّم في الوقت نفسه كل يوم، ولو 10 دقائق، يبدأ سلسلة أيام متتالية'], nextId);
    }

    if (status !== 'new' && (learning.topics.find((t) => t.id === 'alphabet')?.percent || 0) >= 30) {
      add('low',
        ['Practice writing letters', 'Tracing the letters they know helps them recognize them faster'],
        ['التدرّب على كتابة الحروف', 'تتبّع الحروف التي يعرفها يساعده على تمييزها أسرع'], 'handwriting');
    }
  }

  // The tutor, for a child who uses it briefly
  const sessions = childStats?.totalSessions || 0;
  if (sessions > 0 && (childStats.averageSessionTime || 0) < 10) {
    add('low',
      ['Longer tutor chats', 'A 10 to 15 minute chat gives the tutor time to explain and practice'],
      ['محادثات أطول مع المعلم الذكي', 'محادثة من 10 إلى 15 دقيقة تعطي المعلم الذكي وقتًا للشرح والتدريب']);
  }

  const order = { high: 3, medium: 2, low: 1 };
  recommendations.sort((a, b) => order[b.priority] - order[a.priority]);
  return recommendations.slice(0, 4);
};

/**
 * Trends in time with the tutor. Pass at least 14 days of `dailyActivity`
 * (getChildStatistics(email, 13)) for the week-on-week comparison.
 * Each item: { type: 'positive' | 'concern' | 'info', title, description }.
 */
export const getLearningInsights = (childStats, language = 'en') => {
  const lang = L(language);
  const insights = [];
  if (!childStats || !Array.isArray(childStats.dailyActivity)) return insights;

  const daily = childStats.dailyActivity;
  const thisWeek = daily.slice(-7);
  const lastWeek = daily.length >= 14 ? daily.slice(-14, -7) : [];
  const thisWeekTime = sumTime(thisWeek);
  const lastWeekTime = sumTime(lastWeek);

  // Week on week, only when there is a full week before to compare with
  if (lastWeek.length === 7 && lastWeekTime > 0) {
    const change = Math.round(((thisWeekTime - lastWeekTime) / lastWeekTime) * 100);
    if (change > 20) {
      insights.push(lang === 'ar'
        ? { type: 'positive', title: 'وقت أكثر هذا الأسبوع', description: `زاد الوقت مع المعلم الذكي بنسبة ${pct(change)} عن الأسبوع الماضي` }
        : { type: 'positive', title: 'More time this week', description: `Time with the tutor is up ${change}% on last week` });
    } else if (change < -20) {
      insights.push(lang === 'ar'
        ? { type: 'concern', title: 'وقت أقل هذا الأسبوع', description: `قلّ الوقت مع المعلم الذكي بنسبة ${pct(Math.abs(change))} عن الأسبوع الماضي` }
        : { type: 'concern', title: 'Less time this week', description: `Time with the tutor is down ${Math.abs(change)}% on last week` });
    }
  } else if (lastWeek.length === 7 && lastWeekTime === 0 && thisWeekTime > 0) {
    insights.push(lang === 'ar'
      ? { type: 'positive', title: 'بداية جديدة', description: 'أول وقت مع المعلم الذكي بعد أسبوع هادئ' }
      : { type: 'positive', title: 'A fresh start', description: 'The first time with the tutor after a quiet week' });
  }

  // Days in a row with the tutor, counting back from today
  let run = 0;
  for (let i = thisWeek.length - 1; i >= 0; i--) {
    if ((thisWeek[i].timeSpent || 0) > 0) run++;
    else break;
  }
  if (run >= 3) {
    insights.push(lang === 'ar'
      ? { type: 'positive', title: `${arDays(run)} متتالية`, description: 'التدريب اليومي يبني عادة تعلّم جيدة' }
      : { type: 'positive', title: `${run} days in a row`, description: 'Daily practice is building a good habit' });
  }

  // The busiest day this week
  const best = thisWeek.reduce((max, day) => ((day.timeSpent || 0) > (max?.timeSpent || 0) ? day : max), null);
  if (best && best.timeSpent > 30) {
    const [y, m, d] = String(best.date).split('-').map(Number);
    const dayName = new Date(y, (m || 1) - 1, d || 1)
      .toLocaleDateString(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { weekday: 'long' });
    insights.push(lang === 'ar'
      ? { type: 'info', title: 'أكثر يوم نشاطًا', description: `يوم ${dayName}: ${arMinutes(best.timeSpent)}` }
      : { type: 'info', title: 'Busiest day', description: `${dayName}, with ${best.timeSpent} minutes` });
  }

  return insights;
};
