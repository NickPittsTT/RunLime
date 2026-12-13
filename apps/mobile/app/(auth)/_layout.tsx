import { Stack } from 'expo-router';
import { useHeaderOptions } from '@/lib/theme';

export default function AuthLayout() {
  const headerOptions = useHeaderOptions();
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Welcome to RunLime', headerShown: false }} />
      <Stack.Screen name="blocked" options={{ title: '', headerBackVisible: false, gestureEnabled: false }} />
      <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
      <Stack.Screen name="code" options={{ title: 'Enter your code' }} />
      <Stack.Screen name="browse" options={{ title: 'Races' }} />
      <Stack.Screen name="browse-race" options={{ title: 'Race details' }} />
    </Stack>
  );
}
