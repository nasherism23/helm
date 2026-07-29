import { File, Paths } from 'expo-file-system';

/**
 * Tiny key-value preference store — one JSON file at
 * `Paths.document/prefs.json`. Kept out of the SQLite schema because
 * it isn't domain data: no migrations, no repos, no shape versioning.
 * Only for lightweight device-local UI preferences (e.g., the SAF
 * directory URI the user granted for save-to-device exports).
 *
 * To add a field: extend `Prefs`, then use `readPrefs` / `writePrefs`.
 * A malformed file reads as an empty object rather than throwing, so
 * a corrupt prefs.json never blocks the settings screen.
 */

export type Prefs = {
  /** SAF `content://` directory URI granted for save-to-device on Android. */
  saveDirectoryUri?: string;
};

const PREFS_FILE = 'prefs.json';

const prefsFile = (): File => new File(Paths.document, PREFS_FILE);

export function readPrefs(): Prefs {
  const file = prefsFile();
  if (!file.exists) return {};
  try {
    const parsed: unknown = JSON.parse(file.textSync());
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as Prefs;
  } catch {
    return {};
  }
}

export function writePrefs(patch: Partial<Prefs>): void {
  const merged: Prefs = { ...readPrefs(), ...patch };
  const file = prefsFile();
  file.create({ overwrite: true });
  file.write(JSON.stringify(merged));
}

export function clearPref<K extends keyof Prefs>(key: K): void {
  const merged: Prefs = { ...readPrefs() };
  delete merged[key];
  const file = prefsFile();
  file.create({ overwrite: true });
  file.write(JSON.stringify(merged));
}
