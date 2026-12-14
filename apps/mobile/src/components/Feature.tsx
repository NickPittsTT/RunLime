import { access, type Feature as Id } from '@runlime/shared/training';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { premiumEnabled } from '@/lib/premium';
import { usePublicSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import { LinkRow, T } from './ui';

export function useAccess(id: Id) {
  const settings = usePublicSettings();
  const [active, setActive] = useState(false);
  const enabled = premiumEnabled(settings);
  useEffect(() => {
    let mounted = true;
    if (enabled) void supabase.rpc('premium_status').then(({ data, error }) => {
      if (mounted) setActive(!error && data?.active === true);
    });
    return () => { mounted = false; };
  }, [enabled]);
  return access(settings, id, active);
}

export function Feature({ id, title, children }: { id: Id; title: string; children: ReactNode }) {
  const router = useRouter();
  const { allowed, label } = useAccess(id);
  if (!allowed) return <LinkRow label={title + ' · Premium'} onPress={() => router.push('/premium')} />;
  return <>{label ? <T variant="caption">{label}</T> : null}{children}</>;
}
