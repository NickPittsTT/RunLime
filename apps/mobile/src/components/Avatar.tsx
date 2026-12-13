import { colors } from '@runlime/ui-tokens';
import { Image, useColorScheme, View } from 'react-native';
import { useState } from 'react';
import { usePhotoUri } from '@/lib/profilePhoto';
import { Graphic } from './Graphic';
import { T } from './ui';

export function initials(name: string): string {
  // Words that start with a letter or digit only, so "Ana (sample)" gives "A", not "A(".
  const parts = name.trim().split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase() || '?';
}

/**
 * Profile photo (private, through a signed link), or initials on the approved initials background (slice 6.26) when
 * there is none or it isn't allowed. Initials are real text (ink on the light art, white on the dark art: both well
 * over 4.5:1). Never a generated face.
 */
export function Avatar({ name, path, size = 56 }: { name: string; path?: string | null; size?: number }) {
  const uri = usePhotoUri(path);
  const [failed, setFailed] = useState<string | null>(null);
  const dark = useColorScheme() === 'dark';
  if (uri && failed !== uri) {
    return (
      <Image
        testID="avatar-photo"
        source={{ uri }}
        accessibilityIgnoresInvertColors
        accessibilityLabel={`Profile photo of ${name}`}
        onError={() => setFailed(uri)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.lime }}
      />
    );
  }
  return (
    <View testID="avatar-initials" style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Graphic slot="avatar/initials-background" size={size} style={{ position: 'absolute', top: 0, left: 0 }} />
      <T style={{ color: dark ? '#FFFFFF' : colors.ink, fontWeight: '800', fontSize: size * 0.36 }}>{initials(name)}</T>
    </View>
  );
}
