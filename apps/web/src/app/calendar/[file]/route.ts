import { GET as race } from '../../e/[slug]/calendar.ics/route';

export const dynamic = 'force-dynamic';

/** Calendar files live outside /e/, because the installed app opens every /e/… address itself (Android App Links). */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const slug = /^([a-z0-9-]+)\.ics$/.exec((await params).file)?.[1];
  if (!slug) return new Response('Not found', { status: 404 });
  return race(req, { params: Promise.resolve({ slug }) });
}
