// src/components/OnboardingSetup.js — the language step after sign-up
import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import StarMark from "./StarMark";
import useDialogFocus from "./useDialogFocus";
import "./OnboardingSetup.css";

/** Written by the entry page's language switch (see EntryLoginPage.js). */
const ENTRY_LANG_KEY = "stellar_entry_lang";
const APP_LANG_KEY = "app-language";

const COPY = {
  en: {
    welcome: "Welcome to Stellar",
    welcomeSub: "Your account is ready",
    title: "Choose your language",
    sub: "Stellar shows its menus and help in this language. The Arabic you learn is the same either way.",
    label: "Language",
    next: "Continue"
  },
  ar: {
    welcome: "مرحباً بك في مميّز",
    welcomeSub: "حسابك جاهز",
    title: "اختر لغتك",
    sub: "يعرض مميّز القوائم والإرشادات بهذه اللغة. والعربية التي تتعلّمها هي نفسها في الحالتين.",
    label: "اللغة",
    next: "متابعة"
  }
};

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English", code: "EN" },
  { value: "ar", label: "العربية", code: "ع" }
];

const isLang = (value) => value === "en" || value === "ar";

/**
 * The language to start on: the app language if one is already saved,
 * otherwise the language the visitor was reading the entry page in, otherwise
 * what App suggests. Someone who browsed the front page in Arabic should not
 * be switched to English the moment they make an account.
 */
export const initialLanguage = (fallback = "en") => {
  try {
    const app = localStorage.getItem(APP_LANG_KEY);
    if (isLang(app)) return app;
    const entry = localStorage.getItem(ENTRY_LANG_KEY);
    if (isLang(entry)) return entry;
  } catch {
    // Storage unavailable: use the fallback.
  }
  return isLang(fallback) ? fallback : "en";
};

const applyDirection = (lang) => {
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = lang;
};

// `onCancel` is still accepted from App.js but no longer drawn: by the time
// this step shows, the account already exists, so "Cancel" only led back to
// the entry page, where signing up again said the email was taken.
const OnboardingSetup = ({ defaultLanguage = "en", onComplete }) => {
  const [language, setLanguage] = useState(() => initialLanguage(defaultLanguage));
  const t = COPY[language] || COPY.en;
  const panelRef = useRef(null);
  const selectedRef = useRef(null);

  // Keep <html> dir/lang in step with the choice, so the page flips at once
  useEffect(() => {
    applyDirection(language);
  }, [language]);

  // Focus starts on the chosen language: arrows change it, Enter continues
  useDialogFocus(panelRef, { initialFocusRef: selectedRef });

  const handleSubmit = (event) => {
    event?.preventDefault();
    const lang = isLang(language) ? language : "en";
    // The entry page shows this language after a sign-out, so the app and its
    // front door never disagree.
    try { localStorage.setItem(ENTRY_LANG_KEY, lang); } catch { /* private mode */ }
    onComplete({ disability: "default", lang });
  };

  return (
    <div className="onboarding-setup" dir={language === "ar" ? "rtl" : "ltr"} lang={language}>
      <motion.form
        ref={panelRef}
        className="onboarding-setup-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-setup-title"
        aria-describedby="onboarding-setup-sub"
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="onboarding-setup-sky mz-sky">
          <span className="onboarding-setup-mark" aria-hidden="true"><StarMark size={20} /></span>
          <span className="onboarding-setup-welcome">
            <span className="onboarding-setup-welcome-title">{t.welcome}</span>
            <span className="onboarding-setup-welcome-sub">{t.welcomeSub}</span>
          </span>
        </div>

        <h1 className="onboarding-setup-title" id="onboarding-setup-title">{t.title}</h1>
        <p className="onboarding-setup-sub" id="onboarding-setup-sub">{t.sub}</p>

        <fieldset className="onboarding-setup-field">
          <legend className="onboarding-setup-label">{t.label}</legend>
          <div className="onboarding-setup-options">
            {LANGUAGE_OPTIONS.map((option) => {
              const selected = language === option.value;
              return (
                <label
                  key={option.value}
                  className={`onboarding-setup-option${selected ? " is-selected" : ""}`}
                  lang={option.value}
                >
                  <input
                    ref={selected ? selectedRef : undefined}
                    type="radio"
                    name="onboarding-language"
                    value={option.value}
                    checked={selected}
                    onChange={() => setLanguage(option.value)}
                  />
                  <span className="onboarding-setup-code" aria-hidden="true">{option.code}</span>
                  <span className="onboarding-setup-name">{option.label}</span>
                  <span className="onboarding-setup-check" aria-hidden="true">
                    {selected && <Check size={16} strokeWidth={2} />}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="onboarding-setup-actions">
          <motion.button
            type="submit"
            className="onboarding-setup-btn onboarding-setup-next"
            whileTap={{ scale: 0.97 }}
          >
            {t.next}
          </motion.button>
        </div>
      </motion.form>
    </div>
  );
};

export default OnboardingSetup;
