'use client';
import { useActionState } from 'react';
import { Button, Field, Input, Notice, Textarea } from '@/components/ui';
import { anonymiseSurveyAction, saveSurveyAction } from '@/lib/feedback-actions';

export interface SurveyFormValues {
  id?: string;
  title: string;
  intro: string;
  questions: string;
  opens_at: string;
  closes_at: string;
  locked: boolean;
}

export function SaveSurvey({ v }: { v: SurveyFormValues }) {
  const [state, act, pending] = useActionState(saveSurveyAction, {});
  const key = v.id ?? 'new';
  return (
    <form action={act} className="grid gap-3">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <Field label="Title" htmlFor={`t-${key}`}>
        <Input id={`t-${key}`} name="title" defaultValue={v.title} maxLength={120} required />
      </Field>
      <Field label="Introduction (optional)" htmlFor={`i-${key}`}>
        <Textarea id={`i-${key}`} name="intro" defaultValue={v.intro} maxLength={1000} rows={3} />
      </Field>
      <Field
        label="Questions (JSON)"
        hint={v.locked ? 'People have answered, so the questions can no longer change.' : 'Each: {"id":"ease","kind":"single"|"multi"|"text","text":"…","options":["…","…"]}. Every question is optional for the runner.'}
        htmlFor={`q-${key}`}
      >
        <Textarea id={`q-${key}`} name="questions" defaultValue={v.questions} rows={10} readOnly={v.locked} className="font-mono text-sm" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Opens (Port of Spain time)" hint="Empty = draft: nobody sees it." htmlFor={`o-${key}`}>
          <Input id={`o-${key}`} name="opens_at" type="datetime-local" defaultValue={v.opens_at} />
        </Field>
        <Field label="Closes (optional)" htmlFor={`c-${key}`}>
          <Input id={`c-${key}`} name="closes_at" type="datetime-local" defaultValue={v.closes_at} />
        </Field>
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {v.id ? 'Save survey' : 'Create survey'}
        </Button>
      </div>
      {state.ok && <Notice tone="success">{state.ok}</Notice>}
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}

export function AnonymiseSurvey({ id }: { id: string }) {
  const [state, act, pending] = useActionState(anonymiseSurveyAction, {});
  if (state.ok) return <Notice tone="success">{state.ok}</Notice>;
  return (
    <form action={act} className="mt-3 grid gap-2">
      <input type="hidden" name="id" value={id} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" className="mt-1" />
        <span>Unlink every answer from its account and close this survey for good (after the pilot review). This can’t be undone.</span>
      </label>
      <div>
        <Button type="submit" variant="danger" disabled={pending}>
          Make answers anonymous
        </Button>
      </div>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}
