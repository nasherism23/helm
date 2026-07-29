/**
 * The curated library the free tier surfaces so the "One Degree" is
 * never an empty box. Every entry is a concrete, physical, ≤5-minute
 * action written in DESIGN §8 voice: second person, present tense,
 * unhurried; no coach voice, no productivity jargon, no clichés, no
 * exclamation marks.
 *
 * Tagged so `suggestForToday` can bias selection toward whichever
 * of the user's waypoints the action supports. New actions should
 * carry the fewest tags that honestly apply — over-tagging dilutes
 * the match.
 *
 * The paid First Mate (Arc 3) layers over this by generating its own
 * action against the same shape and then falling back to a curated
 * pick when the AI call fails. The library must stand on its own.
 */

export type ActionTag =
  | 'attention'
  | 'body'
  | 'craft'
  | 'family'
  | 'finances'
  | 'home'
  | 'identity'
  | 'learning'
  | 'nature'
  | 'relationship'
  | 'reset'
  | 'work';

export type CuratedAction = {
  id: string;
  text: string;
  tags: readonly ActionTag[];
};

export const CURATED_ACTIONS: readonly CuratedAction[] = [
  // Relationship + family
  {
    id: 'friend-question',
    text: 'Text one old friend a question you actually want the answer to.',
    tags: ['relationship'],
  },
  {
    id: 'partner-day',
    text: 'Ask your partner one specific question about today. Wait for the answer.',
    tags: ['family', 'relationship'],
  },
  {
    id: 'kid-note',
    text: "Write your kid's name at the top of a page and one thing you want them to know.",
    tags: ['family', 'identity'],
  },
  {
    id: 'parent-call',
    text: 'Call a parent. Two minutes is a call.',
    tags: ['family', 'relationship'],
  },
  {
    id: 'thank-you',
    text: 'Send a thank-you to someone who did something small for you last week.',
    tags: ['relationship'],
  },
  {
    id: 'neighbor-name',
    text: 'Say hello to a neighbor by name. If you do not know the name yet, ask.',
    tags: ['relationship'],
  },
  {
    id: 'friend-plan',
    text: 'Propose one specific time to see a friend in person this month.',
    tags: ['relationship'],
  },
  {
    id: 'sibling',
    text: 'Send a photo to a sibling with no caption.',
    tags: ['family', 'relationship'],
  },

  // Body
  {
    id: 'pushups',
    text: 'Do ten push-ups. Bad form counts.',
    tags: ['body'],
  },
  {
    id: 'walk',
    text: 'Walk outside for five minutes without your phone.',
    tags: ['body', 'nature', 'reset'],
  },
  {
    id: 'stretch-back',
    text: 'Stretch your back once. Slowly. Notice which side is tighter.',
    tags: ['body'],
  },
  {
    id: 'water',
    text: 'Drink a full glass of water before you do the next thing.',
    tags: ['body'],
  },
  {
    id: 'stairs',
    text: 'Take the stairs to somewhere you would normally not go.',
    tags: ['body'],
  },
  {
    id: 'stand',
    text: 'Stand up. Roll your shoulders back. Sit down again.',
    tags: ['body', 'reset'],
  },

  // Attention + reset
  {
    id: 'far-look',
    text: 'Look at one thing far away for ten seconds. Actually count.',
    tags: ['attention', 'reset'],
  },
  {
    id: 'breath',
    text: 'Take four slow breaths. Only four. Count them.',
    tags: ['reset', 'attention'],
  },
  {
    id: 'silent-minute',
    text: 'Sit with no input for one minute. Not meditation. Just sit.',
    tags: ['reset', 'attention'],
  },
  {
    id: 'notice-weather',
    text: 'Step outside and notice the weather. Come back in.',
    tags: ['attention', 'nature', 'reset'],
  },
  {
    id: 'phone-away',
    text: 'Put your phone in a different room for five minutes.',
    tags: ['reset'],
  },

  // Nature + home
  {
    id: 'water-plant',
    text: 'Water one plant. If you have none, look at a tree for a minute.',
    tags: ['home', 'nature'],
  },
  {
    id: 'window-open',
    text: 'Open a window. Leave it open a little longer than feels normal.',
    tags: ['home', 'nature'],
  },
  {
    id: 'floor-pickup',
    text: 'Pick up one thing off the floor and put it somewhere better.',
    tags: ['home'],
  },
  {
    id: 'sink-empty',
    text: 'Empty the sink. Not the whole kitchen — just the sink.',
    tags: ['home'],
  },
  {
    id: 'walk-block',
    text: 'Walk one block outside. Notice one thing you have never noticed there.',
    tags: ['nature', 'attention', 'body'],
  },
  {
    id: 'watch-sky',
    text: 'Watch the sky for two minutes. Nothing else.',
    tags: ['nature', 'attention', 'reset'],
  },

  // Craft + learning
  {
    id: 'read-page',
    text: 'Read one page. Any page. Anything printed.',
    tags: ['learning'],
  },
  {
    id: 'draft-sentence',
    text: 'Open the thing you are writing and change one sentence.',
    tags: ['craft', 'work'],
  },
  {
    id: 'sketch',
    text: 'Sketch one object in front of you. Twenty seconds is enough.',
    tags: ['craft'],
  },
  {
    id: 'note-idea',
    text: 'Write down one idea you had this week before it leaves.',
    tags: ['craft', 'attention'],
  },
  {
    id: 'instrument',
    text: 'Pick up your instrument. Play one thing badly. Put it down.',
    tags: ['craft'],
  },
  {
    id: 'learn-word',
    text: 'Look up one word you have been pretending to know.',
    tags: ['learning'],
  },

  // Work + finances
  {
    id: 'ship-small',
    text: 'Ship the smallest part of what you are building. Not perfect. Shipped.',
    tags: ['work', 'craft'],
  },
  {
    id: 'one-email',
    text: 'Send one email you have been avoiding. Short is fine.',
    tags: ['work'],
  },
  {
    id: 'work-block',
    text: 'Close every tab except the one that matters.',
    tags: ['work', 'reset'],
  },
  {
    id: 'money-look',
    text: 'Look at your balance. Do nothing else.',
    tags: ['finances'],
  },
  {
    id: 'auto-transfer',
    text: 'Move any amount to savings. Any amount.',
    tags: ['finances'],
  },
  {
    id: 'subscription-review',
    text: 'Cancel one subscription you no longer use.',
    tags: ['finances'],
  },

  // Identity — actions that reinforce who you say you are
  {
    id: 'kept-word',
    text: 'Pick one small thing you said you would do. Do that one.',
    tags: ['identity'],
  },
  {
    id: 'apologize',
    text: 'Apologize for something small before it grows.',
    tags: ['identity', 'relationship'],
  },
  {
    id: 'no-scroll',
    text: 'Choose one time today when you will not open the app you always open.',
    tags: ['identity', 'reset'],
  },
  {
    id: 'quiet-thanks',
    text: 'Thank someone in a way they will not expect.',
    tags: ['relationship', 'identity'],
  },
];

export const findAction = (id: string): CuratedAction | null =>
  CURATED_ACTIONS.find((a) => a.id === id) ?? null;
