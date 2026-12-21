import { coachLibrary, parseSeasonOverrides, seasonWindows } from '@runlime/shared/training';
import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { SeasonForm } from './SeasonForm';

/** Coach seasons (21-11 §8): the app's dates for this year and next, and the admin override for one season in one year. */
export default async function SeasonsAdmin() {
  const { supabase } = await requireAdmin('/admin/seasons');
  const { data } = await supabase.from('app_settings').select('value').eq('key', 'coach.season_overrides').maybeSingle();
  const overrides = parseSeasonOverrides(data?.value);
  const names = new Map(coachLibrary().seasons.map((s) => [s.id, s.name]));
  const year = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Port_of_Spain', year: 'numeric' }).format(new Date()));
  return (
    <>
      <PageTitle lead="Coach seasons follow the Carnival table and Easter. Move a season here only if its real dates change (for example a moved Carnival). Changes need MFA and are recorded in the audit log. Joining a season stays on each runner’s phone; seasons are never on boards.">
        Seasons
      </PageTitle>
      {[year, year + 1].map((y) => (
        <section key={y} className="mb-8">
          <h2 className="text-xl font-bold mb-1">{y}</h2>
          <div className="divide-y divide-line max-w-3xl">
            {seasonWindows(y, overrides).map((w) => (
              <SeasonForm key={`${w.id}-${y}`} season={w.id} name={names.get(w.id) ?? w.id} year={y} from={w.from} to={w.to} overridden={w.overridden} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
