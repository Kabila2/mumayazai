import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, X, Backpack, Presentation, Users } from "lucide-react";
import useDialogFocus from "./useDialogFocus";
import "./AuthModal.css";

const COPY = {
  en: {
    signUp: "Sign up",
    signIn: "Sign in",
    signUpSub: "One account for each learner, teacher or parent",
    signInSub: "Welcome back",
    name: "Name",
    email: "Email",
    password: "Password",
    passwordHint: "At least 6 characters",
    parentEmail: "Parent's email (optional)",
    parentEmailHint: "Links this learner to a parent account",
    iAmA: "I am a",
    student: "Student",
    teacher: "Teacher",
    parent: "Parent",
    register: "Create account",
    login: "Sign in",
    working: "One moment",
    haveAccount: "Already have an account?",
    noAccount: "Don’t have an account?",
    signInInstead: "Sign in instead",
    close: "Close",
    showPassword: "Show password",
    hidePassword: "Hide password",
    success: "Done, opening Stellar",
    errors: {
      nameRequired: "Please add a name",
      nameNumbers: "A name can't have numbers in it",
      email: "This email doesn't look right",
      password: "Use at least 6 characters",
      parentEmail: "This parent email doesn't look right",
      generic: "That didn't work, please try again",
      unexpected: "Something went wrong, please try again"
    }
  },
  ar: {
    signUp: "إنشاء حساب",
    signIn: "تسجيل الدخول",
    signUpSub: "حساب لكل متعلّم أو معلّم أو وليّ أمر",
    signInSub: "أهلاً بعودتك",
    name: "الاسم",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    passwordHint: "6 أحرف على الأقل",
    parentEmail: "بريد ولي الأمر (اختياري)",
    parentEmailHint: "يربط هذا المتعلّم بحساب ولي الأمر",
    iAmA: "أنا",
    student: "طالب",
    teacher: "معلم",
    parent: "ولي أمر",
    register: "إنشاء الحساب",
    login: "دخول",
    working: "لحظة من فضلك",
    haveAccount: "هل لديك حساب؟",
    noAccount: "ليس لديك حساب؟",
    signInInstead: "سجّل الدخول بدلاً من ذلك",
    close: "إغلاق",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    success: "تم، جارٍ فتح مميّز",
    errors: {
      nameRequired: "أضف اسماً من فضلك",
      nameNumbers: "لا يمكن أن يحتوي الاسم على أرقام",
      email: "يبدو أن البريد الإلكتروني غير صحيح",
      password: "استخدم 6 أحرف على الأقل",
      parentEmail: "يبدو أن بريد ولي الأمر غير صحيح",
      generic: "لم ينجح ذلك، حاول مرة أخرى",
      unexpected: "حدث خطأ، حاول مرة أخرى"
    }
  }
};

// Error messages that come back from App.js, translated when the site is in Arabic
const DUPLICATE_EMAIL = "This email is already registered.";
const SERVER_MESSAGES_AR = {
  "Invalid email or password.": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  [DUPLICATE_EMAIL]: "هذا البريد الإلكتروني مسجل بالفعل",
  "Failed to initialize parent account.": "تعذر إنشاء حساب ولي الأمر",
  "Failed to initialize teacher account.": "تعذر إنشاء حساب المعلم"
};

const ROLES = [
  { id: "student", Icon: Backpack },
  { id: "teacher", Icon: Presentation },
  { id: "parent", Icon: Users }
];

// One pattern is used for the user's email and for the parent's email:
// some text, an @, some text, a dot, some text, and no spaces anywhere.
// It only checks the shape of the address. It cannot tell whether the
// address really exists, which would need a confirmation email.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks the form before anything is saved (Algorithm 1).
 *
 * Every field is checked on every call and each problem is stored under
 * its own key, so the learner sees all the mistakes at once. Stopping at
 * the first mistake would be less code, but a child would then have to
 * press the button again and again to find the next mistake.
 *
 * Returns an object of messages keyed by field; empty means "all good".
 */
