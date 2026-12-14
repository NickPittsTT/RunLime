import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { AnonymiseSurvey, SaveSurvey } from './SurveyForms';

interface SurveyRow {
  id: string;
  title: string;
  intro: string | null;
  questions: unknown;
  opens_at: string | null;
  closes_at: string | null;
  answers_anonymised_at: string | null;
  responses: number;
  created_at: string;
}

/** ISO → "YYYY-MM-DDTHH:mm" in Port of Spain time (UTC−4) for datetime-local inputs. */
const local = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 4 * 3600_000).toISOString().slice(0, 16) : '');
const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

function state(s: SurveyRow): string {
  if (s.answers_anonymised_at) return `Closed, answers anonymous since ${when(s.answers_anonymised_at)}`;
  if (!s.opens_at) return 'Draft (not scheduled)';
  const now = Date.now();
  if (new Date(s.opens_at).getTime() > now) return `Scheduled: opens ${when(s.opens_at)}`;
  if (s.closes_at && new Date(s.closes_at).getTime() <= now) return `Closed ${when(s.closes_at)}`;
  return `Open${s.closes_at ? ` until ${when(s.closes_at)}` : ''}`;
}

const EXAMPLE = JSON.stringify([{ id: 'ease', kind: 'single', text: 'How easy was RunLime to use?', options: ['Easy', 'OK', 'Hard'] }], null, 2);

/** Slice 6.29: the pilot survey. Optional for runners, answered once; results download as a table without names. */
export default async function Surveys() {
  const { supabase } = await requireAdmin('/admin/surveys');
  const { data } = await supabase.rpc('admin_surveys');
  const rows = (data ?? []) as SurveyRow[];
  return (
    <>
      <PageTitle lead="Schedule the pilot survey for the app. It is optional and each person answers once. Download the results as a table (answers only, no names), then make the answers anonymous after the pilot review.">
        Surveys
      </PageTitle>
      {rows.map((s) => (
        <section key={s.id} className="mb-10 rounded-lg border border-line p-4" data-testid="survey">
          <h2 className="m-0 text-xl font-bold">{s.title}</h2>
          <p className="m-0 mt-1 text-sm text-ink-muted">
            {state(s)} · {s.responses} {s.responses === 1 ? 'answer' : 'answers'}
            {s.responses > 0 ? (
              <>
                {' · '}
                <a href={`/admin/surveys/${s.id}/results.csv`}>Download results (CSV)</a>
              </>
            ) : null}
          </p>
          <div className="mt-4">
            <SaveSurvey
              v={{
                id: s.id,
                title: s.title,
                intro: s.intro ?? '',
                questions: JSON.stringify(s.questions, null, 2),
                opens_at: local(s.opens_at),
                closes_at: local(s.closes_at),
                locked: s.responses > 0,
              }}
            />
          </div>
          {!s.answers_anonymised_at && s.responses > 0 ? <AnonymiseSurvey id={s.id} /> : null}
        </section>
      ))}
      <h2 className="text-xl font-bold mb-3">New survey</h2>
      <SaveSurvey v={{ title: '', intro: '', questions: EXAMPLE, opens_at: '', closes_at: '', locked: false }} />
    </>
  );
}
