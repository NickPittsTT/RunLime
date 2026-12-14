import { formatDuration } from '@runlime/shared/runs';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Notice, T, TextButton, TextField } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { z } from 'zod';

const schema = z
  .object({
    imported_at: z.string(),
    source_note: z.string().nullable(),
    from: z.string().nullable().optional(),
    rows: z.array(z.object({ id: z.string(), place: z.number().nullable(), bib: z.string().nullable(), name: z.string(), category: z.string().nullable(), distance: z.string().nullable(), time_s: z.number().nullable(), is_me: z.boolean() })),
  })
  .nullable();
type Results = NonNullable<z.infer<typeof schema>>;
const TOP = 10;

async function fetchResults(eventId: string): Promise<Results | null> {
  try {
    const { data, error } = await supabase.rpc('event_results', { p_event: eventId });
    const parsed = schema.safeParse(data ?? null);
    return !error && parsed.success && parsed.data && parsed.data.rows.length ? parsed.data : null;
  } catch {
    return null; // results are optional on the page
  }
}

/**
 * Slice 6.21: the organiser's official results on the race page, apart from community times.
 * Matching is opt-in: find your name and tap "This is me" (signed-in runners only); undo any time.
 */
export function OfficialResults({ eventId, guest = false }: { eventId: string; guest?: boolean }) {
  const router = useRouter();
  const [res, setRes] = useState<Results | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void fetchResults(eventId).then((r) => active && setRes(r));
    return () => {
      active = false;
    };
  }, [eventId]);
  if (!res) return null;

  async function claim(id: string, on: boolean) {
    setError(null);
    const { error: e } = await supabase.rpc('claim_result', { p_result: id, p_claim: on });
    if (e) setError(e.code === '23505' ? 'Someone else has said this result is theirs. Contact support if it is yours.' : 'That did not work. Check your connection and try again.');
    setRes(await fetchResults(eventId));
  }

  const needle = q.trim().toLowerCase();
  const mine = res.rows.find((r) => r.is_me);
  const shown = needle ? res.rows.filter((r) => r.name.toLowerCase().includes(needle) || (r.bib ?? '') === needle).slice(0, 20) : res.rows.slice(0, TOP);
  const line = (r: Results['rows'][number]) => `${r.place ?? '–'}. ${r.name}${r.time_s ? ` · ${formatDuration(r.time_s)}` : ''}${r.category ? ` · ${r.category}` : ''}`;

  return (
    <View testID="official-results" style={{ gap: 6 }}>
      <T variant="title">{`Official results from ${res.from ?? 'the race organiser'}`}</T>
      <T variant="caption">
        Not RunLime times; questions about a result go to the organiser. Your line counts for leaderboards and badges once you tap &quot;This is me&quot;.
      </T>
      {mine ? (
        <Notice tone="success">
          <View style={{ gap: 4 }}>
            <T>{`Your result: ${line(mine)}`}</T>
            <TextButton label="This isn't me" onPress={() => void claim(mine.id, false)} />
          </View>
        </Notice>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <TextField label="Find a name or bib" value={q} onChangeText={setQ} autoCorrect={false} testID="results-search" />
      {shown.map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <T style={{ flex: 1 }}>{line(r)}</T>
          {!guest && needle && !r.is_me ? <TextButton label="This is me" accessibilityHint={`Links ${r.name} to your account`} onPress={() => void claim(r.id, true)} /> : null}
          {!guest && needle ? (
            <TextButton
              label="Report"
              accessibilityHint={`Report the result for ${r.name}: wrong details, or a name to take down`}
              onPress={() => router.push({ pathname: '/report', params: { kind: 'result', ref: r.id, name: r.name } })}
            />
          ) : null}
        </View>
      ))}
      {!needle && res.rows.length > TOP ? <T variant="caption">{`Top ${TOP} of ${res.rows.length}. Search to find anyone else.`}</T> : null}
      {needle && shown.length === 0 ? <T variant="muted">No one by that name or bib.</T> : null}
    </View>
  );
}
