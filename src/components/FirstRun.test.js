/**
 * The first-run path: sign up / sign in (AuthModal), the language step
 * (OnboardingSetup), the home tour (OnboardingTutorial) and the dialog
 * keyboard helper they share (useDialogFocus).
 */
import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import AuthModal, { validateAuthForm } from './AuthModal';
import OnboardingSetup, { initialLanguage } from './OnboardingSetup';
import OnboardingTutorial, { buildSteps } from './OnboardingTutorial';
import { nextInCycle } from './useDialogFocus';

// jsdom has no Web Audio; the tones are not what these tests are about.
jest.mock('../utils/soundEffects', () => ({
  playClickSound: jest.fn(),
  playSuccessSound: jest.fn()
}));

beforeEach(() => {
  localStorage.clear();
  // Dialogs move focus on the next animation frame; run it at once.
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(); return 1; });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  // jsdom has no scrolling
  Element.prototype.scrollIntoView = jest.fn();
});
afterEach(() => jest.restoreAllMocks());

const MESSAGES = {
  nameRequired: 'name required',
  nameNumbers: 'no numbers',
  email: 'bad email',
  password: 'short password',
  parentEmail: 'bad parent email'
};
const form = (over = {}) => ({
  isSignup: true, name: 'Sam', email: 'sam@example.com', password: 'secret1',
  role: 'student', parentEmail: '', ...over
});

describe('validateAuthForm', () => {
  test('a complete sign-up has no problems', () => {
    expect(validateAuthForm(form(), MESSAGES)).toEqual({});
  });

  test('every problem is reported at once', () => {
    expect(validateAuthForm(form({ name: ' ', email: 'x', password: '12345' }), MESSAGES)).toEqual({
      name: 'name required', email: 'bad email', password: 'short password'
    });
  });

  test('six characters is the shortest password allowed', () => {
    expect(validateAuthForm(form({ password: '12345' }), MESSAGES).password).toBe('short password');
    expect(validateAuthForm(form({ password: '123456' }), MESSAGES).password).toBeUndefined();
  });

  test('spaces around an email are a typing slip, not an error', () => {
    expect(validateAuthForm(form({ email: '  sam@example.com ' }), MESSAGES).email).toBeUndefined();
  });

  test('a name with digits is refused', () => {
    expect(validateAuthForm(form({ name: 'Sam1' }), MESSAGES).name).toBe('no numbers');
  });

  test('the parent email is checked only for students who typed one', () => {
    expect(validateAuthForm(form({ parentEmail: 'nope' }), MESSAGES).parentEmail).toBe('bad parent email');
    expect(validateAuthForm(form({ parentEmail: '   ' }), MESSAGES).parentEmail).toBeUndefined();
    expect(validateAuthForm(form({ role: 'teacher', parentEmail: 'nope' }), MESSAGES).parentEmail).toBeUndefined();
  });

  test('sign-in has no name box, so the name is not checked', () => {
    expect(validateAuthForm(form({ isSignup: false, name: '' }), MESSAGES)).toEqual({});
  });
});

