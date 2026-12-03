import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin';
import { DEFAULT_HOME_SUBTITLE, DEFAULT_SITE_THEME, VALID_SITE_THEMES } from '../../../lib/site-settings';

export const prerender = false;

export const GET: APIRoute = async ({ cookies, request }) => {
  const auth = await requireAdmin(cookies, request);
  if (!auth.user) return Response.json({ error: auth.error }, { status: auth.status });

  const { data, error } = await auth.supabase
    .from('site_settings')
    .select('key,value')
    .in('key', ['home_subtitle', 'site_theme']);

  if (error || !data) {
    return Response.json({ home_subtitle: DEFAULT_HOME_SUBTITLE, site_theme: DEFAULT_SITE_THEME });
  }

  const map = new Map(data.map((row) => [row.key, row.value]));
  const theme = map.get('site_theme');
  return Response.json({
    home_subtitle: map.get('home_subtitle') || DEFAULT_HOME_SUBTITLE,
    site_theme: theme && VALID_SITE_THEMES.has(theme) ? theme : DEFAULT_SITE_THEME,
  });
};

export const PUT: APIRoute = async ({ cookies, request }) => {
  const auth = await requireAdmin(cookies, request);
  if (!auth.user) return Response.json({ error: auth.error }, { status: auth.status });

  let body: { home_subtitle?: unknown; site_theme?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const updates: { key: string; value: string; updated_at: string }[] = [];
  const now = new Date().toISOString();

  if (body.home_subtitle !== undefined) {
    const homeSubtitle = typeof body.home_subtitle === 'string' ? body.home_subtitle.trim() : '';
    if (!homeSubtitle || homeSubtitle.length > 400) {
      return Response.json({ error: 'Informe um texto entre 1 e 400 caracteres.' }, { status: 400 });
    }
    updates.push({ key: 'home_subtitle', value: homeSubtitle, updated_at: now });
  }

  if (body.site_theme !== undefined) {
    const siteTheme = typeof body.site_theme === 'string' ? body.site_theme.trim() : '';
    if (!VALID_SITE_THEMES.has(siteTheme)) {
      return Response.json({ error: 'Tema inválido.' }, { status: 400 });
    }
    updates.push({ key: 'site_theme', value: siteTheme, updated_at: now });
  }

  if (!updates.length) {
    return Response.json({ error: 'Nenhuma configuração informada.' }, { status: 400 });
  }

  const { error } = await auth.supabase.from('site_settings').upsert(updates, { onConflict: 'key' });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({
    ok: true,
    ...(body.home_subtitle !== undefined ? { home_subtitle: updates.find((u) => u.key === 'home_subtitle')?.value } : {}),
    ...(body.site_theme !== undefined ? { site_theme: updates.find((u) => u.key === 'site_theme')?.value } : {}),
  });
};
