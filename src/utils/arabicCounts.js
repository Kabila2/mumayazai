// src/utils/arabicCounts.js — The right Arabic noun after a number
//
// Arabic changes the counted noun with the number: 1 يوم, 2 يومان,
// 3–10 أيام (plural), 11–99 يومًا (singular, accusative), 100 يوم. Writing
// "أيام" after every number reads as a mistake to an Arabic-speaking parent
// ("30 أيام"), so the few places that put a count next to a word go through
// here. Categories follow CLDR's Arabic plural rules.

/** 'zero' | 'one' | 'two' | 'few' | 'many' | 'other' for a whole number. */
export const arPluralCategory = (value) => {
  const n = Math.abs(Math.trunc(Number(value) || 0));
  const lastTwo = n % 100;
  if (n === 0) return 'zero';
  if (n === 1) return 'one';
  if (n === 2) return 'two';
  if (lastTwo >= 3 && lastTwo <= 10) return 'few';
  if (lastTwo >= 11 && lastTwo <= 99) return 'many';
  return 'other';
};

/**
 * The noun to print AFTER a figure shown on its own ("4" then "أيام"), as in
 * a big counter. One and two keep the singular here, because "2 يومان" would
 * say "two" twice.
 */
const UNIT_WORDS = {
  day: { few: 'أيام', many: 'يومًا', rest: 'يوم' },
  point: { few: 'نقاط', many: 'نقطة', rest: 'نقطة' },
  activity: { few: 'أنشطة', many: 'نشاطًا', rest: 'نشاط' }
};

export const arUnit = (count, noun) => {
  const words = UNIT_WORDS[noun];
  if (!words) return '';
  const category = arPluralCategory(count);
  if (category === 'few') return words.few;
  if (category === 'many') return words.many;
  return words.rest;
};

/** A whole phrase, number included: "يوم واحد", "يومان", "5 أيام", "30 يومًا". */
const PHRASES = {
  day: { one: 'يوم واحد', two: 'يومان' },
  point: { one: 'نقطة واحدة', two: 'نقطتان' },
  activity: { one: 'نشاط واحد', two: 'نشاطان' }
};

export const arCount = (count, noun) => {
  const category = arPluralCategory(count);
  const phrase = PHRASES[noun]?.[category];
  if (phrase) return phrase;
  return `${count} ${arUnit(count, noun)}`;
};

const arabicCounts = { arPluralCategory, arUnit, arCount };

export default arabicCounts;
