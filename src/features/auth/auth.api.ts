import { supabase } from '../../lib/supabase';

export async function loginWithEmail(email: string, password: string) {
  return supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
}

export async function logoutUser() {
  return supabase.auth.signOut();
}
