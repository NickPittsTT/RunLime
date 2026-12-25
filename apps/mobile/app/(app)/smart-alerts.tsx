import { Feature } from '@/components/Feature';
import { NewRaceAlerts } from '@/components/NewRaceAlerts';
import { Screen, T } from '@/components/ui';

/** From the calendar and from Training: the same choice as in Notification settings. */
export default function SmartAlerts() {
  return (
    <Screen>
      <Feature id="smart_alerts" title="New-race alerts">
        <NewRaceAlerts />
        <T variant="caption">Alerts go to the bell, and to your phone if phone notifications are on.</T>
      </Feature>
    </Screen>
  );
}
