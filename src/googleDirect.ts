/* ------------------------------------------------------------------ *
 *  Google sign-in without passing through the Supabase address.
 *
 *  Google's page names the address it returns to. Through Supabase that is <project>.supabase.co; here
 *  Google returns to this site with a signed ID token (OpenID Connect), and Supabase checks the token and
 *  opens the session. Same accounts, same users, still a full-page sign-in.
 *
 *  Used only when VITE_GOOGLE_CLIENT_ID is set (README-SUPABASE.md).
 * ------------------------------------------------------------------ */
import type { SupabaseClient } from '@supabase/supabase-js';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const TRY_KEY = 'optimus27.googleTry';      // the state and nonce of the sign-in under way
const FAILED_KEY = 'optimus27.googleViaSupabase';   // the direct way failed in this tab: the next press goes through Supabase

type Return = Window & { __googleReturn?: string };

/** True when this page load is the return from Google (index.html took the answer out of the address). */
export const backFromGoogle = () => (window as Return).__googleReturn != null;

export const directSignInReady = () => {
  if (!CLIENT_ID || !window.crypto?.subtle) return false;
  // The sign-in cannot be checked on return if nothing can be stored
  try { localStorage.setItem(TRY_KEY, ''); return sessionStorage.getItem(FAILED_KEY) !== '1'; } catch { return false; }
};

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));

export const startDirectSignIn = async () => {
  const state = random();
  const nonce = random();
  // Google gets only the nonce's hash; Supabase gets the nonce itself and compares, so a stolen token is useless.
  const hashed = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))));
  localStorage.setItem(TRY_KEY, JSON.stringify({ state, nonce }));
  window.location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: CLIENT_ID!,
    redirect_uri: window.location.origin + import.meta.env.BASE_URL,
    response_type: 'id_token',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
    nonce: hashed
  }));
};

/** On the return from Google: checks the answer belongs to our own request and opens the Supabase session. Never throws. */
export const finishDirectSignIn = async (sb: SupabaseClient) => {
  const w = window as Return;
  const answer = new URLSearchParams(w.__googleReturn ?? '');
  if (!answer.has('state')) return;
  w.__googleReturn = '';   // used once
  try {
    const sent = JSON.parse(localStorage.getItem(TRY_KEY) || 'null') as { state: string; nonce: string } | null;
    localStorage.removeItem(TRY_KEY);
    const token = answer.get('id_token');
    if (!token) return;   // cancelled at Google
    if (!sent || sent.state !== answer.get('state')) throw new Error('The answer does not match the request');
    const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token, nonce: sent.nonce });
    if (error) throw error;
  } catch (e) {
    console.warn('Direct Google sign-in failed; the next try goes through Supabase.', e);
    try { sessionStorage.setItem(FAILED_KEY, '1'); } catch { /* storage blocked */ }
  }
};
