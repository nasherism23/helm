/**
 * Notification scheduler for the free tier.
 *
 * Two rotating things:
 *  1. A daily reflection at the user's chosen `daily_prompt_time`.
 *     iOS caps pending notifications; we batch-schedule a rolling
 *     14-day window and refresh whenever the app opens (and after a
 *     profile edit) so lines rotate without letting the calendar
 *     drift too far ahead of the numbers.
 *  2. A single drift nudge scheduled for 3 days after the last
 *     completed degree — if that moment is still in the future.
 *     Every re-schedule clears the previous one, so a user who has
 *     just marked done will not have a stale nudge lurking.
 *
 * Permission is requested lazily on the first scheduling attempt.
 * Copy is generated purely (see `copy.ts`) so tests exercise it
 * without touching the platform.
 */

import * as Notifications from 'expo-notifications';

import type { Degree, Kid, Profile } from '@/lib/db/types';
import { seasonsRemaining, currentSeasonOrdinal, weekendsWithKid } from '@/lib/seasons';

import { driftLine, generateDailyLines, lineForDay } from './copy';

const DAILY_CATEGORY = 'helm.daily-reflection';
const DRIFT_CATEGORY = 'helm.drift-nudge';
const DAILY_SCHEDULE_DAYS = 14;
const DRIFT_QUIET_DAYS = 3;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestPermissionsIfNeeded(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  // Only ever prompt when the OS reports the user has never been asked.
  // On iOS a denial is permanent from the system's side; on Android
  // `status === 'denied'` after a decline is a signal to stop pestering.
  // Both cases fall through to a silent no-op.
  if (existing.status !== 'undetermined') return false;
  const result = await Notifications.requestPermissionsAsync();
  return result.granted;
}

export async function refreshSchedule(input: {
  profile: Profile;
  now: Date;
  lastCompletedAt: Date | null;
}): Promise<void> {
  const granted = await requestPermissionsIfNeeded();
  if (!granted) return;

  await cancelBy(DAILY_CATEGORY);
  await cancelBy(DRIFT_CATEGORY);

  await scheduleDailyLines(input.profile, input.now);
  await scheduleDriftNudge(input.now, input.lastCompletedAt);
}

async function scheduleDailyLines(profile: Profile, now: Date): Promise<void> {
  const [hourStr, minStr] = profile.dailyPromptTime.split(':');
  const hour = Number(hourStr);
  const minute = Number(minStr);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return;

  const { season, ordinal } = currentSeasonOrdinal(profile.birthdate, now);
  const remaining = seasonsRemaining(profile.birthdate, profile.lifeExpectancy, now);
  const kids = profile.kids.map((kid: Kid) => ({
    label: kid.label,
    weekendsLeft: weekendsWithKid(kid.birthdate, now),
  }));

  const lines = generateDailyLines({
    season,
    ordinal,
    lifeExpectancy: profile.lifeExpectancy,
    remaining,
    kids,
  });
  if (lines.length === 0) return;

  const startEpochDay = Math.floor(now.getTime() / 86_400_000);
  for (let i = 0; i < DAILY_SCHEDULE_DAYS; i += 1) {
    const fireTime = new Date(now);
    fireTime.setDate(fireTime.getDate() + i);
    fireTime.setHours(hour, minute, 0, 0);
    if (fireTime.getTime() <= now.getTime()) continue;

    const body = lineForDay(lines, startEpochDay + i);
    await Notifications.scheduleNotificationAsync({
      identifier: `${DAILY_CATEGORY}.${i}`,
      content: {
        title: 'Helm',
        body,
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireTime,
      },
    });
  }
}

async function scheduleDriftNudge(now: Date, lastCompletedAt: Date | null): Promise<void> {
  if (!lastCompletedAt) return;
  const nudgeAt = new Date(lastCompletedAt.getTime() + DRIFT_QUIET_DAYS * 86_400_000);
  if (nudgeAt.getTime() <= now.getTime()) return;

  const quietDays = Math.max(
    DRIFT_QUIET_DAYS,
    Math.floor((nudgeAt.getTime() - lastCompletedAt.getTime()) / 86_400_000),
  );

  await Notifications.scheduleNotificationAsync({
    identifier: DRIFT_CATEGORY,
    content: {
      title: 'Helm',
      body: driftLine(quietDays),
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: nudgeAt,
    },
  });
}

async function cancelBy(prefix: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => (n.identifier ?? '').startsWith(prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

export function lastCompletedFromDegrees(degrees: readonly Degree[]): Date | null {
  let latest: Date | null = null;
  for (const d of degrees) {
    if (!d.completedAt) continue;
    if (!latest || d.completedAt.getTime() > latest.getTime()) latest = d.completedAt;
  }
  return latest;
}
