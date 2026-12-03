import { defineMiddleware } from 'astro:middleware';
import { createSupabaseServerClient } from './lib/supabase';
import { devDemoDisciplines, devDemoGuideChapters, devDemoGuides, devSiteSettings, VALID_SITE_THEMES } from './lib/site-settings';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isApostila = pathname === '/apostila' || pathname.startsWith('/apostila/');
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/api/admin' || pathname.startsWith('/api/admin/');
  const isTeacherPath = pathname === '/professor' || pathname.startsWith('/professor/') || pathname === '/api/professor' || pathname.startsWith('/api/professor/');
  const isApi = pathname.startsWith('/api/');
  if (!isApostila && !isAdminPath && !isTeacherPath && !isApi) return next();

  if (import.meta.env.DEV && (!import.meta.env.PUBLIC_SUPABASE_URL || !import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY)) {
    if (isApi) {
      if (pathname === '/api/admin/site-settings') {
        if (context.request.method === 'PUT') {
          try {
            const body = await context.request.json();
            if (body?.home_subtitle !== undefined) {
              const text = typeof body.home_subtitle === 'string' ? body.home_subtitle.trim() : '';
              if (!text || text.length > 400) return Response.json({ error: 'Informe um texto entre 1 e 400 caracteres.' }, { status: 400 });
              devSiteSettings.home_subtitle = text;
            }
            if (body?.site_theme !== undefined) {
              const theme = typeof body.site_theme === 'string' ? body.site_theme.trim() : '';
              if (!VALID_SITE_THEMES.has(theme)) return Response.json({ error: 'Tema inválido.' }, { status: 400 });
              devSiteSettings.site_theme = theme;
            }
          } catch {
            return Response.json({ error: 'JSON inválido.' }, { status: 400 });
          }
        }
        return Response.json({ home_subtitle: devSiteSettings.home_subtitle, site_theme: devSiteSettings.site_theme });
      }
      if (pathname === '/api/admin/disciplines') {
        if (context.request.method === 'POST' || context.request.method === 'PUT') {
          try {
            const body = await context.request.json();
            const name = typeof body?.name === 'string' ? body.name.trim() : '';
            const slug = (typeof body?.slug === 'string' && body.slug.trim() ? body.slug : name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            const icon = typeof body?.icon === 'string' && body.icon.trim() ? body.icon.trim().slice(0, 16) : '✳';
            if (!name || !slug) return Response.json({ error: 'Informe nome e slug válidos.' }, { status: 400 });
            const record = {
              id: body?.id ? String(body.id) : `d-${Date.now()}`,
              slug,
              name,
              icon,
              description: String(body?.description ?? '').trim(),
              skills: Array.isArray(body?.skills) ? body.skills : [],
              competencies: Array.isArray(body?.competencies) ? body.competencies : [],
              year_level: body?.year_level ? Number(body.year_level) : null,
              sort_order: Math.max(0, Number(body?.sort_order) || 0),
              active: body?.active !== false,
            };
            const idx = devDemoDisciplines.findIndex((d) => d.id === record.id);
            if (idx >= 0) devDemoDisciplines[idx] = record;
            else devDemoDisciplines.push(record);
            return Response.json({ discipline: record });
          } catch {
            return Response.json({ error: 'JSON inválido.' }, { status: 400 });
          }
        }
        if (context.request.method === 'DELETE') {
          try {
            const body = await context.request.json();
            const idx = devDemoDisciplines.findIndex((d) => d.id === body?.id);
            if (idx >= 0) devDemoDisciplines.splice(idx, 1);
            return Response.json({ deleted: true });
          } catch {
            return Response.json({ error: 'JSON inválido.' }, { status: 400 });
          }
        }
        return Response.json({ disciplines: devDemoDisciplines });
      }
      const demoDisciplines = devDemoDisciplines;
      const demoModules = [
        { id: 'm1', discipline_slug: 'game-design-i', name: 'Fundamentos', slug: 'fundamentos', sort_order: 1 },
        { id: 'm2', discipline_slug: 'game-design-i', name: 'Prática Guiada', slug: 'pratica-guiada', sort_order: 2 }
      ];
      const demoLessons = [
        { id: 'l1', discipline_slug: 'game-design-i', module_id: 'm1', module: 'Fundamentos', slug: 'introducao-ao-tema', title: 'Introdução e Conceitos Fundamentais', lesson_order: 1, reading_minutes: 8, difficulty: 'Introdutório', published: true, tags: ['fundamentos', 'demo'], summary: 'Visão geral dos princípios básicos.', body_markdown: '# Introdução\nConteúdo demo.' },
        { id: 'l2', discipline_slug: 'game-design-i', module_id: 'm2', module: 'Prática Guiada', slug: 'pratica-com-chaves', title: 'Capítulo com Desbloqueio por Frutas', lesson_order: 2, reading_minutes: 12, difficulty: 'Intermediário', published: true, tags: ['pratica'], summary: 'Fluxo de desbloqueio.', body_markdown: '# Prática\nConteúdo demo.' }
      ];
      const demoStudents = [
        { id: 's1', email: 'rm12345@instituicao.edu.br', full_name: 'Ana Silva', is_active: true, year_level: 1, is_alumni: false, discipline_slugs: ['game-design-i'] },
        { id: 's2', email: 'rm67890@instituicao.edu.br', full_name: 'Bruno Costa', is_active: true, year_level: 2, is_alumni: false, discipline_slugs: ['game-design-i', 'producao-multimidia-ii'] },
        { id: 's3', email: 'carla.dias@gmail.com', full_name: 'Carla Dias', is_active: false, year_level: null, is_alumni: false, discipline_slugs: [] }
      ];
      if (pathname === '/api/admin/teacher-guides') {
        if (context.request.method === 'POST' || context.request.method === 'PUT') {
          try {
            const form = await context.request.formData();
            const id = String(form.get('id') ?? '').trim();
            const discipline_slug = String(form.get('discipline_slug') ?? '').trim();
            const module_id = String(form.get('module_id') ?? '').trim();
            const title = String(form.get('title') ?? '').trim();
            if (!discipline_slug || !module_id || !title) {
              return Response.json({ error: 'Preencha disciplina, módulo e título.' }, { status: 400 });
            }
            const record = { id: id || `g-${Date.now()}`, discipline_slug, module_id, title, pdf_name: null };
            const idx = devDemoGuides.findIndex((g) => g.id === record.id);
            if (idx >= 0) devDemoGuides[idx] = record;
            else devDemoGuides.push(record);
            return Response.json({ guide: record });
          } catch {
            return Response.json({ error: 'Dados inválidos.' }, { status: 400 });
          }
        }
        if (context.request.method === 'DELETE') {
          try {
            const body = await context.request.json();
            const idx = devDemoGuides.findIndex((g) => g.id === body?.id);
            if (idx >= 0) devDemoGuides.splice(idx, 1);
            return Response.json({ deleted: true });
          } catch {
            return Response.json({ error: 'JSON inválido.' }, { status: 400 });
          }
        }
        return Response.json({ guides: devDemoGuides });
      }
      if (pathname === '/api/admin/teacher-guide-chapters') {
        if (context.request.method === 'POST' || context.request.method === 'PUT') {
          try {
            const body = await context.request.json();
            const id = body?.id ? String(body.id) : `gc-${Date.now()}`;
            const title = String(body?.title ?? '').trim();
            const slug = (String(body?.slug ?? '').trim() || title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            const record = {
              id,
              guide_id: String(body?.guide_id ?? ''),
              title,
              slug,
              chapter_order: Math.max(1, Number(body?.chapter_order) || 1),
              theory_markdown: String(body?.theory_markdown ?? ''),
              bench_markdown: String(body?.bench_markdown ?? ''),
              student_practice_markdown: String(body?.student_practice_markdown ?? ''),
            };
            const idx = devDemoGuideChapters.findIndex((c) => c.id === record.id);
            if (idx >= 0) devDemoGuideChapters[idx] = record;
            else devDemoGuideChapters.push(record);
            return Response.json({ chapter: record });
          } catch {
            return Response.json({ error: 'JSON inválido.' }, { status: 400 });
          }
        }
        if (context.request.method === 'DELETE') {
          try {
            const body = await context.request.json();
            const idx = devDemoGuideChapters.findIndex((c) => c.id === body?.id);
            if (idx >= 0) devDemoGuideChapters.splice(idx, 1);
            return Response.json({ deleted: true });
          } catch {
            return Response.json({ error: 'JSON inválido.' }, { status: 400 });
          }
        }
        return Response.json({ chapters: devDemoGuideChapters });
      }
      const map: Record<string, unknown> = {
        '/api/admin/disciplines': { disciplines: demoDisciplines },
        '/api/admin/modules': { modules: demoModules },
        '/api/admin/apostilas': { apostilas: demoLessons },
        '/api/admin/students': { students: demoStudents, disciplines: demoDisciplines },
        '/api/admin/lesson-keywords': { keywords: [{ discipline_slug: 'game-design-i', lesson_slug: 'pratica-com-chaves', keyword: '🍎-🍌-🍇-🍓' }] },
        '/api/admin/lesson-keywords/generate': { keyword: '🍎-🍌-🍇-🍓' },
        '/api/admin/administrators': { administrators: [{ id: 'a1', email: 'demo@professor.local', full_name: 'Professor Demo' }] },
        '/api/admin/teachers': { teachers: [] },
        '/api/admin/users': { users: [...demoStudents.map((s) => ({ ...s, role: 'aluno' })), { id: 'a1', email: 'demo@professor.local', full_name: 'Professor Demo', role: 'admin', is_active: true }] },
        '/api/notes': { content: 'Anotação de exemplo no modo demo local.' },
        '/api/progress': { ok: true }
      };
      return Response.json(map[pathname] ?? { ok: true });
    }
    return next();
  }

  const apiRequest = pathname === '/api/admin' || pathname.startsWith('/api/admin/') || pathname === '/api/professor' || pathname.startsWith('/api/professor/');
  const reject = (status: number, message: string) => apiRequest
    ? Response.json({ error: message }, { status })
    : context.redirect(status === 401 ? `/login?next=${encodeURIComponent(pathname)}` : '/aguardando-aprovacao');

  try {
    const supabase = createSupabaseServerClient(context.cookies, context.request);
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return reject(401, 'Autenticação necessária.');

    const { data: profile, error: profileError } = await supabase.from('profiles').select('is_active,role,can_access_teacher_guides,year_level,is_alumni').eq('id', user.id).maybeSingle();
    if (profileError) {
      console.error('Falha ao consultar perfil de acesso no Supabase:', {
        code: profileError.code,
        message: profileError.message,
        status: profileError.status,
        path: pathname,
      });
      return reject(403, 'A conta aguarda aprovação.');
    }
    if (!profile?.is_active) {
      console.warn('Perfil sem acesso ativo no Supabase:', {
        found: Boolean(profile),
        is_active: profile?.is_active ?? null,
        path: pathname,
      });
      return reject(403, 'A conta aguarda aprovação.');
    }
    if (isAdminPath && profile.role !== 'admin') return reject(403, 'Acesso administrativo necessário.');
    if (isTeacherPath && profile.role !== 'admin' && !profile.can_access_teacher_guides) return reject(403, 'Acesso à área do professor necessário.');
    if (isApostila && profile.role !== 'admin') {
      if (profile.role !== 'aluno') return context.redirect('/?acesso=restrito');
      const segments = pathname.split('/').filter(Boolean);
      const discipline = segments[1];
      if (discipline) {
        if (!profile.is_alumni) {
          const { data: assignments, error: assignmentError } = await supabase.from('student_disciplines').select('discipline_slug').eq('user_id', user.id).eq('discipline_slug', discipline).limit(1);
          if (assignmentError) {
            console.error('Falha ao verificar a disciplina do aluno:', assignmentError);
            return context.redirect('/?acesso=restrito');
          }
          if (!assignments?.length) return context.redirect('/?acesso=restrito');
        }

        // Rotas antigas de capítulo também passam pela barreira sequencial.
        // A página principal aplica a mesma regra antes de renderizar conteúdo.
        if (segments.length > 2) {
          const targetSlug = decodeURIComponent(segments.at(-1) ?? '');
          const [{ data: lessons, error: lessonsError }, { data: modules, error: modulesError }, { data: progress, error: progressError }, { data: subject, error: subjectError }, { data: unlocks, error: unlockError }] = await Promise.all([
            supabase.from('apostilas').select('slug,lesson_order,module_id,module,keyword_required').eq('discipline_slug', discipline).eq('published', true),
            supabase.from('modules').select('id,name,sort_order').eq('discipline_slug', discipline).order('sort_order'),
            supabase.from('lesson_progress').select('lesson_slug').eq('user_id', user.id).eq('disciplina_slug', discipline),
            supabase.from('disciplines').select('year_level').eq('slug', discipline).maybeSingle(),
            supabase.from('lesson_unlocks').select('lesson_slug').eq('user_id', user.id).eq('discipline_slug', discipline)
          ]);
          if (lessonsError || modulesError || progressError || subjectError || unlockError) {
            console.error('Falha ao verificar acesso ao capítulo:', lessonsError ?? modulesError ?? progressError ?? subjectError ?? unlockError);
            return context.redirect(`/apostila/${discipline}`);
          }
          const moduleOrder = (lesson: any) => {
            const index = (modules ?? []).findIndex((module) => module.id === lesson.module_id || module.name === lesson.module);
            return index < 0 ? (modules ?? []).length : index;
          };
          const orderedLessons = [...(lessons ?? [])].sort((a, b) => moduleOrder(a) - moduleOrder(b) || a.lesson_order - b.lesson_order || a.slug.localeCompare(b.slug));
          const currentIndex = orderedLessons.findIndex((lesson) => lesson.slug === targetSlug);
          const olderYearAccess = Boolean(profile.is_alumni || (profile.year_level && subject?.year_level && Number(profile.year_level) > Number(subject.year_level)));
          if (currentIndex >= 0) {
            const completed = new Set((progress ?? []).map((row) => row.lesson_slug));
            const lesson = orderedLessons[currentIndex];
            const hubChapterUrl = `/apostila/${discipline}#${encodeURIComponent(targetSlug)}`;
            if (orderedLessons.slice(0, currentIndex).some((previous) => !completed.has(previous.slug))) {
              return context.redirect(hubChapterUrl);
            }
            if (lesson.keyword_required && !olderYearAccess && !(unlocks ?? []).some((row) => row.lesson_slug === targetSlug)) {
              return context.redirect(hubChapterUrl);
            }
          }
        }
      }
    }
    return next();
  } catch (error) {
    console.error('Falha ao validar sessão ou aprovação', error);
    return apiRequest ? Response.json({ error: 'Não foi possível validar o acesso.' }, { status: 503 }) : context.redirect('/login');
  }
});
