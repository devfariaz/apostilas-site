import type { SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_HOME_SUBTITLE =
  'Apostilas interativas, atalhos essenciais e exercícios guiados para desenvolver suas habilidades em Game Design, Produção Multimídia e Marketing.';

export const DEFAULT_SITE_THEME = 'default';

export const VALID_SITE_THEMES = new Set([
  'default',
  'winxp',
  'macos',
  'win7',
  'chromeos',
  'instagram',
  'tiktok',
  'edu-playful',
  'edu-notebook',
  'midnight-gold',
  'fiscal-forest',
]);

export const devSiteSettings = {
  home_subtitle: DEFAULT_HOME_SUBTITLE,
  site_theme: DEFAULT_SITE_THEME,
};

export const devDemoDisciplines = [
  { id: 'd1', slug: 'game-design-i', name: 'Game Design I', icon: '🎮', description: 'Fundamentos, mecânicas e prototipagem.', year_level: 1, active: true, sort_order: 1, skills: [], competencies: [] },
  { id: 'd2', slug: 'game-design-ii', name: 'Game Design II', icon: '🕹️', description: 'Projeto e prototipagem de jogos.', year_level: 2, active: true, sort_order: 2, skills: [], competencies: [] },
  { id: 'd3', slug: 'producao-multimidia-i', name: 'Produção Multimídia I', icon: '🎨', description: 'Linguagens e ferramentas multimídia.', year_level: 1, active: true, sort_order: 3, skills: [], competencies: [] },
  { id: 'd4', slug: 'producao-multimidia-ii', name: 'Produção Multimídia II', icon: '🎬', description: 'Vetor, áudio, vídeo e composição.', year_level: 2, active: true, sort_order: 4, skills: [], competencies: [] },
  { id: 'd5', slug: 'marketing', name: 'Marketing', icon: '📣', description: 'Posicionamento, funil e métricas.', year_level: 3, active: true, sort_order: 5, skills: [], competencies: [] },
];

export const devDemoGuides = [
  { id: 'g1', discipline_slug: 'game-design-i', module_id: 'm1', title: 'Guia do Professor — Módulo I', pdf_name: null },
];

export const devDemoGuideChapters = [
  {
    id: 'gc1',
    guide_id: 'g1',
    title: 'Aula 1 — Conceitos fundamentais',
    slug: 'aula-1',
    chapter_order: 1,
    theory_markdown: '# Conceitos fundamentais\n\nApresente os pilares de **mecânica, dinâmica e estética**.',
    bench_markdown: '# Passo a passo em sala\n\n1. Divida a turma em duplas.\n2. Analise um jogo de referência.\n\n> DICA: peça que identifiquem a regra principal em 3 minutos.',
    student_practice_markdown: '# Prática do aluno\n\nCrie um protótipo rápido em papel.',
  },
];

const isDevWithoutSupabase = () =>
  import.meta.env.DEV && (!import.meta.env.PUBLIC_SUPABASE_URL || !import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export async function getHomeSubtitle(supabase?: SupabaseClient | null): Promise<string> {
  if (isDevWithoutSupabase()) return devSiteSettings.home_subtitle;
  if (!supabase) return DEFAULT_HOME_SUBTITLE;
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'home_subtitle')
      .maybeSingle();
    if (error || !data?.value) return DEFAULT_HOME_SUBTITLE;
    return String(data.value);
  } catch {
    return DEFAULT_HOME_SUBTITLE;
  }
}

export async function getSiteTheme(supabase?: SupabaseClient | null): Promise<string> {
  if (isDevWithoutSupabase()) return devSiteSettings.site_theme;
  if (!supabase) return DEFAULT_SITE_THEME;
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'site_theme')
      .maybeSingle();
    if (error || !data?.value || !VALID_SITE_THEMES.has(String(data.value))) return DEFAULT_SITE_THEME;
    return String(data.value);
  } catch {
    return DEFAULT_SITE_THEME;
  }
}
