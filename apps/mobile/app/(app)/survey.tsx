import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, Chip, Notice, Screen, T, TextField } from '@/components/ui';
import { myOpenSurvey, submitSurvey, type Survey, type SurveyAnswers } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';

/** Slice 6.29: the pilot survey (optional, answered once, every question optional). */
export default function SurveyScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const [survey, setSurvey] = useState<Survey | null | undefined>(undefined);
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    void myOpenSurvey().then((s) => active && setSurvey(s));
    return () => {
      active = false;
    };
  }, []);

  if (survey === undefined) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Pilot survey' }} />
        <ActivityIndicator accessibilityLabel="Loading" />
      </Screen>
    );
  }
  if (done || survey === null) {
    return (
      <Screen testID="survey-none">
        <Stack.Screen options={{ title: 'Pilot survey' }} />
        {done ? <Notice tone="success">Thank you. Your answers were sent.</Notice> : <T>There’s no survey to answer right now. Thank you for checking.</T>}
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const pick = (id: string, option: string, multi: boolean) =>
    setAnswers((a) => {
      if (!multi) return { ...a, [id]: a[id] === option ? '' : option };
      const now = Array.isArray(a[id]) ? (a[id] as string[]) : [];
      return { ...a, [id]: now.includes(option) ? now.filter((o) => o !== option) : [...now, option] };
    });

  const send = async () => {
    setBusy(true);
    setError(undefined);
    const res = await submitSurvey(survey, answers);
    setBusy(false);
    if (!res.ok) return setError(res.message);
    setDone(true);
  };

  return (
    <Screen testID="survey">
      <Stack.Screen options={{ title: 'Pilot survey' }} />
      <T variant="title">{survey.title}</T>
      {survey.intro ? <T variant="muted">{survey.intro}</T> : null}
      <T variant="caption">Your answers go to the RunLime team with your account. After the pilot review they are unlinked from your account. You can see them in Your data.</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {survey.questions.map((q, i) => (
        <View key={q.id} style={{ gap: spacing.sm }}>
          <T style={{ fontWeight: '700' }}>{`${i + 1}. ${q.text}`}</T>
          {q.kind === 'text' ? (
            <TextField
              label="Your answer (optional)"
              value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
              onChangeText={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
              multiline
              maxLength={1000}
              style={{ minHeight: 90, textAlignVertical: 'top' }}
            />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }} accessibilityRole={q.kind === 'single' ? 'radiogroup' : undefined}>
              {(q.options ?? []).map((o) => {
                const a = answers[q.id];
                const selected = Array.isArray(a) ? a.includes(o) : a === o;
                return <Chip key={o} label={o} selected={selected} onPress={() => pick(q.id, o, q.kind === 'multi')} />;
              })}
            </View>
          )}
          {q.kind === 'multi' ? <T variant="caption">Choose any that apply.</T> : null}
        </View>
      ))}
      <Button label="Send answers" busy={busy} onPress={() => void send()} />
    </Screen>
  );
}
