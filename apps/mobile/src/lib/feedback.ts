import Constants from 'expo-constants';
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { z } from 'zod';
import { callFunction } from './edgeFunctions';
import { friendlyError } from './errors';
import { supabase } from './supabase';
import { countUsage } from './usage';

/** Slice 6.29 (owner message 2026-12-13-07): pilot feedback and the pilot survey. */
export type Result<T> = { ok: true; data: T } | { ok: false; message: string };

export const FEEDBACK_CATEGORIES = [
  { value: 'bug', label: 'Something isn’t working' },
  { value: 'idea', label: 'An idea' },
  { value: 'confusing', label: 'Something is confusing' },
  { value: 'praise', label: 'Something I like' },
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]['value'];

export const feedbackSchema = z.object({
  category: z.enum(['bug', 'idea', 'confusing', 'praise'], { message: 'Choose what your feedback is about.' }),
  message: z.string().trim().min(5, 'Please write a little more (at least 5 characters).').max(2000),
});

/** The phone's model name (Android reports it to apps without a permission); never an id. */
export function deviceModel(): string | null {
  const consts = (Platform as { constants?: { Brand?: unknown; Model?: unknown } }).constants ?? {};
  const brand = typeof consts.Brand === 'string' ? consts.Brand : '';
  const model = typeof consts.Model === 'string' ? consts.Model : '';
  const name = `${brand} ${model}`.trim();
  return name ? name.slice(0, 80) : null;
}

export interface Screenshot {
  uri: string;
  width: number;
  height: number;
}

/**
 * Pick a screenshot with the system picker (no media permission) and re-encode it on the phone (longest side 1600 px,
 * JPEG), which drops location and other metadata; the server strips metadata again.
 */
export async function pickScreenshot(): Promise<Screenshot | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  const resize = asset.width >= asset.height ? { width: Math.min(asset.width, 1600) } : { height: Math.min(asset.height, 1600) };
  const out = await manipulateAsync(asset.uri, [{ resize }], { compress: 0.8, format: SaveFormat.JPEG });
  return { uri: out.uri, width: out.width, height: out.height };
}

const UPLOAD_MESSAGES: Record<string, string> = {
  too_large: 'That screenshot is too large. Try another one, or send without it.',
  not_a_photo: 'That file is not an image we can use. Try another one, or send without it.',
  bad_size: 'That image is too small or too large. Try another one, or send without it.',
};

export interface FeedbackInput {
  category: FeedbackCategory;
  message: string;
  screen: string | null;
  screenshot: Screenshot | null;
}

/** Sends feedback. With a screenshot it goes through the "feedback" Edge Function; without, straight to the database. */
export async function sendFeedback(input: FeedbackInput): Promise<Result<{ screenshotSaved: boolean }>> {
  const meta = {
    app_version: Constants.expoConfig?.version ?? null,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    device_model: deviceModel(),
  };
  if (!input.screenshot) {
    const { error } = await supabase.rpc('submit_feedback', {
      p_category: input.category,
      p_message: input.message.trim(),
      p_screen: input.screen,
      p_app_version: meta.app_version,
      p_platform: meta.platform,
      p_device_model: meta.device_model,
      p_with_screenshot: false,
    });
    if (error) return { ok: false, message: friendlyError(error) };
    countUsage('feedback.send');
    return { ok: true, data: { screenshotSaved: false } };
  }
  const form = new FormData();
  form.append('screenshot', { uri: input.screenshot.uri, name: 'screenshot.jpg', type: 'image/jpeg' } as unknown as Blob);
  form.append('category', input.category);
  form.append('message', input.message.trim());
  if (input.screen) form.append('screen', input.screen);
  if (meta.app_version) form.append('app_version', meta.app_version);
  form.append('platform', meta.platform);
  if (meta.device_model) form.append('device_model', meta.device_model);
  try {
    const res = await callFunction('feedback', { method: 'POST', body: form });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; screenshot?: boolean; error?: string; message?: string };
    if (res.ok && body.ok) {
      countUsage('feedback.send');
      return { ok: true, data: { screenshotSaved: body.screenshot === true } };
    }
    return { ok: false, message: UPLOAD_MESSAGES[body.error ?? ''] ?? body.message ?? 'We could not send your feedback. Please try again.' };
  } catch {
    return { ok: false, message: 'We could not send your feedback. Check your connection and try again.' };
  }
}

/** Account deletion: remove feedback screenshot files first (the rows go with the account). */
export async function deleteAllFeedbackScreenshots(): Promise<boolean> {
  try {
    return (await callFunction('feedback', { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) })).ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Pilot survey
// ---------------------------------------------------------------------------
const questionSchema = z.object({
  id: z.string(),
  kind: z.enum(['single', 'multi', 'text']),
  text: z.string(),
  options: z.array(z.string()).optional(),
});
export type SurveyQuestion = z.infer<typeof questionSchema>;
const surveySchema = z.object({
  id: z.string(),
  title: z.string(),
  intro: z.string().nullable(),
  questions: z.array(questionSchema),
  closes_at: z.string().nullable(),
});
export type Survey = z.infer<typeof surveySchema>;
export type SurveyAnswers = Record<string, string | string[]>;

/** The open survey this person hasn't answered yet, or null. */
export async function myOpenSurvey(): Promise<Survey | null> {
  try {
    const { data, error } = await supabase.rpc('my_open_survey');
    if (error) return null;
    const parsed = z.array(surveySchema).safeParse(data);
    return parsed.success ? (parsed.data[0] ?? null) : null;
  } catch {
    return null; // offline: the survey is offered next time
  }
}

/** Drops empty answers; every question is optional. */
export function cleanAnswers(questions: SurveyQuestion[], answers: SurveyAnswers): SurveyAnswers {
  const out: SurveyAnswers = {};
  for (const q of questions) {
    const a = answers[q.id];
    if (a === undefined) continue;
    if (Array.isArray(a)) {
      if (a.length > 0) out[q.id] = a;
    } else if (a.trim() !== '') out[q.id] = q.kind === 'text' ? a.trim().slice(0, 1000) : a;
  }
  return out;
}

export async function submitSurvey(survey: Survey, answers: SurveyAnswers): Promise<Result<true>> {
  const { error } = await supabase.rpc('submit_survey_response', { p_survey: survey.id, p_answers: cleanAnswers(survey.questions, answers) });
  if (error) return { ok: false, message: friendlyError(error) };
  countUsage('survey.answer');
  return { ok: true, data: true };
}

/** True while a pilot survey is open and this person hasn't answered it (re-checked when a screen comes into focus). */
export function useOpenSurvey(): boolean {
  const [open, setOpen] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void myOpenSurvey().then((s) => active && setOpen(s !== null));
      return () => {
        active = false;
      };
    }, []),
  );
  return open;
}
