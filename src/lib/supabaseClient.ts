import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Configure .env.local before running the app.'
  );
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const adminSupabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storageKey: 'bfb-founder-admin-auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export class EdgeFunctionError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'EdgeFunctionError';
    this.status = status;
    this.code = code;
  }
}

export async function invokeEdgeFunction<TResponse>(
  functionName: string,
  options: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown> | FormData;
    query?: Record<string, string | undefined>;
    bearerToken?: string;
  } = {}
): Promise<TResponse> {
  const { method = 'POST', body, query, bearerToken } = options;
  const url = new URL(`${supabaseUrl}/functions/v1/${functionName}`);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value);
      }
    }
  }

  const response = await fetch(url.toString(), {
    method,
    headers: {
      apikey: supabasePublishableKey,
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      ...(method === 'POST' && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(method === 'POST' && body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  } & TResponse;

  if (!response.ok) {
    throw new EdgeFunctionError(
      response.status,
      data.error || 'REQUEST_FAILED',
      data.message || `Request failed (${response.status})`
    );
  }

  return data;
}
