/**
 * The curated waypoints library the free tier surfaces during onboarding
 * (and anywhere waypoints need to be suggested rather than typed from
 * nothing — DESIGN §11.5). Each entry is a short, identity-shaped phrase
 * a user might tap-adopt as a meaningful mark to steer toward on the way
 * to their North Star.
 *
 * Voice per DESIGN §8: second person, present tense, warm, unhurried;
 * never coach-speak, never productivity jargon, never a cliché.
 *
 * Tagged against `ActionTag` so a waypoint adopted here matches cleanly
 * against the daily curated actions on home. Keep tag counts small —
 * over-tagging widens the match noise.
 *
 * The paid First Mate replaces this list with AI-generated waypoints
 * shaped to the user's North Star; the seam is at the screen level, so
 * the shape here stays the shape the AI has to conform to.
 */

import type { ActionTag } from './actions';

export type CuratedWaypoint = {
  id: string;
  label: string;
  tags: readonly ActionTag[];
};

export const CURATED_WAYPOINTS: readonly CuratedWaypoint[] = [
  { id: 'water', label: 'Live near water', tags: ['nature', 'home'] },
  { id: 'trust', label: 'Be a parent my kids trust', tags: ['family', 'identity'] },
  { id: 'hands', label: 'Make something with my hands', tags: ['craft'] },
  { id: 'body', label: 'Move like an animal', tags: ['body'] },
  { id: 'read', label: 'Read something real', tags: ['learning'] },
  { id: 'cook', label: 'Cook for people', tags: ['home', 'family'] },
  { id: 'friends', label: 'Call the friends I have drifted from', tags: ['relationship'] },
  { id: 'money', label: 'Money that lets me choose', tags: ['finances'] },
  { id: 'places', label: 'See places I keep meaning to see', tags: ['nature'] },
  { id: 'honest', label: 'Say what I mean', tags: ['identity'] },
  { id: 'attention', label: 'Notice the day I am in', tags: ['attention', 'reset'] },
  { id: 'work', label: 'Ship work I am proud of', tags: ['work', 'craft'] },
];
