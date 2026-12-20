import { access, type Feature as Id } from '@runlime/shared/training';
import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { usePublicSettings } from '@/lib/settings';
import { LinkRow, T } from './ui';

export function useAccess(id: Id) {
  // The pilot issues no subscriber grants. Never retain an active bit across accounts.
  // Server operations independently authorise the caller on each request.
  return access(usePublicSettings(true), id);
}

export function Feature({ id, title, children }: { id: Id; title: string; children: ReactNode }) {
  const router = useRouter();
  const { allowed, label } = useAccess(id);
  if (!allowed) return <LinkRow label={title + ' · Premium'} onPress={() => router.push('/premium')} />;
  return <>{label ? <T variant="caption">{label}</T> : null}{children}</>;
}