describe('AuthModal', () => {
  const renderModal = (props = {}) => {
    const Harness = () => {
      const [mode, setMode] = React.useState(props.mode || 'signup');
      return (
        <AuthModal
          lang={props.lang || 'en'}
          mode={mode}
          setMode={setMode}
          onClose={props.onClose || (() => {})}
          onSubmit={props.onSubmit || (async () => ({ ok: true }))}
        />
      );
    };
    return render(<Harness />);
  };

  test('opens with the cursor in the first box, which has a visible label', () => {
    renderModal();
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(screen.getByText('Email')).toBeInTheDocument();
  });

  test('an empty submit shows every mistake and moves to the first one', () => {
    const onSubmit = jest.fn();
    renderModal({ onSubmit });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Please add a name')).toBeInTheDocument();
    expect(screen.getByText("This email doesn't look right")).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-describedby', 'auth-name-message');
  });

  test('sends a trimmed name and email, and no parent email for a teacher', async () => {
    const onSubmit = jest.fn(async () => ({ ok: true }));
    renderModal({ onSubmit });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '  Huda ' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'huda@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.change(screen.getByLabelText("Parent's email (optional)"), { target: { value: 'p@example.com' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Teacher' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('signup', {
      name: 'Huda', email: 'huda@example.com', password: 'secret1', role: 'teacher', parentEmail: ''
    }));
  });

  test('a taken email offers to sign in instead, keeping what was typed', async () => {
    renderModal({ onSubmit: async () => ({ ok: false, message: 'This email is already registered.' }) });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sara' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('This email is already registered')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in instead' }));
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('sara@example.com');
    expect(screen.getByLabelText('Email')).toHaveFocus();
  });

  test('server messages are translated in Arabic', async () => {
    renderModal({ lang: 'ar', mode: 'signin', onSubmit: async () => ({ ok: false, message: 'Invalid email or password.' }) });
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), { target: { value: 'sara@example.com' } });
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'secret1' } });
    fireEvent.click(screen.getByRole('button', { name: 'دخول' }));
    expect(await screen.findByText('البريد الإلكتروني أو كلمة المرور غير صحيحة')).toBeInTheDocument();
  });

  test('Escape closes; a press that starts inside the form and ends on the scrim does not', () => {
    const onClose = jest.fn();
    renderModal({ onClose });
    // The scrim is the dialog's parent; it has no role of its own to query by.
    // eslint-disable-next-line testing-library/no-node-access
    const scrim = screen.getByRole('dialog').parentElement;
    fireEvent.mouseDown(screen.getByLabelText('Name'));
    fireEvent.click(scrim);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(scrim);
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('OnboardingSetup', () => {
  test('starts on the language the entry page was read in', () => {
    localStorage.setItem('stellar_entry_lang', 'ar');
    expect(initialLanguage('en')).toBe('ar');
    localStorage.setItem('app-language', 'en');
    expect(initialLanguage('ar')).toBe('en');
    localStorage.clear();
    expect(initialLanguage('en')).toBe('en');
    expect(initialLanguage('fr')).toBe('en');
  });

  test('continuing saves the choice for the entry page too, and has no Cancel', () => {
    localStorage.setItem('stellar_entry_lang', 'ar');
    const onComplete = jest.fn();
    render(<OnboardingSetup defaultLanguage="en" onComplete={onComplete} onCancel={() => {}} />);
    expect(screen.getByRole('radio', { name: /العربية/ })).toBeChecked();
    expect(screen.queryByRole('button', { name: /cancel|إلغاء/i })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /English/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onComplete).toHaveBeenCalledWith({ disability: 'default', lang: 'en' });
    expect(localStorage.getItem('stellar_entry_lang')).toBe('en');
  });
});

describe('OnboardingTutorial', () => {
  test('learners get the lesson tour; teachers and parents get their own', () => {
    const titles = (role) => buildSteps(role, 'en').map((s) => s.title);
    expect(titles('student')).toEqual(expect.arrayContaining(['Lessons', 'Your next step', 'Your progress']));
    for (const role of ['teacher', 'parent']) {
      expect(titles(role)).toEqual(expect.arrayContaining(['Your tools', 'Navigation', 'Comfort settings']));
      expect(titles(role)).not.toContain('Your next step');
      expect(titles(role)).not.toContain('Lessons');
    }
    expect(buildSteps('teacher', 'ar').length).toBe(buildSteps('teacher', 'en').length);
    expect(buildSteps('student', 'ar').length).toBe(buildSteps('student', 'en').length);
  });

  test('every step has a title and description in both languages', () => {
    for (const role of ['student', 'teacher', 'parent']) {
      for (const lang of ['en', 'ar']) {
        buildSteps(role, lang).forEach((step) => {
          expect(step.title).toBeTruthy();
          expect(step.description).toBeTruthy();
        });
      }
    }
  });

  test('the font choice applies at once and is saved; Escape finishes the tour', () => {
    const onComplete = jest.fn();
    render(<OnboardingTutorial language="en" onComplete={onComplete} />);
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    jest.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: /OpenDyslexic/ }));
    expect(localStorage.getItem('stellar_font')).toBe("'OpenDyslexic', sans-serif");
    expect(document.documentElement.style.getPropertyValue('--font-sans')).toBe("'OpenDyslexic', sans-serif");
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(localStorage.getItem('stellar_onboarding_completed')).toBe('true');
    act(() => { jest.advanceTimersByTime(400); });
    expect(onComplete).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  test('the Arabic font list has no English labels left', () => {
    render(<OnboardingTutorial language="ar" onComplete={() => {}} />);
    expect(screen.queryByText(/System/)).toBeNull();
  });
});

describe('nextInCycle', () => {
  const a = { id: 'a' }; const b = { id: 'b' }; const c = { id: 'c' };
  test('wraps at both ends and leaves the middle to the browser', () => {
    expect(nextInCycle([a, b, c], c, false)).toBe(a);
    expect(nextInCycle([a, b, c], a, true)).toBe(c);
    expect(nextInCycle([a, b, c], b, false)).toBeNull();
    expect(nextInCycle([a, b, c], { id: 'outside' }, false)).toBe(a);
    expect(nextInCycle([], a, false)).toBeNull();
  });
});
