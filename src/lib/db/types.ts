/**
 * Domain types for the local persistence layer.
 *
 * These are the shapes screens work with — not raw row shapes. The
 * repo functions translate at the SQL boundary so nothing above the
 * db module sees a string date or a snake_case column. See
 * `src/lib/db/repos.ts` for the mappers.
 */

export type Profile = {
  birthdate: Date;
  lifeExpectancy: number;
  kids: Kid[];
  /** Wall time "HH:MM" for the daily notification. */
  dailyPromptTime: string;
  /**
   * Answer to the onboarding "any children?" gate. `null` means never
   * asked (pre-migration profiles); `false` means the user said no and
   * skipped the kids + weekends screens; `true` means the user opted
   * into the kids flow (regardless of whether any kid was added).
   */
  hasKids: boolean | null;
  createdAt: Date;
};

export type Kid = {
  /** Label the user gave — free-text, no real name required. */
  label: string;
  birthdate: Date;
};

export type NorthStar = {
  id: number;
  text: string;
  createdAt: Date;
  revisedAt: Date;
};

export type Waypoint = {
  id: number;
  northStarId: number;
  label: string;
  detail: string | null;
  sort: number;
  active: boolean;
  /**
   * When the user marked this waypoint as reached — null until they do.
   * Reachedness is a personal call on a life goal, not a step count,
   * per DESIGN §10.5. The Voyage screen enforces contiguity from start:
   * marking N reached also marks 1..N-1; un-marking N un-marks N+1..
   */
  reachedAt: Date | null;
};

export type Degree = {
  id: number;
  waypointId: number | null;
  action: string;
  source: 'manual' | 'ai';
  /** Calendar day the degree is assigned to, YYYY-MM-DD. */
  assignedDate: string;
  completedAt: Date | null;
};

export type LogEntry = {
  id: number;
  entry: string;
  degreeId: number | null;
  createdAt: Date;
};

export type ExportSnapshot = {
  schemaVersion: number;
  exportedAt: string;
  profile: Profile | null;
  northStars: NorthStar[];
  waypoints: Waypoint[];
  degrees: Degree[];
  logEntries: LogEntry[];
};
