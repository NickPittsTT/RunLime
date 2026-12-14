import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { csvCell } from '@/lib/csv';

export const dynamic = 'force-dynamic';

interface Question {
  id: string;
  text: string;
}

/** Slice 6.29: survey results as a table, one row per answer set. Answers only: no names or account ids. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return new Response('Not found', { status: 404 });
  const { supabase } = await requireAdmin('/admin/surveys');
  const [{ data: surveys }, { data: rows, error }] = await Promise.all([
    supabase.rpc('admin_surveys'),
    supabase.rpc('admin_survey_responses', { p_survey: id }),
  ]);
  const survey = ((surveys ?? []) as { id: string; title: string; questions: Question[] }[]).find((s) => s.id === id);
  if (!survey || error) return new Response('Not found', { status: 404 });
  const header = ['Sent (Port of Spain)', ...survey.questions.map((q) => q.text)];
  const fmt = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeStyle: 'short', hour12: false, timeZone: 'America/Port_of_Spain' });
  const lines = [header.map(csvCell).join(',')];
  for (const r of (rows ?? []) as { submitted_at: string; answers: Record<string, unknown> }[]) {
    lines.push([fmt.format(new Date(r.submitted_at)), ...survey.questions.map((q) => r.answers[q.id])].map(csvCell).join(','));
  }
  const name = survey.title.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'survey';
  return new Response(`﻿${lines.join('\r\n')}\r\n`, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${name}-results.csv"`,
      'cache-control': 'no-store',
    },
  });
}
