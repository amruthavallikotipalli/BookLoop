/**
 * BookLoop - Supabase Client Configuration & Shared Auth Utilities
 * Project URL: https://cylqublxmcpsihnkcqrv.supabase.co
 */

const SUPABASE_URL = 'https://cylqublxmcpsihnkcqrv.supabase.co';

// Exact Supabase Publishable Key
const SUPABASE_ANON_KEY = 'sb_publishable_eoMYoeKs0JtuT8HTAv-Esg_2E413n-F';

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

// Expose globally for script.js
window.supabaseClient = supabaseClient;
window.SUPABASE_CONFIG = {
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY
};
