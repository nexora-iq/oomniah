import { createClient } from '@supabase/supabase-js';
import {assertDevelopmentTarget} from './development/target.ts';

const supabaseUrl = import.meta.env.MODE==='first-wish-review'?location.origin:import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
if(import.meta.env.DEV)assertDevelopmentTarget(supabaseUrl,supabaseAnonKey);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Email confirmation still returns to the existing agent account URL.
    detectSessionInUrl: (url, params) =>
      url.pathname.replace(/\/$/, '').toLowerCase() === '/agent/account' &&
      Boolean(params.access_token || params.error || params.error_description || params.error_code),
  },
});
