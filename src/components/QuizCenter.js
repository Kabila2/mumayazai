// src/components/QuizCenter.js - Centralized Quiz System with Multiple Quiz Types

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { awardPoints } from '../utils/pointsUtils';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { isTopicUnlocked, lockReason, PASS_PERCENT } from '../utils/moduleUnlockUtils';
import { buildUnitTest, getCompletedBreakdown, MIN_ITEMS } from '../utils/unitTestUtils';
import { answerPhrase } from '../utils/speechPhrasing';
import { transliterate, stripHarakat } from '../utils/phonetics';
import { checkAchievements } from '../utils/achievementsSystem';
import { playCorrectSound, playWrongSound, playClickSound } from '../utils/soundEffects';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import {
  ArrowLeft, ArrowRight, Lock, RotateCcw, ClipboardCheck, ListChecks, Shuffle,
  Link2, PenLine, Lightbulb, Brain, PaintBucket, Hash, Type, BookA,
  MessageSquareText, Palette, Check, X, Volume2, Delete, BookOpen
} from 'lucide-react';
import LessonArt, { hasLessonArt } from './LessonArt';
import './QuizCenter.css';
import { arPluralCategory, arUnit } from '../utils/arabicCounts';

/* ---------------------------------------------------------------------------
   CONTENT
   Kept at module scope: it never depends on props, and recreating ~80
   question objects on every keystroke (it used to live inside the component)
   was pointless work.

   Every question carries what the ARABIC interface needs as well as the
   English one. The quiz was English-only even when the whole app was in
   Arabic, so an Arabic-speaking learner — exactly who the Arabic interface is
   for — got English prompts in the middle of an Arabic app.
   --------------------------------------------------------------------------- */
const QUICK_REVIEW_SIZE = 5;

/** Hints, by their English text, in Arabic. */
const HINTS_AR = {
  'First letter of Arabic alphabet': 'أول حرف في الأبجدية',
  'Second letter of Arabic alphabet': 'ثاني حرف في الأبجدية',
  'Third letter of Arabic alphabet': 'ثالث حرف في الأبجدية',
  'Fourth letter of Arabic alphabet': 'رابع حرف في الأبجدية',
  'Fifth letter of Arabic alphabet': 'خامس حرف في الأبجدية',
  'First letter': 'الحرف الأول',
  'Second letter': 'الحرف الثاني',
  'Third letter': 'الحرف الثالث',
  'Fourth letter': 'الحرف الرابع',
  'Fifth letter': 'الحرف الخامس',
  'Reading material': 'شيء نقرأه',
  'Writing tool': 'أداة للكتابة',
  'Drink this': 'نشربه',
  'Where you live': 'المكان الذي تسكن فيه',
  'Feeling good': 'شعور جميل',
  'You eat this': 'نأكله',
  'Greeting': 'تحية',
  'Express gratitude': 'للتعبير عن الشكر',
  'Farewell': 'وداع',
  'Polite request': 'طلب مهذب',
  'Greeting guests': 'ترحيب بالضيوف',
  'Islamic greeting': 'تحية إسلامية',
  'Ask about wellbeing': 'سؤال عن الحال',
  'Color of apple': 'لون التفاحة',
  'Color of sky': 'لون السماء',
  'Color of grass': 'لون العشب',
  'Color of sun': 'لون الشمس',
  'Color of snow': 'لون الثلج'
};

