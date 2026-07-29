import { EncodingType, StorageAccessFramework } from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { clearPref, readPrefs, writePrefs } from './prefs';

/**
 * Save a file directly into a user-chosen folder on Android via the
 * Storage Access Framework.
 *
 * The first save prompts the user for a folder (Downloads, Documents,
 * wherever they want Helm exports to live). The granted directory URI
 * is persisted so subsequent saves land in the same place without
 * re-prompting. If the persisted URI has been revoked (app data
 * cleared, folder deleted, etc.), we drop it and let the caller
 * re-prompt on the next tap by returning the error.
 *
 * iOS has no equivalent silent-save API — SAF is Android-only.
 * Callers should branch on `Platform.OS` and fall back to the share
 * sheet (`expo-sharing`) on iOS.
 */

export type SaveResult = { kind: 'saved'; fileUri: string } | { kind: 'canceled' };

export type SaveInput = {
  filename: string;
  mimeType: string;
  /** File contents, base64-encoded. */
  base64: string;
};

export async function saveToDeviceAndroid(input: SaveInput): Promise<SaveResult> {
  if (Platform.OS !== 'android') {
    // A caller reached us on the wrong platform; surface as an error
    // so the bug is visible in QA rather than silently no-op.
    throw new Error('saveToDeviceAndroid called on non-Android platform');
  }

  const persisted = readPrefs().saveDirectoryUri;
  let dirUri = persisted;

  if (!dirUri) {
    const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) return { kind: 'canceled' };
    dirUri = permissions.directoryUri;
    writePrefs({ saveDirectoryUri: dirUri });
  }

  try {
    const fileUri = await StorageAccessFramework.createFileAsync(
      dirUri,
      input.filename,
      input.mimeType,
    );
    await StorageAccessFramework.writeAsStringAsync(fileUri, input.base64, {
      encoding: EncodingType.Base64,
    });
    return { kind: 'saved', fileUri };
  } catch (e) {
    // The persisted URI is probably stale (user cleared the target
    // folder or revoked the permission). Forget it so the next tap
    // re-prompts, then bubble the error up so the caller can either
    // surface it or trigger a re-prompt directly.
    if (persisted) clearPref('saveDirectoryUri');
    throw e;
  }
}

/**
 * Base64-encode a UTF-8 string. Used for saving the JSON backup via
 * SAF's Base64 write path so the exact byte pipeline matches the PDF
 * export — same encoding contract, no platform-specific behavior.
 */
export function utf8ToBase64(input: string): string {
  if (typeof globalThis.btoa === 'function') {
    // Modern React Native ships btoa; encode via UTF-8 bytes so
    // characters outside Latin-1 (curly quotes, accents) round-trip.
    const bytes = new TextEncoder().encode(input);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]!);
    }
    return globalThis.btoa(binary);
  }
  // Node/jest fallback for tests.
  return Buffer.from(input, 'utf8').toString('base64');
}
