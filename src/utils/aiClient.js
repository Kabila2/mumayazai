// src/utils/aiClient.js — One AI entry point, chosen automatically
//
// WHY THIS EXISTS
// Both chat screens used to carry their own copy of the wait-for-SDK / timeout
// / fall-back logic around `window.puter.ai.chat`. That logic lives here once.
//
// WHAT "AUTOMATIC" MEANS HERE
// Nothing to pick and nothing to configure at runtime. On the first request
// this module probes the providers below in order and keeps using the first
// one that answers, caching the choice for the session:
//
//   1. BACKEND  — `REACT_APP_AI_API_URL`. A POST to your own endpoint, which
//                 holds the provider key server-side. This is the right answer
//                 for a deployed app, and the only one that keeps a key out of
//                 the browser bundle.
//   2. ANTHROPIC — `REACT_APP_ANTHROPIC_API_KEY`, called directly. Convenient
//                 for local development; a key in a CRA bundle is readable by
//                 anyone who opens the app, so this path warns and should not
//                 be used in production.
//   3. PUTER    — Puter.js (`puter.ai.chat`), loaded from the script tag in
//                 public/index.html. Needs no key and no configuration, so
//                 this is what answers out of the box.
//
// Callers get `{ text, provider }`. If no provider answers, askAI throws an
// error and the chat screen shows a message asking the learner to try again.

const BACKEND_URL = process.env.REACT_APP_AI_API_URL || '';
const ANTHROPIC_KEY = process.env.REACT_APP_ANTHROPIC_API_KEY || '';
const ANTHROPIC_MODEL = process.env.REACT_APP_ANTHROPIC_MODEL || 'claude-sonnet-5';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

const PUTER_SCRIPT_URL = 'https://js.puter.com/v2/';
const PUTER_MODEL = process.env.REACT_APP_PUTER_MODEL || 'gpt-5.4-nano';
const PUTER_LOAD_TIMEOUT_MS = 8000;

const DEFAULT_TIMEOUT_MS = 30000;

/** Which provider answered last. Probed once, then reused for the session. */
let resolvedProvider = null;

/** Abort a fetch on a deadline, so a hung request cannot wedge the UI. */
const fetchWithTimeout = async (url, options, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

/**
 * 1. Your own backend. The contract is deliberately minimal — POST a prompt,
 * get `{ reply }` (or `{ text }` / `{ content }` / `{ message }`) back — so an
 * existing endpoint usually needs no changes to work here.
 */
const callBackend = async (prompt, { system, timeoutMs }) => {
  const response = await fetchWithTimeout(
    BACKEND_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, system, model: ANTHROPIC_MODEL })
    },
    timeoutMs
  );

  if (!response.ok) {
    throw new Error(`AI backend returned ${response.status}`);
  }

  const data = await response.json();
  const text = data.reply ?? data.text ?? data.content ?? data.message ?? '';
  if (!text) throw new Error('AI backend returned an empty reply');
  return typeof text === 'string' ? text : JSON.stringify(text);
};

/**
 * 2. Anthropic directly. `anthropic-dangerous-direct-browser-access` is
 * required for a browser-origin call and is itself the reason this path is a
 * development convenience only: the key travels in the bundle.
 */
const callAnthropic = async (prompt, { system, timeoutMs }) => {
  const response = await fetchWithTimeout(
    ANTHROPIC_URL,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: 1024,
        ...(system ? { system } : {}),
        messages: [{ role: 'user', content: prompt }]
      })
    },
    timeoutMs
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Anthropic API ${response.status}: ${detail.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = (data.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!text) throw new Error('Anthropic API returned no text');
  return text;
};

/* ---------------------------------------------------------------------------
   3. PUTER
   --------------------------------------------------------------------------- */

const hasPuter = () =>
  typeof window !== 'undefined' &&
  window.puter &&
  window.puter.ai &&
  typeof window.puter.ai.chat === 'function';

let puterLoading = null;

/**
 * Resolve once `window.puter` is usable. index.html already carries the script
 * tag; it is injected here only if that tag is missing, so the provider still
 * works when this module is used outside the app shell.
 */
