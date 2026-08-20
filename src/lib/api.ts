import { supabase, isSupabaseConfigured } from './supabase';
import type { ApiResponse } from '../types/database';

export async function callEdgeFunction<T>(
  functionName: string,
  options: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    headers?: Record<string, string>;
  } = {}
): Promise<ApiResponse<T>> {
  const { method = 'POST', body, headers = {} } = options;

  if (!isSupabaseConfigured) {
    // Return a structured error when environment is not yet connected
    return {
      success: false,
      error: {
        code: 'SUPABASE_NOT_CONFIGURED',
        message: 'Supabase backend is not connected. Please configure your .env file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      },
    };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...headers,
    };

    if (token) {
      requestHeaders['Authorization'] = `Bearer ${token}`;
    }

    const { data, error } = await supabase.functions.invoke(functionName, {
      method,
      body,
      headers: requestHeaders,
    });

    if (error) {
      return {
        success: false,
        error: {
          code: 'FUNCTION_ERROR',
          message: error.message || 'Edge function execution failed.',
        },
      };
    }

    return data as ApiResponse<T>;
  } catch (err: unknown) {
    const error = err as Error;
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: error.message || 'Network communication failure.',
      },
    };
  }
}