export const validateAuthForm = ({ isSignup, name, email, password, role, parentEmail }, messages) => {
  const newErrors = {};

  // The name is only checked on sign-up, because sign-in has no name box.
  // "else if" means an empty name shows "required", not "no numbers".
  if (isSignup && !name.trim()) newErrors.name = messages.nameRequired;
  else if (isSignup && /\d/.test(name)) newErrors.name = messages.nameNumbers;

  // Spaces around an address are a typing slip, not a mistake in the address
  if (!EMAIL_RE.test(email.trim())) newErrors.email = messages.email;

  // Boundary: 5 characters are rejected, 6 is the shortest password allowed
  if (password.length < 6) newErrors.password = messages.password;

  // The parent email is optional and only students have one, so it is
  // checked only when a student has typed something in that box
  if (isSignup && role === "student" && parentEmail.trim() && !EMAIL_RE.test(parentEmail.trim())) {
    newErrors.parentEmail = messages.parentEmail;
  }

  return newErrors;
};

/** The order the fields appear in, so the first mistake gets the focus. */
const FIELD_ORDER = ["name", "email", "password", "parentEmail"];

export default function AuthModal({ lang, mode, setMode, onClose, onSubmit }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("student");
  const [parentEmail, setParentEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState(null);
  const [serverError, setServerError] = useState("");
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useRef(null);
  const firstFieldRef = useRef(null);
  const closeTimer = useRef(null);
  // Where a press on the scrim started: a drag that begins inside the form
  // (selecting text, say) and ends on the scrim must not close the dialog.
  const pressStartedOnScrim = useRef(false);

  const t = COPY[lang] || COPY.en;
  const isSignup = mode === "signup";
  const dir = lang === "ar" ? "rtl" : "ltr";

  // Focus goes to the first box on open, Tab stays inside, Escape closes and
  // focus returns to the button that opened the dialog.
  useDialogFocus(dialogRef, { onEscape: onClose, initialFocusRef: firstFieldRef });

  // The cursor starts in the first box, and goes back there when switching
  // between sign in and sign up. Found by id rather than a ref on the input:
  // framer-motion keeps the ref an input was first drawn with, so a ref
  // handed from one box to another would not follow.
  useEffect(() => {
    const first = dialogRef.current?.querySelector(mode === "signup" ? "#auth-name" : "#auth-email");
    firstFieldRef.current = first || null;
    first?.focus({ preventScroll: true });
  }, [mode]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (isSubmitting) return;

    const newErrors = validateAuthForm(
      { isSignup, name, email, password, role, parentEmail },
      t.errors
    );
    // Saving the object makes React draw each message under its own field
    setErrors(newErrors);
    const firstProblem = FIELD_ORDER.find((key) => newErrors[key]);
    if (firstProblem) {
      dialogRef.current?.querySelector(`[data-field="${firstProblem}"]`)?.focus();
      return;
    }

    setServerError("");
    setIsDuplicate(false);
    setSuccess(null);
    setIsSubmitting(true);

    try {
      const res = await onSubmit(mode, {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        parentEmail: role === "student" ? parentEmail.trim() : ""
      });
      if (res && res.ok) {
        setSuccess(t.success);
        // close the popup, App then shows the next screen
        closeTimer.current = setTimeout(() => onClose(), 900);
      } else {
        const message = res?.message || t.errors.generic;
        setIsDuplicate(message === DUPLICATE_EMAIL);
        // App.js messages end with a period; short UI messages here do not
        setServerError(lang === "ar" ? SERVER_MESSAGES_AR[message] || message : message.replace(/\.$/, ""));
        setIsSubmitting(false);
      }
    } catch (e) {
      setServerError(t.errors.unexpected);
      setIsSubmitting(false);
    }
  };

  const switchMode = () => {
    setServerError("");
    setIsDuplicate(false);
    setSuccess(null);
    setErrors({});
    setMode(isSignup ? "signin" : "signup");
  };

  const textVariants = {
    enter: { opacity: 0, y: 10 },
    center: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 }
  };

  // A labelled box: a visible label above (a placeholder disappears as soon as
  // you type, which is hard on working memory), the box, then either the
  // mistake or a hint, both tied to the box with aria-describedby.
  const field = (key, label, props, { hint, after } = {}) => {
    const id = `auth-${key}`;
    const messageId = `${id}-message`;
    const message = errors[key] || hint;
    return (
      <div className={`auth-field${errors[key] ? " has-error" : ""}`}>
        <label className="auth-label" htmlFor={id}>{label}</label>
        <div className={after ? "auth-password" : undefined}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.input
              key={key}
              id={id}
              data-field={key}
              className="modal-input"
              variants={textVariants}
              initial="enter"
              animate="center"
              exit="exit"
              aria-invalid={Boolean(errors[key])}
              aria-describedby={message ? messageId : undefined}
              {...props}
            />
          </AnimatePresence>
          {after}
        </div>
        {errors[key] ? (
          <div className="error-text" id={messageId} role="alert">{errors[key]}</div>
        ) : hint ? (
          <div className="auth-hint" id={messageId}>{hint}</div>
        ) : null}
      </div>
    );
  };

  return (
    <div
      className="modal-overlay auth-overlay"
      onMouseDown={(e) => { pressStartedOnScrim.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressStartedOnScrim.current) onClose();
        pressStartedOnScrim.current = false;
      }}
    >
      <div
        ref={dialogRef}
        className="modal auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        aria-describedby="auth-modal-sub"
        dir={dir}
        lang={lang === "ar" ? "ar" : "en"}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label={t.close}>
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <h2 id="auth-modal-title">{isSignup ? t.signUp : t.signIn}</h2>
        <p className="auth-sub" id="auth-modal-sub">{isSignup ? t.signUpSub : t.signInSub}</p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {isSignup && field("name", t.name, {
            type: "text",
            value: name,
            autoComplete: "name",
            onChange: (e) => setName(e.target.value)
          })}

          {field("email", t.email, {
            type: "email",
            value: email,
            autoComplete: "email",
            inputMode: "email",
            dir: "ltr",
            onChange: (e) => setEmail(e.target.value)
          })}

          {field("password", t.password, {
            type: showPassword ? "text" : "password",
            value: password,
            autoComplete: isSignup ? "new-password" : "current-password",
            onChange: (e) => setPassword(e.target.value)
          }, {
            hint: isSignup ? t.passwordHint : undefined,
            after: (
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? t.hidePassword : t.showPassword}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" /> : <Eye size={18} strokeWidth={1.75} aria-hidden="true" />}
              </button>
            )
          })}

          {isSignup && (
            <fieldset className="auth-roles">
              <legend>{t.iAmA}</legend>
              <div className="auth-roles-options">
                {ROLES.map(option => (
                  <label key={option.id} className={`auth-role ${role === option.id ? "is-selected" : ""}`}>
                    <input
                      type="radio"
                      name="role"
                      value={option.id}
                      checked={role === option.id}
                      onChange={() => setRole(option.id)}
                    />
                    <option.Icon className="auth-role-icon" size={20} strokeWidth={1.75} aria-hidden="true" />
                    <span className="auth-role-label">{t[option.id]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {isSignup && role === "student" && field("parentEmail", t.parentEmail, {
            type: "email",
            value: parentEmail,
            autoComplete: "off",
            inputMode: "email",
            dir: "ltr",
            onChange: (e) => setParentEmail(e.target.value)
          }, { hint: t.parentEmailHint })}

          {success && <div className="success-message success" role="status">{success}</div>}
          {serverError && (
            <div className="success-message error" role="alert">
              <span>{serverError}</span>
              {isDuplicate && isSignup && (
                <button type="button" className="auth-inline-btn" onClick={switchMode}>
                  {t.signInInstead}
                </button>
              )}
            </div>
          )}

          <button type="submit" className="modal-submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting && !success ? t.working : isSignup ? t.register : t.login}
          </button>
        </form>

        <div className="auth-switch">
          {isSignup ? t.haveAccount : t.noAccount}{" "}
          <button type="button" className="auth-switch-btn" onClick={switchMode}>
            {isSignup ? t.signIn : t.signUp}
          </button>
        </div>
      </div>
    </div>
  );
}