const QUIZ_CONTENT = {
  alphabet: {
    multipleChoice: [
      { question: 'What is the sound of "ب"?', arabic: 'ب', options: ['ba', 'ta', 'tha', 'ja'], correct: 0 },
      { question: 'What is the sound of "ت"?', arabic: 'ت', options: ['ba', 'ta', 'tha', 'ja'], correct: 1 },
      { question: 'What is the sound of "ث"?', arabic: 'ث', options: ['ba', 'ta', 'tha', 'ja'], correct: 2 },
      { question: 'What is the sound of "ج"?', arabic: 'ج', options: ['ba', 'ta', 'tha', 'ja'], correct: 3 },
      { question: 'What is the sound of "ح"?', arabic: 'ح', options: ['ha', 'kha', 'dal', 'dhal'], correct: 0 }
    ],
    scrambledWords: [
      // nameAr: a single letter has nothing to unscramble, so the Arabic
      // interface spells the letter's NAME (ب → باء), as English spells "ba".
      { word: 'alif', arabic: 'أ', nameAr: 'ألف', hint: 'First letter of Arabic alphabet' },
      { word: 'ba', arabic: 'ب', nameAr: 'باء', hint: 'Second letter of Arabic alphabet' },
      { word: 'ta', arabic: 'ت', nameAr: 'تاء', hint: 'Third letter of Arabic alphabet' },
      { word: 'tha', arabic: 'ث', nameAr: 'ثاء', hint: 'Fourth letter of Arabic alphabet' },
      { word: 'jeem', arabic: 'ج', nameAr: 'جيم', hint: 'Fifth letter of Arabic alphabet' }
    ],
    recall: [
      { arabic: 'أ', english: 'alif', hint: 'First letter', options: ['alif', 'ba', 'ta', 'tha'], correct: 0 },
      { arabic: 'ب', english: 'ba', hint: 'Second letter', options: ['alif', 'ba', 'ta', 'tha'], correct: 1 },
      { arabic: 'ت', english: 'ta', hint: 'Third letter', options: ['alif', 'ba', 'ta', 'tha'], correct: 2 },
      { arabic: 'ث', english: 'tha', hint: 'Fourth letter', options: ['ba', 'ta', 'tha', 'jeem'], correct: 2 },
      { arabic: 'ج', english: 'jeem', hint: 'Fifth letter', options: ['tha', 'jeem', 'ha', 'kha'], correct: 1 }
    ],
    fillBlanks: [
      { sentence: 'The first letter of Arabic is _____.', arabic: 'أ', options: ['alif', 'ba', 'ta', 'tha'], correct: 0,
        sentenceAr: 'أول حرف في العربية هو _____.', optionsAr: ['أ', 'ب', 'ت', 'ث'], correctAr: 0 },
      { sentence: 'The sound "ba" is written as _____.', arabic: 'ب', options: ['أ', 'ب', 'ت', 'ث'], correct: 1,
        sentenceAr: 'صوت "با" يُكتب _____.', optionsAr: ['أ', 'ب', 'ت', 'ث'], correctAr: 1 },
      { sentence: 'The third letter is pronounced _____.', arabic: 'ت', options: ['alif', 'ba', 'ta', 'tha'], correct: 2,
        sentenceAr: 'الحرف الثالث هو _____.', optionsAr: ['أ', 'ب', 'ت', 'ث'], correctAr: 2 },
      { sentence: 'The letter ث sounds like _____.', arabic: 'ث', options: ['ba', 'ta', 'tha', 'jeem'], correct: 2,
        sentenceAr: 'الحرف الرابع هو _____.', optionsAr: ['ب', 'ت', 'ث', 'ج'], correctAr: 2 },
      { sentence: 'The fifth Arabic letter is _____.', arabic: 'ج', options: ['tha', 'jeem', 'ha', 'kha'], correct: 1,
        sentenceAr: 'الحرف الخامس هو _____.', optionsAr: ['ث', 'ج', 'ح', 'خ'], correctAr: 1 }
    ],
    matching: [
      { arabic: 'أ', english: 'alif' },
      { arabic: 'ب', english: 'ba' },
      { arabic: 'ت', english: 'ta' },
      { arabic: 'ث', english: 'tha' },
      { arabic: 'ج', english: 'jeem' },
      { arabic: 'ح', english: 'ha' }
    ]
  },
  words: {
    multipleChoice: [
      { question: 'What does "كِتَاب" mean?', arabic: 'كِتَاب', options: ['Book', 'Pen', 'Learn', 'Reading'], correct: 0 },
      { question: 'What does "قَلَم" mean?', arabic: 'قَلَم', options: ['Book', 'Pen', 'Learn', 'Reading'], correct: 1 },
      { question: 'What does "مَاء" mean?', arabic: 'مَاء', options: ['Food', 'Water', 'Home', 'Family'], correct: 1 },
      { question: 'What does "سَعِيد" mean?', arabic: 'سَعِيد', options: ['Sad', 'Happy', 'Angry', 'Tired'], correct: 1 },
      { question: 'What does "بَيْت" mean?', arabic: 'بَيْت', options: ['School', 'Home', 'Car', 'Tree'], correct: 1 }
    ],
    scrambledWords: [
      { word: 'book', arabic: 'كِتَاب', hint: 'Reading material' },
      { word: 'pen', arabic: 'قَلَم', hint: 'Writing tool' },
      { word: 'water', arabic: 'مَاء', hint: 'Drink this' },
      { word: 'home', arabic: 'بَيْت', hint: 'Where you live' },
      { word: 'happy', arabic: 'سَعِيد', hint: 'Feeling good' }
    ],
    recall: [
      { arabic: 'كِتَاب', english: 'book', hint: 'Reading material', options: ['book', 'pen', 'water', 'home'], correct: 0 },
      { arabic: 'قَلَم', english: 'pen', hint: 'Writing tool', options: ['book', 'pen', 'water', 'home'], correct: 1 },
      { arabic: 'مَاء', english: 'water', hint: 'Drink this', options: ['food', 'water', 'home', 'happy'], correct: 1 },
      { arabic: 'بَيْت', english: 'home', hint: 'Where you live', options: ['school', 'home', 'car', 'tree'], correct: 1 },
      { arabic: 'طَعَام', english: 'food', hint: 'You eat this', options: ['water', 'food', 'pen', 'book'], correct: 1 }
    ],
    fillBlanks: [
      { sentence: 'I read a _____ every day.', arabic: 'كِتَاب', options: ['book', 'pen', 'car', 'tree'], correct: 0, sentenceAr: 'أقرأ _____ كل يوم.' },
      { sentence: 'I write with a _____.', arabic: 'قَلَم', options: ['book', 'pen', 'car', 'tree'], correct: 1, sentenceAr: 'أكتب بـ _____.' },
      { sentence: 'I drink _____ when thirsty.', arabic: 'مَاء', options: ['food', 'water', 'milk', 'juice'], correct: 1, sentenceAr: 'أشرب _____ عندما أعطش.' },
      { sentence: 'I live in a _____.', arabic: 'بَيْت', options: ['car', 'home', 'school', 'park'], correct: 1, sentenceAr: 'أعيش في _____.' },
      { sentence: 'I am _____ today!', arabic: 'سَعِيد', options: ['sad', 'happy', 'angry', 'tired'], correct: 1, sentenceAr: 'أنا _____ اليوم!' }
    ],
    matching: [
      { arabic: 'كِتَاب', english: 'book' },
      { arabic: 'قَلَم', english: 'pen' },
      { arabic: 'مَاء', english: 'water' },
      { arabic: 'بَيْت', english: 'home' },
      { arabic: 'طَعَام', english: 'food' },
      { arabic: 'سَعِيد', english: 'happy' }
    ]
  },
  sentences: {
    multipleChoice: [
      { question: 'What does "السَّلَامُ عَلَيْكُم" mean?', arabic: 'السَّلَامُ عَلَيْكُم', options: ['Peace be upon you', 'Good morning', 'Thank you', 'Goodbye'], correct: 0 },
      { question: 'What does "شُكْرًا" mean?', arabic: 'شُكْرًا', options: ['Hello', 'Goodbye', 'Thank you', 'Please'], correct: 2 },
      { question: 'What does "مَعَ السَّلَامَة" mean?', arabic: 'مَعَ السَّلَامَة', options: ['Hello', 'Goodbye', 'Thank you', 'Please'], correct: 1 },
      { question: 'What does "صَبَاحُ الخَيْر" mean?', arabic: 'صَبَاحُ الخَيْر', options: ['Good morning', 'Good night', 'Good afternoon', 'Good evening'], correct: 0 },
      { question: 'What does "كَيْفَ حَالُك" mean?', arabic: 'كَيْفَ حَالُك', options: ['What is your name?', 'How are you?', 'Where are you?', 'What time is it?'], correct: 1 }
    ],
    scrambledWords: [
      { word: 'hello', arabic: 'مَرْحَبًا', hint: 'Greeting' },
      { word: 'thanks', arabic: 'شُكْرًا', hint: 'Express gratitude' },
      { word: 'goodbye', arabic: 'مَعَ السَّلَامَة', hint: 'Farewell' },
      { word: 'please', arabic: 'مِن فَضْلِك', hint: 'Polite request' },
      { word: 'welcome', arabic: 'أَهْلًا وَسَهْلًا', hint: 'Greeting guests' }
    ],
    recall: [
      { arabic: 'السَّلَامُ عَلَيْكُم', english: 'peace be upon you', hint: 'Islamic greeting', options: ['peace be upon you', 'good morning', 'thank you', 'goodbye'], correct: 0 },
      { arabic: 'شُكْرًا', english: 'thank you', hint: 'Express gratitude', options: ['hello', 'goodbye', 'thank you', 'please'], correct: 2 },
      { arabic: 'مَرْحَبًا', english: 'hello', hint: 'Greeting', options: ['hello', 'goodbye', 'thank you', 'how are you'], correct: 0 },
      { arabic: 'مَعَ السَّلَامَة', english: 'goodbye', hint: 'Farewell', options: ['hello', 'goodbye', 'thank you', 'please'], correct: 1 },
      { arabic: 'كَيْفَ حَالُك', english: 'how are you', hint: 'Ask about wellbeing', options: ['what is your name', 'how are you', 'where are you', 'what time is it'], correct: 1 }
    ],
    fillBlanks: [
      { sentence: 'Muslims greet each other by saying _____.', arabic: 'السَّلَامُ عَلَيْكُم', options: ['peace be upon you', 'good morning', 'thank you', 'goodbye'], correct: 0, sentenceAr: 'يحيّي المسلمون بعضهم بقول _____.' },
      { sentence: 'To express gratitude, you say _____.', arabic: 'شُكْرًا', options: ['hello', 'goodbye', 'thank you', 'please'], correct: 2, sentenceAr: 'للتعبير عن الامتنان نقول _____.' },
      { sentence: 'When you meet someone, you say _____.', arabic: 'مَرْحَبًا', options: ['hello', 'goodbye', 'thank you', 'how are you'], correct: 0, sentenceAr: 'عندما تقابل شخصاً تقول _____.' },
      { sentence: 'When leaving, you say _____.', arabic: 'مَعَ السَّلَامَة', options: ['hello', 'goodbye', 'thank you', 'please'], correct: 1, sentenceAr: 'عند المغادرة تقول _____.' },
      { sentence: 'To ask about wellbeing, say _____.', arabic: 'كَيْفَ حَالُك', options: ['what is your name', 'how are you', 'where are you', 'what time is it'], correct: 1, sentenceAr: 'للسؤال عن الحال نقول _____.' }
    ],
    matching: [
      { arabic: 'السَّلَامُ عَلَيْكُم', english: 'peace be upon you' },
      { arabic: 'شُكْرًا', english: 'thank you' },
      { arabic: 'مَرْحَبًا', english: 'hello' },
      { arabic: 'مَعَ السَّلَامَة', english: 'goodbye' },
      { arabic: 'صَبَاحُ الخَيْر', english: 'good morning' },
      { arabic: 'كَيْفَ حَالُك', english: 'how are you' }
    ]
  },
  colors: {
    multipleChoice: [
      { question: 'What color is "أَحْمَر"?', arabic: 'أَحْمَر', options: ['Blue', 'Red', 'Green', 'Yellow'], correct: 1 },
      { question: 'What color is "أَزْرَق"?', arabic: 'أَزْرَق', options: ['Blue', 'Red', 'Green', 'Yellow'], correct: 0 },
      { question: 'What color is "أَخْضَر"?', arabic: 'أَخْضَر', options: ['Blue', 'Red', 'Green', 'Yellow'], correct: 2 },
      { question: 'What color is "أَصْفَر"?', arabic: 'أَصْفَر', options: ['Blue', 'Red', 'Green', 'Yellow'], correct: 3 },
      { question: 'What color is "أَبْيَض"?', arabic: 'أَبْيَض', options: ['White', 'Black', 'Brown', 'Pink'], correct: 0 }
    ],
    scrambledWords: [
      { word: 'red', arabic: 'أَحْمَر', hint: 'Color of apple' },
      { word: 'blue', arabic: 'أَزْرَق', hint: 'Color of sky' },
      { word: 'green', arabic: 'أَخْضَر', hint: 'Color of grass' },
      { word: 'yellow', arabic: 'أَصْفَر', hint: 'Color of sun' },
      { word: 'white', arabic: 'أَبْيَض', hint: 'Color of snow' }
    ],
    recall: [
      { arabic: 'أَحْمَر', english: 'red', hint: 'Color of apple', options: ['blue', 'red', 'green', 'yellow'], correct: 1 },
      { arabic: 'أَزْرَق', english: 'blue', hint: 'Color of sky', options: ['blue', 'red', 'green', 'yellow'], correct: 0 },
      { arabic: 'أَخْضَر', english: 'green', hint: 'Color of grass', options: ['blue', 'red', 'green', 'yellow'], correct: 2 },
      { arabic: 'أَصْفَر', english: 'yellow', hint: 'Color of sun', options: ['blue', 'red', 'green', 'yellow'], correct: 3 },
      { arabic: 'أَبْيَض', english: 'white', hint: 'Color of snow', options: ['white', 'black', 'brown', 'pink'], correct: 0 }
    ],
    fillBlanks: [
      { sentence: 'An apple is _____ in color.', arabic: 'أَحْمَر', options: ['blue', 'red', 'green', 'yellow'], correct: 1, sentenceAr: 'لون التفاحة _____.' },
      { sentence: 'The sky is _____.', arabic: 'أَزْرَق', options: ['blue', 'red', 'green', 'yellow'], correct: 0, sentenceAr: 'لون السماء _____.' },
      { sentence: 'Grass is _____.', arabic: 'أَخْضَر', options: ['blue', 'red', 'green', 'yellow'], correct: 2, sentenceAr: 'لون العشب _____.' },
      { sentence: 'The sun is _____.', arabic: 'أَصْفَر', options: ['blue', 'red', 'green', 'yellow'], correct: 3, sentenceAr: 'لون الشمس _____.' },
      { sentence: 'Snow is _____.', arabic: 'أَبْيَض', options: ['white', 'black', 'brown', 'pink'], correct: 0, sentenceAr: 'لون الثلج _____.' }
    ],
    matching: [
      { arabic: 'أَحْمَر', english: 'red' },
      { arabic: 'أَزْرَق', english: 'blue' },
      { arabic: 'أَخْضَر', english: 'green' },
      { arabic: 'أَصْفَر', english: 'yellow' },
      { arabic: 'أَبْيَض', english: 'white' },
      { arabic: 'أَسْوَد', english: 'black' }
    ]
  }
};

