/**
 * BookLoop - Supabase Client Configuration & Shared Auth Utilities
 * Project URL: https://cylqublxmcpsihnkcqrv.supabase.co
 */

const SUPABASE_URL = 'https://cylqublxmcpsihnkcqrv.supabase.co';

// Exact Supabase Publishable Key
const SUPABASE_ANON_KEY = 'sb_publishable_eoMYoeKs0JtuT8HTAv-Esg_2E413n-F';

// --- EARLY RECOVERY & ERROR DETECTION ---
// Capture URL hash & query before Supabase JS client parses and clears them
(function detectEarlyRecoveryTokens() {
  try {
    const rawHash = window.location.hash ? window.location.hash.substring(1) : '';
    const rawSearch = window.location.search ? window.location.search.substring(1) : '';

    const hashParams = new URLSearchParams(rawHash);
    const searchParams = new URLSearchParams(rawSearch);

    const type = hashParams.get('type') || searchParams.get('type');
    const isRecovery = type === 'recovery' || rawHash.includes('type=recovery') || rawSearch.includes('type=recovery');

    if (isRecovery) {
      sessionStorage.setItem('bookloop_recovery_mode', 'true');
      window.__bookloopRecoveryPending = true;
      console.log('BookLoop: Detected password recovery token in URL.');
    }

    // Check for auth errors (e.g. expired or invalid recovery link)
    const errorCode = hashParams.get('error_code') || searchParams.get('error_code');
    const errorDesc = hashParams.get('error_description') || searchParams.get('error_description');
    if (errorCode || errorDesc || rawHash.includes('error=') || rawSearch.includes('error=')) {
      const formattedError = errorDesc ? decodeURIComponent(errorDesc.replace(/\+/g, ' ')) : 'Password reset link is invalid or has expired.';
      sessionStorage.setItem('bookloop_recovery_error', formattedError);
      window.__bookloopRecoveryError = formattedError;
      console.warn('BookLoop: Auth recovery error in URL:', formattedError);
    }
  } catch (e) {
    console.warn('Early recovery token detection failed:', e);
  }
})();

if (!window.supabase) {
  console.warn('Supabase JS library CDN not detected. Ensure supabase-js script tag is placed before supabase-client.js.');
}

const supabaseClient = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage
  }
}) : null;

// Attach immediate auth listener to catch PASSWORD_RECOVERY before other scripts execute
if (supabaseClient) {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      console.log('BookLoop: Supabase PASSWORD_RECOVERY event received early in supabase-client.js');
      sessionStorage.setItem('bookloop_recovery_mode', 'true');
      window.__bookloopRecoveryPending = true;
      if (typeof window.openResetPasswordModal === 'function') {
        window.openResetPasswordModal();
      }
    }
  });
}

// Recovery helper flags
window.isRecoveryModeActive = function () {
  return sessionStorage.getItem('bookloop_recovery_mode') === 'true' || !!window.__bookloopRecoveryPending;
};

window.clearRecoveryMode = function () {
  sessionStorage.removeItem('bookloop_recovery_mode');
  sessionStorage.removeItem('bookloop_recovery_error');
  window.__bookloopRecoveryPending = false;
  window.__bookloopRecoveryError = null;
};

// Expose globally for script.js
window.supabaseClient = supabaseClient;
window.SUPABASE_CONFIG = {
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY
};
