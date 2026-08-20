import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Volunteer, VolunteerRole } from '../types/database';

interface AuthContextType {
  user: User | null;
  volunteer: Volunteer | null;
  role: VolunteerRole | null;
  loading: boolean;
  isAdmin: boolean;
  isVolunteer: boolean;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function useAuthProvider(): AuthContextType {
  const [user, setUser] = useState<User | null>(null);
  const [volunteer, setVolunteer] = useState<Volunteer | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchVolunteerProfile = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured) {
      setVolunteer(null);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('volunteers')
        .select('*')
        .eq('user_id', userId)
        .eq('active', true)
        .single();

      if (!error && data) {
        setVolunteer(data as Volunteer);
      } else {
        setVolunteer(null);
      }
    } catch {
      setVolunteer(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchVolunteerProfile(user.id);
    }
  }, [user, fetchVolunteerProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchVolunteerProfile(session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchVolunteerProfile(session.user.id);
        } else {
          setVolunteer(null);
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchVolunteerProfile]);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return {
        success: false,
        error: 'Supabase configuration is missing in .env. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        await fetchVolunteerProfile(data.user.id);
      }

      return { success: true };
    } catch (err: unknown) {
      const error = err as Error;
      return { success: false, error: error.message || 'Login failed' };
    }
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setVolunteer(null);
  };

  const role = volunteer?.role ?? null;
  const isAdmin = role === 'ADMIN';
  const isVolunteer = role === 'VOLUNTEER' || isAdmin;

  return {
    user,
    volunteer,
    role,
    loading,
    isAdmin,
    isVolunteer,
    signIn,
    signOut,
    refreshProfile,
  };
}