const TOPICS = [
  // Icons and colors match the lesson tiles on the home page, so a child sees
  // the same violet "Aa" here as on the Alphabet lesson.
  { id: 'alphabet', nameEn: 'Alphabet', nameAr: 'الحروف', icon: Type, color: '#8b5cf6' },
  { id: 'words', nameEn: 'Words', nameAr: 'الكلمات', icon: BookA, color: '#10b981' },
  { id: 'sentences', nameEn: 'Sentences', nameAr: 'الجمل', icon: MessageSquareText, color: '#0ea5e9' },
  { id: 'colors', nameEn: 'Colors', nameAr: 'الألوان', icon: Palette, color: '#ec4899' }
];

/** Fisher-Yates. `sort(() => Math.random() - 0.5)` is not a shuffle. */
const shuffle = (input) => {
  const array = [...input];
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

const rotate = (array, by) => [...array.slice(by), ...array.slice(0, by)];

/** The multiple-choice prompt, in the interface language. */
const questionText = (topicId, item, language) => {
  if (language !== 'ar') return item.question;
  if (topicId === 'alphabet') return `ما صوت الحرف "${item.arabic}"؟`;
  if (topicId === 'colors') return `ما هو لون "${item.arabic}"؟`;
  return `ما معنى "${item.arabic}"؟`;
};

const hintText = (hint, language) => (language === 'ar' ? HINTS_AR[hint] || hint : hint);

/**
 * A fill-in-the-blank question for the interface language. In Arabic the
 * sentence is Arabic and the choices are the topic's Arabic words (the
 * alphabet bank spells its own choices out), so the learner completes an
 * Arabic sentence rather than an English one.
 */
const localizedFillBlank = (topicId, item, index, language) => {
  if (language !== 'ar' || !item.sentenceAr) {
    return { sentence: item.sentence, options: item.options, correct: item.correct };
  }
  if (item.optionsAr) {
    return { sentence: item.sentenceAr, options: item.optionsAr, correct: item.correctAr };
  }
  const pool = QUIZ_CONTENT[topicId].fillBlanks
    .map((entry) => entry.arabic)
    .filter((arabic) => arabic !== item.arabic);
  const options = rotate([item.arabic, ...pool.slice(0, 3)], index % 4);
  return { sentence: item.sentenceAr, options, correct: options.indexOf(item.arabic) };
};

/**
 * The word to unscramble: English letters in English, Arabic letters in Arabic.
 * Spaces are kept here, for showing the answer ("مع السلامة", not
 * "معالسلامة"); the tiles and the check leave them out.
 */
const scrambleTarget = (item, language) =>
  (language === 'ar' ? item.nameAr || stripHarakat(item.arabic) : item.word);

/** A short review built from the learner's own completed items. */
const buildQuickReview = (userEmail, language) => {
  const test = buildUnitTest(userEmail, language);
  return { ...test, questions: test.questions.slice(0, QUICK_REVIEW_SIZE) };
};

/**
 * An Arabic count with the right noun form, by the shared CLDR rules
 * (utils/arabicCounts.js): 1 and 2 have their own words, 3–10 take the
 * plural, 11–99 the singular ("5 محاولات", "12 محاولة").
 */
const arCount = (n, one, two, few, many) => {
  const category = arPluralCategory(n);
  if (category === 'one') return one;
  if (category === 'two') return two;
  if (category === 'few') return `${n} ${few}`;
  return `${n} ${many}`;
};
/** '+5 نقاط', '+30 نقطة', '+105 نقاط' — the shared Arabic count rules. */
const arPoints = (n) => `+${n} ${arUnit(n, 'point')}`;

const GENERATED_TYPES = ['unit-test', 'quick-review'];

/** The lesson each topic is taught in, for the "go back to the lesson" step. */
const TOPIC_LESSON = { alphabet: 'alphabet', words: 'words', sentences: 'sentences', colors: 'colors' };

const BLANK = '_____';

/** Shuffle letter tiles, never handing back the answer already in order. */
const scrambleTiles = (target) => {
  const tiles = Array.from(target).map((letter, id) => ({ letter, id }));
  const distinct = new Set(tiles.map((tile) => tile.letter)).size > 1;
  let shuffled = shuffle(tiles);
  for (let tries = 0; distinct && tries < 12 && shuffled.map((t) => t.letter).join('') === target; tries += 1) {
    shuffled = shuffle(tiles);
  }
  return shuffled;
};

/** Spaces are not tiles: "مع السلامة" is built from its letters alone. */
const withoutSpaces = (text) => String(text).replace(/\s+/g, '');

/** Letters only, lower case, for comparing a phonetic line with an answer. */
const lettersOnly = (text) => String(text || '').toLowerCase().replace(/[^a-z]/g, '');

/**
 * Would this phonetic line hand the learner the answer? "taa" under ت when the
 * question is "what is the sound of ت" (answer "ta") is the answer in plain
 * Latin letters, so the line waits until the question has been answered.
 */
const phoneticGivesAway = (phonetic, answer) => {
  const p = lettersOnly(phonetic);
  const a = lettersOnly(answer);
  if (!p || !a) return false;
  return p === a || p.startsWith(a) || a.startsWith(p);
};

/** Same Arabic, ignoring vowel marks and spaces. */
const sameArabic = (a, b) => {
  const left = withoutSpaces(stripHarakat(a));
  return !!left && left === withoutSpaces(stripHarakat(b));
};

/** The quiz history kept per learner (newest first). */
const historyKey = (email) => `stellar_quiz_history_${email}`;
const readHistory = (email) => {
  if (!email) return [];
  try {
    const list = JSON.parse(localStorage.getItem(historyKey(email)) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
};

/** The name a result is saved under, so a topic's best score can be found again. */
const historyName = (type, topic) => (type?.nameEn
  ? `${type.nameEn}${topic && !type.noTopic ? ` - ${topic.nameEn || topic.id}` : ''}`
  : 'Quiz');

const QuizCenter = ({ language, userEmail, userRole = 'student', onSectionSelect }) => {
  const [selectedQuizType, setSelectedQuizType] = useState(null);
  // The unit test and quick review are generated per attempt from the
  // learner's completed items, so unlike the other quizzes they cannot come
  // from a static bank.
  const [generatedTest, setGeneratedTest] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  // One record per answered question: whether it was right, and enough of
  // the question to show it again on the results screen if it was missed.
  const [answers, setAnswers] = useState([]);
  const [showResults, setShowResults] = useState(false);
  // Unscramble: the tiles still in the pool and the ones placed, in order.
  const [scrambledLetters, setScrambledLetters] = useState([]);
  const [placedLetters, setPlacedLetters] = useState([]);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [matchingPairs, setMatchingPairs] = useState([]);
  const [selectedCards, setSelectedCards] = useState([]);
  const [matchedPairs, setMatchedPairs] = useState([]);
  // Two cards that did not match, shown as such for a moment.
  const [mismatch, setMismatch] = useState([]);
  const [matchTries, setMatchTries] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState(0);
  // Guards against the results effect awarding twice for one attempt.
  const awardedRef = useRef(false);
  // Every pending timer, so leaving a quiz mid-way can't let an old timer
  // finish a different one.
  const timersRef = useRef([]);
  const nextButtonRef = useRef(null);
  // Stable, so the popup's auto-close timer is not restarted by re-renders.
  const closeCelebration = useCallback(() => setShowCelebration(false), []);

  // Voice Over hook for accessibility
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });

  const ar = language === 'ar';

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };
  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };
  useEffect(() => () => clearTimers(), []);

  /**
   * What the learner has finished, and so what a unit test could cover.
   * Recomputed when the quiz type changes rather than on every render, which
   * would re-read localStorage on each keystroke.
   */
  const completed = useMemo(
    () => getCompletedBreakdown(userEmail),
    [userEmail, selectedQuizType]  // eslint-disable-line react-hooks/exhaustive-deps
  );

  const hasEnoughCompleted = completed.total >= MIN_ITEMS;
  const lockedHint = ar
    ? `يُفتح بعد إكمال ${MIN_ITEMS} عناصر في الدروس، أكملت ${completed.total}`
    : `Opens after ${MIN_ITEMS} finished lesson items, you have ${completed.total}`;

  // Quiz Types
  const quizTypes = [
    {
      /**
       * Quick Review: 5 questions taken from what the learner has already
       * finished. I kept it short on purpose because little and often is
       * better for memory, and 5 questions is a length a child with a short
       * attention span will actually finish.
       */
      id: 'quick-review',
      nameEn: 'Quick Review',
      nameAr: 'مراجعة سريعة',
      icon: RotateCcw,
      color: '#10b981',
      description: hasEnoughCompleted
        ? `${QUICK_REVIEW_SIZE} quick questions on what you have learned`
        : lockedHint,
      descriptionAr: hasEnoughCompleted
        ? `${QUICK_REVIEW_SIZE} أسئلة سريعة عمّا تعلمته`
        : lockedHint,
      category: 'quiz',
      noTopic: true,
      locked: !hasEnoughCompleted,
      featured: true
    },
    {
      /**
       * Unit Test: the only full test built from what the learner has actually
       * completed. The other quizzes use a fixed question bank, so they can ask
       * about letters and words the learner has not seen yet.
       */
      id: 'unit-test',
      nameEn: 'Unit Test',
      nameAr: 'اختبار الوحدة',
      icon: ClipboardCheck,
      color: '#0ea5e9',
      description: hasEnoughCompleted
        ? `Only what you have finished, ${completed.total} items so far`
        : lockedHint,
      descriptionAr: hasEnoughCompleted
        ? `فقط ما أكملته، ${arCount(completed.total, 'عنصر واحد', 'عنصران', 'عناصر', 'عنصراً')} حتى الآن`
        : lockedHint,
      category: 'quiz',
      noTopic: true,
      locked: !hasEnoughCompleted,
      featured: true
    },
    {
      id: 'multiple-choice',
      nameEn: 'Multiple Choice',
      nameAr: 'اختيار من متعدد',
      icon: ListChecks,
      color: '#6366f1',
      description: 'Pick the right answer',
      descriptionAr: 'اختر الإجابة الصحيحة',
      category: 'quiz'
    },
    {
      id: 'scrambled-letters',
      nameEn: 'Unscramble Words',
      nameAr: 'ترتيب الحروف',
      icon: Shuffle,
      color: '#8b5cf6',
      description: 'Put the letters in order',
      descriptionAr: 'رتّب الحروف لتكوين الكلمة',
      category: 'quiz'
    },
    {
      id: 'matching',
      nameEn: 'Match Pairs',
      nameAr: 'مطابقة الأزواج',
      icon: Link2,
      color: '#ec4899',
      description: 'Match each Arabic word to its meaning',
      descriptionAr: 'طابق الكلمات العربية مع معانيها',
      category: 'quiz'
    },
    {
      id: 'fill-blanks',
      nameEn: 'Fill in the Blanks',
      nameAr: 'املأ الفراغات',
      icon: PenLine,
      color: '#10b981',
      description: 'Finish the sentence with the right word',
      descriptionAr: 'أكمل الجملة بالكلمة الصحيحة',
      category: 'quiz'
    },
    {
      id: 'recall',
      nameEn: 'Memory Recall',
      nameAr: 'استدعاء الذاكرة',
      icon: Lightbulb,
      color: '#f59e0b',
      description: 'Remember what a word means',
      descriptionAr: 'تذكّر المعنى من الذاكرة',
      category: 'quiz'
    },
    {
      id: 'memory-game',
      nameEn: 'Memory Match',
      nameAr: 'لعبة الذاكرة',
      icon: Brain,
      color: '#f59e0b',
      description: 'Turn cards to find each picture and its Arabic word',
      descriptionAr: 'اقلب البطاقات لتجد كل صورة وكلمتها العربية',
      category: 'game',
      isGame: true
    },
    {
      id: 'color-matching',
      nameEn: 'Color Matching',
      nameAr: 'مطابقة الألوان',
      icon: PaintBucket,
      color: '#ec4899',
      description: 'Read the Arabic color and find it',
      descriptionAr: 'اقرأ اسم اللون وابحث عنه',
      category: 'game',
      isGame: true
    },
    {
      id: 'number-learning',
      nameEn: 'Number Learning',
      nameAr: 'تعلم الأرقام',
      icon: Hash,
      color: '#10b981',
      description: 'Count and pick the number',
      descriptionAr: 'عُدّ واختر الرقم',
      category: 'game',
      isGame: true
    }
  ];

  const describe = (type) => (ar ? type.descriptionAr || type.description : type.description);
  const isGenerated = selectedQuizType ? GENERATED_TYPES.includes(selectedQuizType.id) : false;

  /** The question bank in play, with per-language shaping applied. */
  const contentFor = (type, topic, generated) => {
    if (!type || !topic) return null;
    if (GENERATED_TYPES.includes(type.id)) return generated?.questions || null;
    const bank = QUIZ_CONTENT[topic.id];
    if (!bank) return null;
    if (type.id === 'multiple-choice') return bank.multipleChoice;
    if (type.id === 'fill-blanks') return bank.fillBlanks;
    if (type.id === 'recall') return bank.recall;
    if (type.id === 'scrambled-letters') return bank.scrambledWords;
    return null;
  };
  const getContent = () => contentFor(selectedQuizType, selectedTopic, generatedTest);

  /** Lay out the letter tiles for one unscramble question. */
  const setupScramble = (topic, index) => {
    const item = QUIZ_CONTENT[topic.id]?.scrambledWords?.[index];
    if (!item) return;
    setScrambledLetters(scrambleTiles(withoutSpaces(scrambleTarget(item, language))));
    setPlacedLetters([]);
  };

  /** Lay out the cards for Match Pairs. */
  const setupMatching = (topic) => {
    const matchingContent = QUIZ_CONTENT[topic.id]?.matching;
    if (!matchingContent) return;
    const pairs = [];
    matchingContent.forEach((item, index) => {
      pairs.push(
        { id: `arabic-${index}`, type: 'arabic', content: item.arabic, pairId: index },
        { id: `english-${index}`, type: 'english', content: item.english, pairId: index }
      );
    });
    setMatchingPairs(shuffle(pairs));
  };

  /** Clear everything about the attempt in progress. */
  const resetQuiz = () => {
    clearTimers();
    awardedRef.current = false;
    setCurrentQuestionIndex(0);
    setScore(0);
    setAnswers([]);
    setShowResults(false);
    setScrambledLetters([]);
    setPlacedLetters([]);
    setSelectedAnswer(null);
    setShowFeedback(false);
    setIsCorrect(false);
    setMatchingPairs([]);
    setSelectedCards([]);
    setMatchedPairs([]);
    setMismatch([]);
    setMatchTries(0);
    setShowCelebration(false);
    setEarnedPoints(0);
  };

  /**
   * Start (or restart) an attempt. Set up explicitly here rather than in an
   * effect: "Try again" on Match Pairs changed none of an effect's inputs, so
   * the retry used to open on an empty board.
   */
  const beginQuiz = (type, topic) => {
    resetQuiz();
    if (type.id === 'matching') setupMatching(topic);
    if (type.id === 'scrambled-letters') setupScramble(topic, 0);
  };

  // A language switch mid-question re-lays the tiles in the new script.
  useEffect(() => {
    if (selectedQuizType?.id === 'scrambled-letters' && selectedTopic && !showResults && !showFeedback) {
      setupScramble(selectedTopic, currentQuestionIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  /**
   * Runs once when the results screen opens: works out the percentage and
   * adds the points (success criterion 4).
   *
   * The points are added here, at the end, and not after each answer. One
   * calculation in one place is easier to test, and a wrong answer cannot
   * add points because only the number of correct answers is used.
   */
  useEffect(() => {
    // React can run an effect more than once for the same results screen.
    // awardedRef is switched on the first time, so the points for one quiz
    // can never be added twice.
    if (!showResults || !userEmail || answers.length === 0 || awardedRef.current) return;
    awardedRef.current = true;

    // answers holds one record for each question answered, so its length is
    // the number of questions. Math.round gives a whole number such as 60.
    const totalQuestions = answers.length;
    const percentage = Math.round((score / totalQuestions) * 100);
    const isMatching = selectedQuizType?.id === 'matching';
    let earned = 0;
    const award = (...args) => {
      const result = awardPoints(userEmail, ...args);
      if (result?.success) earned += result.points;
    };

    if (isMatching) {
      // You cannot fail Match Pairs, so it pays per pair plus a finish bonus
      // instead of the perfect score bonus a real test gives.
      award('MEMORY_PAIR_FOUND', score);
      award('QUIZ_COMPLETED');
    } else {
      // Bonus for the result as a whole: 50 points for 100%, 20 points for
      // a pass (70% or more), and nothing below the pass mark.
      // Boundary: 3 of 5 is 60% and gets no bonus, 4 of 5 is 80% and gets it.
      if (percentage === 100) {
        award('QUIZ_PERFECT_SCORE');
      } else if (percentage >= PASS_PERCENT) {
        award('QUIZ_COMPLETED');
      }
      // 10 points for each correct answer. score is passed as a multiplier,
      // so a quiz with no correct answers adds no points at all.
      if (score > 0) award('QUIZ_QUESTION_CORRECT', score);
      // Passing the unit test is what unlocks the next module, so it gets extra
      if (selectedQuizType?.id === 'unit-test' && percentage >= PASS_PERCENT) {
        award('TEST_PASSED');
      }
    }
    setEarnedPoints(earned);

    // One celebration at the end if they passed, not one after every answer
    if (percentage >= PASS_PERCENT) setShowCelebration(true);

    // Quiz badges. `checkAchievements` existed but was never called from
    // anywhere, so `first_quiz`, `perfect_quiz` and `quiz_master` could not
    // be earned at all.
    const history = readHistory(userEmail);
    try {
      checkAchievements(userEmail, 'quiz_completed', {
        score: percentage,
        totalQuizzes: history.length + 1,
        perfectQuizCount: history.filter((h) => h.score === 100).length
          + (percentage === 100 ? 1 : 0),
        // No per-quiz timer exists, so the speed badge is left unclaimed
        // rather than awarded on a number that is not measured. A timer
        // would also reward rushing, which is the opposite of what these
        // learners need.
        completionTime: Infinity
      });
    } catch (e) {
      console.error('Error checking quiz achievements:', e);
    }

    // Save quiz result to history
    try {
      const result = {
        quizName: historyName(selectedQuizType, selectedTopic),
        score: percentage,
        correctAnswers: score,
        totalQuestions,
        completedAt: new Date().toISOString()
      };
      // newest first, keep the last 50
      localStorage.setItem(historyKey(userEmail), JSON.stringify([result, ...history].slice(0, 50)));
    } catch (e) {
      console.error('Error saving quiz history:', e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResults, userEmail, score, answers]);

  // After an answer, the one next action takes the focus, so a keyboard user
  // presses Enter to go on and a phone scrolls the button into view.
  useEffect(() => {
    if (showFeedback && nextButtonRef.current) nextButtonRef.current.focus();
  }, [showFeedback]);

  const startGenerated = (typeId) => {
    const generated = typeId === 'quick-review'
      ? buildQuickReview(userEmail, language)
      : buildUnitTest(userEmail, language);
    setGeneratedTest(generated);
    // A synthetic topic keeps the rest of this screen (progress bar, score,
    // results) working unchanged.
    setSelectedTopic(typeId === 'quick-review'
      ? { id: 'quick-review', nameEn: 'Quick Review', nameAr: 'مراجعة سريعة', icon: RotateCcw, color: '#10b981' }
      : { id: 'unit-test', nameEn: 'Your Unit Test', nameAr: 'اختبار وحدتك', icon: ClipboardCheck, color: '#0ea5e9' });
  };

  const handleQuizTypeSelect = (type) => {
    playClickSound();

    // If it's a game, navigate to the game section instead
    if (type.isGame && onSectionSelect) {
      onSectionSelect(type.id);
      return;
    }

    if (type.locked) {
      voiceOver.speak(
        ar
          ? `أكمل ${MIN_ITEMS} عناصر على الأقل في الدروس لفتح هذا الاختبار`
          : `Finish at least ${MIN_ITEMS} items in a lesson to open this test`,
        true
      );
      return;
    }

    resetQuiz();
    setSelectedQuizType(type);
    setSelectedTopic(null);

    // The generated tests have no topic step — they already span every
    // module — so they are built the moment they are chosen.
    if (GENERATED_TYPES.includes(type.id)) {
      startGenerated(type.id);
    } else {
      setGeneratedTest(null);
    }
  };

  const handleTopicSelect = (topic) => {
    playClickSound();
    // A test topic is locked for exactly as long as its lesson is: a quiz you
    // have not been taught the material for is only a way to fail.
    if (!isTopicUnlocked(userEmail, topic.id, userRole)) {
      voiceOver.speak(lockReason(userEmail, topic.id, language, userRole), true);
      return;
    }

    beginQuiz(selectedQuizType, topic);
    setSelectedTopic(topic);
  };

  /** Leave the quiz in progress: to the topics, or for a generated test (which has none) to the list. */
  const leaveQuiz = () => {
    resetQuiz();
    if (isGenerated) {
      setSelectedQuizType(null);
      setGeneratedTest(null);
    }
    setSelectedTopic(null);
  };

  const backToAllQuizzes = () => {
    resetQuiz();
    setSelectedQuizType(null);
    setSelectedTopic(null);
    setGeneratedTest(null);
  };

  const handleCardClick = (card) => {
    // Don't allow clicking on matched cards or more than 2 cards
    if (matchedPairs.includes(card.id) || selectedCards.length >= 2) return;

    // Don't allow clicking the same card twice
    if (selectedCards.some(c => c.id === card.id)) return;

    playClickSound();
    if (card.type === 'arabic') voiceOver.speak(card.content, true);
    setMismatch([]);

    const newSelected = [...selectedCards, card];
    setSelectedCards(newSelected);

    if (newSelected.length === 2) {
      const [first, second] = newSelected;
      setMatchTries((tries) => tries + 1);

      // Check if they match (same pairId but different types)
      if (first.pairId === second.pairId && first.type !== second.type) {
        // Match found!
        playCorrectSound();
        const nextMatched = [...matchedPairs, first.id, second.id];
        later(() => {
          setMatchedPairs(nextMatched);
          setSelectedCards([]);
          setScore((value) => value + 1);

          // Check if all pairs are matched. The results screen reads
          // `answers.length` as the question count, which was never filled in
          // for matching — so it divided by zero and showed "Infinity%", and
          // the points effect (guarded on answers) never fired.
          if (nextMatched.length === matchingPairs.length) {
            const pairCount = matchingPairs.length / 2;
            setAnswers(Array.from({ length: pairCount }, (_, i) => ({ questionIndex: i, correct: true })));
            later(() => setShowResults(true), 600);
          }
        }, 400);
      } else {
        // No match: both cards say so quietly, then turn back.
        playWrongSound();
        setMismatch([first.id, second.id]);
        later(() => {
          setSelectedCards([]);
          setMismatch([]);
        }, 1000);
      }
    }
  };

  const isCardSelected = (card) => selectedCards.some(selected => selected.id === card.id);
  const isCardMatched = (card) => matchedPairs.includes(card.id);

  /**
   * Mark one answer: the score, the sound, the spoken phrase and a record
   * for the results screen. The learner then moves on with "Next" — the
   * screen no longer jumps ahead on its own after a second and a half, which
   * was too short to read "the answer is …" after a miss.
   */
  const recordAnswer = (correct, review) => {
    setIsCorrect(correct);
    setShowFeedback(true);

    // A sound and a spoken phrase after each answer. The celebration popup
    // waits for the results screen, because a popup after every one of
    // twelve questions was too many interruptions.
    if (correct) {
      setScore((value) => value + 1);
      playCorrectSound();
    } else {
      playWrongSound();
    }
    // Different wording each time so twenty answers in a row do not sound
    // like a recording (see speechPhrasing.js)
    voiceOver.speak(answerPhrase({ language, correct }), true);

    // Keep a record of every answer. The results screen uses the length
    // of this list as the number of questions.
    setAnswers((list) => [...list, { questionIndex: currentQuestionIndex, correct, ...review }]);
  };

  /** "Next": the following question, or the results after the last. */
  const goNext = () => {
    const content = getContent();
    if (!content) return;
    playClickSound();
    if (currentQuestionIndex < content.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);
      setSelectedAnswer(null);
      setShowFeedback(false);
      setIsCorrect(false);
      if (selectedQuizType.id === 'scrambled-letters') setupScramble(selectedTopic, nextIndex);
    } else {
      setShowResults(true);
    }
  };

  /** What the results screen shows for a missed question. */
  const reviewFor = (item, answerText) => {
    if (isGenerated) {
      return {
        arabic: item.promptArabic || null,
        prompt: item.promptArabic ? null : item.prompt,
        answer: answerText
      };
    }
    if (selectedQuizType.id === 'fill-blanks') {
      const shaped = localizedFillBlank(selectedTopic.id, item, currentQuestionIndex, language);
      return { arabic: item.arabic, prompt: shaped.sentence.replace(BLANK, answerText), answer: answerText };
    }
    return { arabic: item.arabic, prompt: null, answer: answerText };
  };

  /**
   * Runs when the learner taps an answer (Algorithm 2).
   * It marks the answer and shows the feedback with a "Next" button.
   */
  const handleAnswerSelect = (answerIndex, correctIndex, options) => {
    // Guard clause. While the feedback is on screen this question has
    // already been answered, so any extra tap is ignored. Without it, a
    // child who taps quickly could be marked several times for one question.
    if (showFeedback) return;

    const content = getContent();
    const item = content?.[currentQuestionIndex];
    if (!item) return;

    setSelectedAnswer(answerIndex);
    // Two positions are compared, not two pieces of text. Comparing text
    // could fail because of a space or an Arabic vowel mark. The Arabic
    // version of a question lists its options in its own order, so the
    // screen passes the correct position for the version on show.
    recordAnswer(correctIndex === answerIndex, reviewFor(item, options[correctIndex]));
  };

  const scrambledTarget = () => {
    const item = QUIZ_CONTENT[selectedTopic.id]?.scrambledWords?.[currentQuestionIndex];
    return item ? scrambleTarget(item, language) : '';
  };

  const handleScrambledSubmit = () => {
    if (showFeedback || scrambledLetters.length > 0) return;
    const target = scrambledTarget();
    const built = placedLetters.map((tile) => tile.letter).join('');
    const correct = built.toLowerCase() === withoutSpaces(target).toLowerCase();
    const item = QUIZ_CONTENT[selectedTopic.id].scrambledWords[currentQuestionIndex];
    recordAnswer(correct, { arabic: item.arabic, prompt: null, answer: target });
  };

  const handleLetterClick = (tile) => {
    if (showFeedback) return;
    playClickSound();
    setPlacedLetters([...placedLetters, tile]);
    setScrambledLetters(scrambledLetters.filter((t) => t.id !== tile.id));
  };

  /** Take back one placed letter (the tapped one, or the last). */
  const handleUnplace = (tile = placedLetters[placedLetters.length - 1]) => {
    if (showFeedback || !tile) return;
    playClickSound();
    setPlacedLetters(placedLetters.filter((t) => t.id !== tile.id));
    setScrambledLetters([...scrambledLetters, tile]);
  };

  const backLabel = ar ? 'رجوع' : 'Back';
  // The back arrow points the way the page reads.
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const iconProps = { size: 20, strokeWidth: 1.75, 'aria-hidden': true };

  const backButton = (onBack) => (
    <button type="button" className="quiz-back" onClick={() => { playClickSound(); onBack(); }}>
      <BackIcon size={18} strokeWidth={1.75} aria-hidden="true" />
      {backLabel}
    </button>
  );

  /** Keyboard activation for the tiles, which are divs with role="button". */
  const onTileKey = (handler) => (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handler();
    }
  };

  // One entrance for the page's content: a short fade and rise.
  const enter = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
  };

  /** A tile in the same shape as the home page's lesson tiles. */
  const renderTile = (type, withArt = true) => {
    const Icon = type.locked ? Lock : type.icon;
    // A strip of the activity's own material (LessonArt) on full tiles; the
    // icon stays for locked tiles, the featured rows and phone-width rows.
    const art = withArt && !type.locked && hasLessonArt(type.id);
    return (
      <motion.div
        key={type.id}
        className={`quiz-tile ${type.locked ? 'is-locked' : ''}`}
        role="button"
        tabIndex={0}
        aria-disabled={!!type.locked}
        onClick={() => handleQuizTypeSelect(type)}
        onKeyDown={onTileKey(() => handleQuizTypeSelect(type))}
        whileTap={type.locked ? undefined : { scale: 0.98 }}
        style={{ '--tile-accent': type.color }}
      >
        {art && <LessonArt id={type.id} />}
        <div className={`quiz-tile-icon${art ? ' has-art' : ''}`}><Icon {...iconProps} /></div>
        <div className="quiz-tile-text">
          <h4 className="quiz-tile-name">{ar ? type.nameAr : type.nameEn}</h4>
          <p className="quiz-tile-description">{describe(type)}</p>
        </div>
      </motion.div>
    );
  };

  // Render Quiz Type Selection
  if (!selectedQuizType) {
    const featuredOptions = quizTypes.filter(type => type.featured);
    const quizOptions = quizTypes.filter(type => type.category === 'quiz' && !type.featured);
    const gameOptions = quizTypes.filter(type => type.category === 'game');

    return (
      <div className="quiz-center">
        <motion.div {...enter}>
          <header className="quiz-page-header mz-sky">
            <h2 className="quiz-page-title">{ar ? 'اختبر نفسك' : 'Test Yourself'}</h2>
            <p className="quiz-page-subtitle">
              {ar ? 'اختر اختباراً أو لعبة' : 'Pick a quiz or a game'}
            </p>
          </header>

          {/* Built from what the learner has finished, so they come first and
              sit apart from the fixed question banks. */}
          <section className="quiz-group" aria-labelledby="quiz-group-review">
            <h3 className="quiz-group-title" id="quiz-group-review">
              {ar ? 'من تعلّمك' : 'From your learning'}
            </h3>
            <div className="quiz-grid quiz-grid--featured">
              {featuredOptions.map((type) => renderTile(type, false))}
            </div>
            {!hasEnoughCompleted && onSectionSelect && (
              <button
                type="button"
                className="quiz-inline-link"
                onClick={() => { playClickSound(); onSectionSelect('learn'); }}
              >
                {ar ? 'اذهب إلى الدروس' : 'Go to the lessons'}
                <NextIcon size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </section>

          <section className="quiz-group" aria-labelledby="quiz-group-quizzes">
            <h3 className="quiz-group-title" id="quiz-group-quizzes">
              {ar ? 'الاختبارات' : 'Quizzes'}
            </h3>
            <div className="quiz-grid">
              {quizOptions.map((type) => renderTile(type))}
            </div>
          </section>

          <section className="quiz-group" aria-labelledby="quiz-group-games">
            <h3 className="quiz-group-title" id="quiz-group-games">
              {ar ? 'الألعاب' : 'Games'}
            </h3>
            <div className="quiz-grid">
              {gameOptions.map((type) => renderTile(type))}
            </div>
          </section>
        </motion.div>
      </div>
    );
  }

  // Render Topic Selection
  if (!selectedTopic) {
    const history = readHistory(userEmail);
    return (
      <div className="quiz-center">
        <motion.div {...enter}>
          {backButton(backToAllQuizzes)}
          <header className="quiz-page-header mz-sky">
            <h2 className="quiz-page-title">
              {ar ? selectedQuizType.nameAr : selectedQuizType.nameEn}
            </h2>
            <p className="quiz-page-subtitle">{ar ? 'اختر موضوعاً' : 'Pick a topic'}</p>
          </header>

          <div className="quiz-grid quiz-grid--topics">
            {TOPICS.map((topic) => {
              // A topic locks and unlocks with its lesson — see
              // moduleUnlockUtils.js. The reason sits under the name, so a
              // locked tile explains itself instead of just refusing to open.
              const locked = !isTopicUnlocked(userEmail, topic.id, userRole);
              const reason = locked
                ? lockReason(userEmail, topic.id, language, userRole)
                : '';
              const Icon = locked ? Lock : topic.icon;
              // The best earlier result for this quiz on this topic, so the
              // tile shows where the learner stands.
              const name = historyName(selectedQuizType, topic);
              const best = history
                .filter((entry) => entry.quizName === name)
                .reduce((top, entry) => Math.max(top, entry.score), -1);

              return (
                <motion.div
                  key={topic.id}
                  className={`quiz-tile ${locked ? 'is-locked' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-disabled={locked}
                  title={reason || undefined}
                  onClick={() => handleTopicSelect(topic)}
                  onKeyDown={onTileKey(() => handleTopicSelect(topic))}
                  whileTap={locked ? undefined : { scale: 0.98 }}
                  style={{ '--tile-accent': topic.color }}
                >
                  {!locked && hasLessonArt(topic.id) && <LessonArt id={topic.id} />}
                  <div className={`quiz-tile-icon${!locked && hasLessonArt(topic.id) ? ' has-art' : ''}`}><Icon {...iconProps} /></div>
                  <div className="quiz-tile-text">
                    <h4 className="quiz-tile-name">{ar ? topic.nameAr : topic.nameEn}</h4>
                    {locked && <p className="quiz-tile-description">{reason}</p>}
                    {!locked && best >= 0 && (
                      <p className={`quiz-tile-description quiz-tile-best ${best >= PASS_PERCENT ? 'is-passed' : ''}`}>
                        {best >= PASS_PERCENT && <StarMark size={14} className="earned-star" />}
                        {ar ? `أفضل نتيجة ${best}%` : `Best ${best}%`}
                      </p>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    );
  }

  // Render Results
  if (showResults) {
    const totalQuestions = answers.length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    // The same threshold the curriculum uses to unlock the next module, read
    // from one place so the two can never disagree about what "passed" means.
    const passed = percentage >= PASS_PERCENT;
    const missed = answers.filter((answer) => !answer.correct);
    const lesson = TOPIC_LESSON[selectedTopic.id];
    const topicName = ar ? selectedTopic.nameAr : selectedTopic.nameEn;
    const canOpenLesson = !!onSectionSelect && (isGenerated || (lesson && isTopicUnlocked(userEmail, lesson, userRole)));
    const openLesson = () => {
      playClickSound();
      onSectionSelect(isGenerated ? 'learn' : lesson);
    };
    const retry = () => {
      playClickSound();
      beginQuiz(selectedQuizType, selectedTopic);
      // A retake of a generated test is regenerated, not replayed: the
      // learner may have finished more since, and a reshuffle stops it
      // being the same paper twice.
      if (isGenerated) startGenerated(selectedQuizType.id);
    };

    // One suggested next step, in words, under the score.
    let nextStep;
    if (!passed) {
      nextStep = canOpenLesson
        ? (ar ? `الخطوة التالية: راجع ${isGenerated ? 'الدروس' : `درس ${topicName}`}، ثم حاول مرة أخرى.` : `Next step: look over the ${isGenerated ? 'lessons' : `${topicName} lesson`}, then try once more.`)
        : (ar ? 'الخطوة التالية: حاول مرة أخرى عندما تكون مستعداً.' : 'Next step: try once more when you are ready.');
    } else if (percentage === 100) {
      nextStep = ar ? 'كل الإجابات صحيحة. جرّب موضوعاً آخر أو نوع اختبار مختلفاً.' : 'Every answer right. Try another topic or a different kind of quiz next.';
    } else {
      nextStep = ar ? 'الخطوة التالية: راجع ما فاتك أدناه، ثم جرّب موضوعاً آخر.' : 'Next step: look over what you missed below, then try another topic.';
    }

    return (
      <div className="quiz-center">
        <motion.div className="quiz-panel quiz-results" {...enter}>
          <h2 className="quiz-results-title">
            {ar ? 'النتيجة' : 'Your result'}
          </h2>

          <div className={`quiz-results-score ${passed ? 'is-passed' : ''}`}>
            <span className="quiz-results-percent">{percentage}%</span>
            <span className="quiz-results-fraction">
              {selectedQuizType.id === 'matching'
                ? (ar ? `${score} من ${totalQuestions} أزواج في ${arCount(matchTries, 'محاولة واحدة', 'محاولتين', 'محاولات', 'محاولة')}` : `${score} of ${totalQuestions} pairs in ${matchTries} tries`)
                : (ar ? `${score} من ${totalQuestions} صحيحة` : `${score} of ${totalQuestions} correct`)}
            </span>
          </div>

          <p className="quiz-results-message">
            {passed && <StarMark size={16} className="earned-star" />}
            {passed
              ? (ar ? 'نجحت في هذا الاختبار' : 'You passed this quiz')
              : (ar
                  ? `تحتاج ${PASS_PERCENT}% للنجاح`
                  : `You need ${PASS_PERCENT}% to pass`)}
          </p>

          {earnedPoints > 0 && (
            <p className="quiz-results-points">
              <StarMark size={14} className="earned-star" />
              {ar ? arPoints(earnedPoints) : `+${earnedPoints} points`}
            </p>
          )}

          <p className="results-next-step">{nextStep}</p>

          {/* What was missed, with the right answer beside it. A bare "2
              wrong" gives a learner nothing to go and look at. */}
          {missed.length > 0 && (
            <section className="quiz-review" aria-labelledby="quiz-review-title">
              <h3 className="quiz-review-title" id="quiz-review-title">
                {ar ? 'راجع هذه' : 'To look at again'}
              </h3>
              <ul className="quiz-review-list">
                {missed.map((entry) => {
                  const answerIsArabic = !!transliterate(entry.answer);
                  // When the answer is the Arabic itself (an Arabic sentence's
                  // blank, a word to unscramble), say it once, not twice.
                  const repeats = !!entry.arabic && sameArabic(entry.arabic, entry.answer);
                  const showArabic = entry.arabic && !(repeats && entry.prompt);
                  const showAnswer = !(repeats && !entry.prompt);
                  return (
                    <li className="quiz-review-item" key={entry.questionIndex}>
                      <div className="quiz-review-question">
                        {showArabic && (
                          <>
                            <span className="mz-arabic-display quiz-review-arabic" lang="ar" dir="rtl">{entry.arabic}</span>
                            <span className="quiz-review-phonetic">{transliterate(entry.arabic)}</span>
                          </>
                        )}
                        {entry.prompt && <span className="quiz-review-prompt"><bdi>{entry.prompt}</bdi></span>}
                      </div>
                      {showAnswer && (
                        <div className="quiz-review-answer">
                          <Check size={16} strokeWidth={2} aria-hidden="true" />
                          <span className="quiz-review-answer-label">{ar ? 'الإجابة:' : 'Answer:'}</span>
                          <bdi
                            className={answerIsArabic ? 'mz-arabic-display quiz-review-answer-arabic' : undefined}
                            lang={answerIsArabic ? 'ar' : undefined}
                          >
                            {entry.answer}
                          </bdi>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* What the generated test actually covered. Without this the score
              is a bare number with no scope attached. */}
          {isGenerated && (
            <p className="results-coverage">
              {ar
                ? `بُني هذا الاختبار من ${arCount(completed.total, 'عنصر واحد', 'عنصرين', 'عناصر', 'عنصراً')} أكملتها: ${arCount(completed.alphabet, 'حرف واحد', 'حرفان', 'أحرف', 'حرفاً')}، ${arCount(completed.colors, 'لون واحد', 'لونان', 'ألوان', 'لوناً')}، ${arCount(completed.words, 'كلمة واحدة', 'كلمتان', 'كلمات', 'كلمة')}، ${arCount(completed.sentences, 'جملة واحدة', 'جملتان', 'جمل', 'جملة')}.`
                : `Built from the ${completed.total} items you have finished: ${completed.alphabet} letters, ${completed.colors} colors, ${completed.words} words, ${completed.sentences} sentences.`}
            </p>
          )}

          <div className="quiz-actions">
            {passed ? (
              <>
                {!selectedQuizType.noTopic && (
                  <button type="button" className="quiz-btn quiz-btn--primary" onClick={() => { playClickSound(); resetQuiz(); setSelectedTopic(null); }}>
                    {ar ? 'موضوع آخر' : 'Another topic'}
                    <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
                <button type="button" className={`quiz-btn ${selectedQuizType.noTopic ? 'quiz-btn--primary' : ''}`} onClick={() => { playClickSound(); backToAllQuizzes(); }}>
                  {ar ? 'كل الاختبارات' : 'All quizzes'}
                </button>
                <button type="button" className="quiz-btn" onClick={retry}>
                  <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
                  {ar ? 'إعادة المحاولة' : 'Try again'}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="quiz-btn quiz-btn--primary" onClick={retry}>
                  <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
                  {ar ? 'إعادة المحاولة' : 'Try again'}
                </button>
                {canOpenLesson && (
                  <button type="button" className="quiz-btn" onClick={openLesson}>
                    <BookOpen size={18} strokeWidth={1.75} aria-hidden="true" />
                    {isGenerated
                      ? (ar ? 'الدروس' : 'Lessons')
                      : (ar ? `درس ${topicName}` : `${topicName} lesson`)}
                  </button>
                )}
                <button type="button" className="quiz-btn" onClick={() => { playClickSound(); backToAllQuizzes(); }}>
                  {ar ? 'كل الاختبارات' : 'All quizzes'}
                </button>
              </>
            )}
          </div>
        </motion.div>

        <CelebrationPopup
          show={showCelebration}
          language={language}
          userEmail={userEmail}
          message={ar ? 'أحسنت، نجحت في الاختبار' : 'You passed the quiz'}
          onClose={closeCelebration}
        />
      </div>
    );
  }

  const errorScreen = (message, onBack) => (
    <div className="quiz-center">
      <div className="quiz-panel quiz-error">
        <p>{message}</p>
        <button type="button" className="quiz-btn quiz-btn--primary" onClick={onBack}>
          {ar ? 'رجوع' : 'Go back'}
        </button>
      </div>
    </div>
  );

  // Handle matching game separately
  if (selectedQuizType.id === 'matching') {
    const matchingContent = QUIZ_CONTENT[selectedTopic.id]?.matching;

    if (!matchingContent) {
      return errorScreen(
        ar ? 'هذا الاختبار غير متوفر حاليًا' : 'This quiz is not available yet',
        leaveQuiz
      );
    }

    return (
      <div className="quiz-center">
        <motion.div className="quiz-panel" {...enter}>
          <div className="quiz-progress-header">
            {backButton(leaveQuiz)}
            <span className="quiz-step">
              {ar
                ? `${score} من ${matchingContent.length} أزواج`
                : `${score} of ${matchingContent.length} pairs`}
            </span>
          </div>
          <div
            className="quiz-progress-track"
            role="progressbar"
            aria-label={ar ? 'الأزواج التي وجدتها' : 'Pairs found'}
            aria-valuemin={0}
            aria-valuemax={matchingContent.length}
            aria-valuenow={score}
          >
            <div className="quiz-progress-fill" style={{ width: `${(score / matchingContent.length) * 100}%` }} />
          </div>

          <h3 className="quiz-question-text">
            {ar ? 'طابق كل كلمة عربية مع معناها' : 'Match each Arabic word to its meaning'}
          </h3>

          <div className="matching-grid">
            {matchingPairs.map((card) => {
              const matched = isCardMatched(card);
              const selected = isCardSelected(card);
              const missedPair = mismatch.includes(card.id);
              const phonetic = card.type === 'arabic' ? transliterate(card.content) : '';
              return (
                <motion.div
                  key={card.id}
                  className={`matching-card ${selected ? 'selected' : ''} ${matched ? 'matched' : ''} ${missedPair ? 'mismatch' : ''}`}
                  role="button"
                  tabIndex={matched ? -1 : 0}
                  aria-pressed={selected}
                  aria-disabled={matched || undefined}
                  onClick={() => handleCardClick(card)}
                  onKeyDown={onTileKey(() => handleCardClick(card))}
                  whileTap={!matched ? { scale: 0.97 } : undefined}
                >
                  <div className="card-content">
                    <span className={card.type === 'arabic' ? 'mz-arabic-display matching-arabic' : ''} lang={card.type === 'arabic' ? 'ar' : undefined}>
                      {card.content}
                    </span>
                    {/* Arabic cards carry their phonetic spelling, so matching is
                        reading rather than shape-matching. */}
                    {phonetic && <span className="card-phonetic">{phonetic}</span>}
                  </div>
                  {matched && (
                    <span className="match-check" aria-hidden="true">
                      <Check size={16} strokeWidth={2} />
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>

          <p className="quiz-score matching-status" aria-live="polite">
            {mismatch.length > 0
              ? (ar ? 'ليس زوجاً، جرّب بطاقة أخرى' : 'Not a pair, try another card')
              : (ar ? 'اختر كلمة عربية ثم معناها' : 'Pick an Arabic word, then its meaning')}
          </p>
        </motion.div>
      </div>
    );
  }

  // Render Quiz Questions
  const content = getContent();
  const currentQuestion = content?.[currentQuestionIndex];

  if (!content || !currentQuestion) {
    // The generated tests fail differently from the fixed quizzes: there is
    // nothing wrong with them, the learner just has not finished enough yet.
    // Saying "not available" would read as a bug, so it says what to do.
    return errorScreen(
      isGenerated
        ? (ar
            ? `أكمل ${MIN_ITEMS} عناصر على الأقل في أي درس، ثم سيبنى اختبارك منها.`
            : `Finish at least ${MIN_ITEMS} items in any lesson, and your test will be built from them.`)
        : (ar ? 'هذا الاختبار غير متوفر حاليًا' : 'This quiz is not available yet'),
      backToAllQuizzes
    );
  }

  /** The Arabic being tested: big, in the reading face, tap to hear it. */
  const speakable = (text) => (
    <div
      className="quiz-speakable"
      role="button"
      tabIndex={0}
      title={ar ? 'انقر لسماع النطق' : 'Tap to hear it'}
      aria-label={ar ? `${text}، انقر لسماع النطق` : `${text}, tap to hear it`}
      onClick={() => voiceOver.speak(text, true)}
      onKeyDown={onTileKey(() => voiceOver.speak(text, true))}
    >
      <span className="mz-arabic-display quiz-arabic" lang="ar">{text}</span>
      <span className="quiz-speak-hint" aria-hidden="true">
        <Volume2 size={18} strokeWidth={1.75} />
      </span>
    </div>
  );

  /**
   * The Arabic a question is about, and its phonetic line.
   *
   * When the answer IS that Arabic — "the sound ba is written as …", or an
   * Arabic sentence whose blank is the word on show — printing it above the
   * choices hands the answer over. The learner hears it instead, and sees it
   * once they have answered. Likewise a phonetic line that spells the answer
   * (always so for letter names) waits until the question is answered.
   */
  const renderPrompt = (arabic, answer, phonetic = transliterate(arabic)) => {
    if (!arabic) return null;
    if (!showFeedback && sameArabic(arabic, answer)) {
      return (
        <div className="quiz-listen-wrap">
          <button
            type="button"
            className="quiz-listen"
            onClick={() => voiceOver.speak(arabic, true)}
          >
            <Volume2 size={28} strokeWidth={1.75} aria-hidden="true" />
            {ar ? 'استمع' : 'Listen'}
          </button>
        </div>
      );
    }
    const hidePhonetic = !showFeedback
      && (selectedTopic?.id === 'alphabet' || phoneticGivesAway(phonetic, answer));
    return (
      <>
        {speakable(arabic)}
        {phonetic && (
          <div className={`quiz-phonetic ${hidePhonetic ? 'is-hidden' : ''}`} aria-hidden={hidePhonetic || undefined}>
            {phonetic}
          </div>
        )}
      </>
    );
  };

  const renderOptions = (options, correctIndex) => (
    <div className="options-grid">
      {options.map((option, index) => {
        const phonetic = transliterate(option);
        const chosen = selectedAnswer === index;
        const reveal = showFeedback && !isCorrect && index === correctIndex;
        const state = chosen ? (isCorrect ? 'correct' : 'incorrect') : '';
        return (
          <button
            type="button"
            key={index}
            className={`option-btn ${state} ${reveal ? 'reveal' : ''}`}
            onClick={() => handleAnswerSelect(index, correctIndex, options)}
            disabled={showFeedback}
          >
            {(state === 'correct' || reveal) && (
              <Check className="option-mark" size={18} strokeWidth={2} aria-hidden="true" />
            )}
            {state === 'incorrect' && (
              <X className="option-mark" size={18} strokeWidth={2} aria-hidden="true" />
            )}
            <span className="option-label">
              {/* Options in Arabic script get the reading face. Their phonetic
                  line appears once the question is answered: these questions
                  ask "which one says ba?", and "baa" printed under ب would
                  turn reading Arabic into matching Latin letters. The line
                  keeps its space meanwhile, so nothing jumps. */}
              <span className={phonetic ? 'mz-arabic-display option-arabic' : undefined} lang={phonetic ? 'ar' : undefined}>
                {option}
              </span>
              {phonetic && (
                <span className={`option-phonetic ${showFeedback ? '' : 'is-hidden'}`} aria-hidden={!showFeedback || undefined}>
                  {phonetic}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );

  const isLast = currentQuestionIndex === content.length - 1;

  /** Right or wrong, said once and calmly, then the one next action. */
  const renderFeedback = (correctAnswerText) => showFeedback && (
    <motion.div
      className={`feedback ${isCorrect ? 'correct' : 'incorrect'}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <p className="feedback-text" role="status">
        {isCorrect
          ? <Check size={18} strokeWidth={2} aria-hidden="true" />
          : <X size={18} strokeWidth={2} aria-hidden="true" />}
        <span>
          {isCorrect
            ? (ar ? 'صحيح' : 'Correct')
            : (
              <>
                {ar ? 'ليس تماماً، الإجابة: ' : 'Not quite, the answer is '}
                <bdi className={transliterate(correctAnswerText) ? 'mz-arabic-display feedback-arabic' : undefined}>
                  {correctAnswerText}
                </bdi>
              </>
            )}
        </span>
      </p>
      <button
        type="button"
        ref={nextButtonRef}
        className="quiz-next-btn"
        onClick={goNext}
      >
        {isLast
          ? (ar ? 'اعرض نتيجتي' : 'See my result')
          : (ar ? 'السؤال التالي' : 'Next question')}
        <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </motion.div>
  );

  const hint = (text) => (
    <p className="hint-text">
      <Lightbulb size={16} strokeWidth={1.75} aria-hidden="true" />
      {hintText(text, language)}
    </p>
  );

  const fillBlank = selectedQuizType.id === 'fill-blanks'
    ? localizedFillBlank(selectedTopic.id, currentQuestion, currentQuestionIndex, language)
    : null;

  /** The blank, drawn as a ruled gap, or filled in once answered. */
  const renderSentence = (sentence, answer) => {
    const [before, after] = sentence.split(BLANK);
    return (
      <>
        {before}
        <span className={`quiz-blank ${showFeedback ? 'is-filled' : ''}`}>
          {showFeedback ? <bdi>{answer}</bdi> : <span className="sr-only">{ar ? 'فراغ' : 'blank'}</span>}
        </span>
        {after}
      </>
    );
  };

  return (
    <div className="quiz-center">
      <motion.div className="quiz-panel" {...enter}>
        {/* Where you are: a step count and a thin bar, nothing louder. */}
        <div className="quiz-progress-header">
          {backButton(leaveQuiz)}
          <span className="quiz-step">
            {ar
              ? `السؤال ${currentQuestionIndex + 1} من ${content.length}`
              : `Question ${currentQuestionIndex + 1} of ${content.length}`}
          </span>
        </div>
        <div
          className="quiz-progress-track"
          role="progressbar"
          aria-label={ar ? 'الأسئلة المجابة' : 'Questions answered'}
          aria-valuemin={0}
          aria-valuemax={content.length}
          aria-valuenow={answers.length}
        >
          <div
            className="quiz-progress-fill"
            style={{ width: `${(answers.length / content.length) * 100}%` }}
          />
        </div>

        {/* Quiz Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestionIndex}
            className="quiz-question-container"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Generated tests — built from the learner's completed items. */}
            {isGenerated && (
              <div className="quiz-question">
                {/* Phonetic spelling under every piece of Arabic script —
                    a learner who cannot read the script yet has no way in
                    without it (unless it would give the answer away). */}
                {renderPrompt(
                  currentQuestion.promptArabic,
                  currentQuestion.options[currentQuestion.correct],
                  currentQuestion.hint || transliterate(currentQuestion.promptArabic)
                )}
                <h3 className="quiz-question-text">{currentQuestion.prompt}</h3>
                {renderOptions(currentQuestion.options, currentQuestion.correct)}
                {renderFeedback(currentQuestion.options[currentQuestion.correct])}
              </div>
            )}

            {/* Multiple Choice Quiz */}
            {selectedQuizType.id === 'multiple-choice' && (
              <div className="quiz-question">
                {renderPrompt(currentQuestion.arabic, currentQuestion.options[currentQuestion.correct])}
                <h3 className="quiz-question-text">{questionText(selectedTopic.id, currentQuestion, language)}</h3>
                {renderOptions(currentQuestion.options, currentQuestion.correct)}
                {renderFeedback(currentQuestion.options[currentQuestion.correct])}
              </div>
            )}

            {/* Scrambled Letters Quiz */}
            {selectedQuizType.id === 'scrambled-letters' && (
              <div className="quiz-question scrambled-quiz">
                {renderPrompt(currentQuestion.arabic, scrambleTarget(currentQuestion, language))}
                {hint(currentQuestion.hint)}
                <h3 className="quiz-question-text">
                  {selectedTopic.id === 'alphabet'
                    ? (ar ? 'رتّب الحروف لتكتب اسم هذا الحرف' : 'Put the letters in order to spell its name')
                    : (ar ? 'رتّب الحروف لتكوين الكلمة' : 'Put the letters in order')}
                </h3>

                {/* The answer so far. Tapping a placed letter sends it back. */}
                <div
                  className={`answer-display ${ar ? 'answer-display--arabic' : ''} ${showFeedback ? (isCorrect ? 'is-correct' : 'is-wrong') : ''}`}
                  dir={ar ? 'rtl' : 'ltr'}
                  aria-live="polite"
                >
                  {placedLetters.length === 0 ? (
                    <span className="quiz-placeholder">
                      {ar ? 'اضغط على الحروف أدناه' : 'Tap the letters below'}
                    </span>
                  ) : (
                    <span className={`answer-word ${ar ? 'mz-arabic-display' : ''}`} lang={ar ? 'ar' : undefined}>
                      {placedLetters.map((tile) => tile.letter).join('')}
                    </span>
                  )}
                </div>

                <div className="scrambled-letters" dir={ar ? 'rtl' : 'ltr'}>
                  {scrambledLetters.map((tile) => (
                    <button
                      type="button"
                      key={tile.id}
                      className={`letter-btn ${ar ? 'mz-arabic-display' : ''}`}
                      lang={ar ? 'ar' : undefined}
                      onClick={() => handleLetterClick(tile)}
                      disabled={showFeedback}
                    >
                      {tile.letter}
                    </button>
                  ))}
                </div>

                {!showFeedback && (
                  <div className="quiz-actions">
                    <button
                      type="button"
                      className="quiz-btn"
                      onClick={() => handleUnplace()}
                      disabled={placedLetters.length === 0}
                    >
                      <Delete size={18} strokeWidth={1.75} aria-hidden="true" className="quiz-icon-directional" />
                      {ar ? 'تراجع عن حرف' : 'Undo letter'}
                    </button>
                    <button
                      type="button"
                      className="quiz-btn quiz-btn--primary"
                      onClick={handleScrambledSubmit}
                      disabled={scrambledLetters.length > 0}
                    >
                      <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                      {ar ? 'تحقق' : 'Check'}
                    </button>
                  </div>
                )}

                {renderFeedback(scrambleTarget(currentQuestion, language))}
              </div>
            )}

            {/* Recall Quiz - Multiple Choice */}
            {selectedQuizType.id === 'recall' && (
              <div className="quiz-question">
                {renderPrompt(currentQuestion.arabic, currentQuestion.options[currentQuestion.correct])}
                {hint(currentQuestion.hint)}
                <h3 className="quiz-question-text">
                  {ar ? 'ما معنى هذه الكلمة؟' : 'What does this mean?'}
                </h3>
                {renderOptions(currentQuestion.options, currentQuestion.correct)}
                {renderFeedback(currentQuestion.options[currentQuestion.correct])}
              </div>
            )}

            {/* Fill in the Blanks Quiz */}
            {selectedQuizType.id === 'fill-blanks' && fillBlank && (
              <div className="quiz-question">
                {renderPrompt(currentQuestion.arabic, fillBlank.options[fillBlank.correct])}
                <h3 className="quiz-question-text" dir={ar ? 'rtl' : 'ltr'}>
                  {renderSentence(fillBlank.sentence, fillBlank.options[fillBlank.correct])}
                </h3>
                {renderOptions(fillBlank.options, fillBlank.correct)}
                {renderFeedback(fillBlank.options[fillBlank.correct])}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <p className="quiz-score">
          {ar ? 'الإجابات الصحيحة' : 'Correct so far'}{' '}
          <span className="quiz-score-value">{score}/{content.length}</span>
        </p>
      </motion.div>
    </div>
  );
};

export default QuizCenter;