const loadPuter = () => {
  if (hasPuter()) return Promise.resolve();
  if (puterLoading) return puterLoading;

  puterLoading = new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Puter SDK needs a browser'));
      return;
    }

    if (!document.querySelector(`script[src="${PUTER_SCRIPT_URL}"]`)) {
      const script = document.createElement('script');
      script.src = PUTER_SCRIPT_URL;
      script.async = true;
      document.head.appendChild(script);
    }

    const startedAt = Date.now();
    const poll = setInterval(() => {
      if (hasPuter()) {
        clearInterval(poll);
        resolve();
      } else if (Date.now() - startedAt > PUTER_LOAD_TIMEOUT_MS) {
        clearInterval(poll);
        reject(new Error('Puter SDK did not load'));
      }
    }, 100);
  }).catch((error) => {
    // Let the next request try again rather than caching the failure.
    puterLoading = null;
    throw error;
  });

  return puterLoading;
};

/** `puter.ai.chat` answers with a string or `{ message: { content } }`. */
const puterText = (response) => {
  if (typeof response === 'string') return response;
  const content = response?.message?.content ?? response?.text ?? '';
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
  }
  return typeof content === 'string' ? content : '';
};

const callPuter = async (prompt, { system, timeoutMs }) => {
  await loadPuter();

  const messages = system
    ? [{ role: 'system', content: system }, { role: 'user', content: prompt }]
    : prompt;

  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Puter request timed out')), timeoutMs);
  });

  try {
    const response = await Promise.race([
      window.puter.ai.chat(messages, { model: PUTER_MODEL }),
      deadline
    ]);
    const text = puterText(response).trim();
    if (!text) throw new Error('Puter returned an empty reply');
    return text;
  } catch (error) {
    // Puter rejects with plain objects ({ error: { message } }) as often as Errors.
    if (error instanceof Error) throw error;
    throw new Error(error?.error?.message || error?.message || JSON.stringify(error));
  } finally {
    clearTimeout(timer);
  }
};

/* ------------------------------------------------------------------------- */

/** Which providers are configured, in the order they are tried. */
const availableProviders = () => {
  const providers = [];
  if (BACKEND_URL) providers.push('backend');
  if (ANTHROPIC_KEY) providers.push('anthropic');
  providers.push('puter');
  return providers;
};

const callProvider = (provider, prompt, options) => {
  if (provider === 'backend') return callBackend(prompt, options);
  if (provider === 'anthropic') return callAnthropic(prompt, options);
  return callPuter(prompt, options);
};

/**
 * Ask the AI (Algorithm 6). Each configured AI service is tried in turn.
 * If none of them answers, an error is thrown. The chat screen that called
 * this function catches the error and shows a "try again" message.
 *
 * @returns {Promise<{text: string, provider: string}>}
 */
export const askAI = async (prompt, { system = '', timeoutMs = DEFAULT_TIMEOUT_MS } = {}) => {
  // The service that answered last time is tried first, so the learner does
  // not wait for a service that is already known to be down.
  const providers = resolvedProvider
    ? [resolvedProvider, ...availableProviders().filter((p) => p !== resolvedProvider)]
    : availableProviders();

  for (const provider of providers) {
    try {
      // Each service has a time limit (30 seconds by default), so a request
      // that never answers cannot freeze the chat screen
      const text = await callProvider(provider, prompt, { system, timeoutMs });
      resolvedProvider = provider;
      return { text, provider };
    } catch (error) {
      // The failure is written to the console for the developer, and the
      // loop moves on to the next service in the list
      console.warn(`[aiClient] ${provider} failed:`, error.message);
      if (resolvedProvider === provider) resolvedProvider = null;
    }
  }

  // No service answered. The chat screen catches this error and shows
  // "I'm having trouble connecting right now" so the learner can try again.
  throw new Error('No AI service could be reached');
};

/** Whether a real provider is available at all. Puter needs no configuration. */
export const isAIConfigured = () => true;

/** The provider that answered most recently, or null before the first call. */
export const getActiveProvider = () => resolvedProvider;

if (process.env.NODE_ENV !== 'production' && !BACKEND_URL && ANTHROPIC_KEY) {
  console.warn(
    '[aiClient] Calling Anthropic directly from the browser. The key is in the ' +
    'bundle and readable by anyone using the app — set REACT_APP_AI_API_URL to ' +
    'a server endpoint before deploying.'
  );
}

const aiClient = { askAI, isAIConfigured, getActiveProvider };

export default aiClient;
