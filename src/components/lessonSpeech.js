/**
 * Say a piece of Arabic out loud, in an Arabic voice, whatever language the
 * interface is in.
 *
 * WHY THIS EXISTS
 * The lessons used `useVoiceOver(language)` for their Listen buttons. In the
 * English interface that hook picks an English voice, and an English voice
 * reading Arabic script either says nothing or spells out noise — so the
 * Listen button on "كِتَاب" was silent for exactly the learners who most need
 * to hear it. The alphabet lesson already pinned an Arabic voice for this
 * reason (see ArabicAlphabetLearning.js); this gives the other lessons the
 * same behaviour without each one re-implementing voice lookup.
 *
 * A Listen button is something the learner pressed on purpose, so it speaks
 * even when automatic read-aloud is switched off in the Comfort panel (that
 * switch is about announcements nobody asked for).
 */

const cachedVoices = { ar: null, en: null };

const VOICE_TESTS = {
  ar: [(v) => /^ar[-_]SA/i.test(v.lang || ''), (v) => /^ar/i.test(v.lang || ''), (v) => /arabic/i.test(v.name || '')],
  en: [(v) => /^en[-_](US|GB)/i.test(v.lang || ''), (v) => /^en/i.test(v.lang || '')]
};

const pickVoice = (lang) => {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  if (cachedVoices[lang]) return cachedVoices[lang];
  const voices = window.speechSynthesis.getVoices() || [];
  let found = null;
  (VOICE_TESTS[lang] || []).some((test) => { found = voices.find(test) || null; return !!found; });
  cachedVoices[lang] = found;
  return found;
};

if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.addEventListener) {
  // Voices load late in Chrome; forget the cached miss once they arrive.
  window.speechSynthesis.addEventListener('voiceschanged', () => { cachedVoices.ar = null; cachedVoices.en = null; });
}

/** True when this browser can speak at all. */
export const canSpeak = () =>
  typeof window !== 'undefined' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function';

/**
 * Speak `text` in the given language ('ar' or 'en'). Cancels anything
 * already being said unless `queue` is set, so two voices never overlap.
 * Returns the utterance (or null when speech is not available) so a caller
 * can listen for its end.
 */
export const speakIn = (lang, text, { rate = 0.8, onEnd, queue = false } = {}) => {
  if (!text || !canSpeak()) return null;
  try {
    if (!queue) window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(String(text));
    utterance.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
    utterance.rate = rate;
    const voice = pickVoice(lang === 'ar' ? 'ar' : 'en');
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return utterance;
  } catch (error) {
    return null;
  }
};

/** Speak Arabic content in an Arabic voice. */
export const speakArabic = (text, options) => speakIn('ar', text, options);

/** Stop whatever is being said. */
export const stopSpeaking = () => {
  try {
    if (canSpeak()) window.speechSynthesis.cancel();
  } catch (error) {
    // Nothing to stop.
  }
};
