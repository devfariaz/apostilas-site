import type { APIRoute } from 'astro';
import { parseCookie } from 'cookie';
import { createSupabaseServerClient } from '../../../lib/supabase';
export const prerender = false;

export const POST: APIRoute = async ({ cookies, request, redirect }) => {
  const cookieNames = Object.keys(parseCookie(request.headers.get('cookie') ?? ''));
  try {
    const supabase = createSupabaseServerClient(cookies, request);
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Erro ao encerrar sessão', error);
  } catch (error) { console.error('Erro ao encerrar sessão', error); }

  // Clear the browser session even if Supabase rejects a token issued by a
  // previous project configuration or the remote sign-out request fails.
  for (const name of cookieNames) {
    if (/^sb-.+-auth-token(?:\.\d+)?$/.test(name) || name === 'sb-access-token' || name === 'sb-refresh-token') {
      cookies.delete(name, { path: '/' });
    }
  }

  return redirect('/');
};
