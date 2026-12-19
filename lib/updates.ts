import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Checks are rate limited by Expo, so a resumed app checks again only after this gap. */
const MIN_CHECK_GAP_MS = 15 * 60 * 1000;

/** Restarts into the downloaded update, behind the same pale blue screen and mascot as the splash. */
async function applyUpdate() {
  try {
    await Updates.reloadAsync({
      reloadScreenOptions: {
        backgroundColor: '#EEF7FF',
        image: require('../assets/mascot-parrot.webp'),
        imageResizeMode: 'contain',
        fade: true,
      },
    });
  } catch {
    // The update stays downloaded and is used on the next launch anyway.
  }
}

/** Downloads a newer update (or a rollback) if the server has one. True when one is ready to apply. */
async function downloadIfAvailable(): Promise<boolean> {
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable && !check.isRollBackToEmbedded) return false;
  const result = await Updates.fetchUpdateAsync();
  return result.isNew || result.isRollBackToEmbedded;
}

/**
 * Over-the-air updates (EAS Update). On launch and when the app returns from the background, it
 * looks for a new update and downloads it quietly. A downloaded update is applied without
 * interrupting the child: right away while the splash is still showing, otherwise the next time the
 * app comes back to the foreground (or on the next launch).
 */
export function useOtaUpdates(splashVisible: boolean) {
  const splashRef = useRef(splashVisible);
  splashRef.current = splashVisible;

  useEffect(() => {
    // Not available in development, Expo Go or builds without an update URL.
    if (__DEV__ || !Updates.isEnabled) return;

    let pending = false;
    let checking = false;
    let lastCheck = 0;

    const check = async () => {
      if (checking || pending) return;
      checking = true;
      lastCheck = Date.now();
      try {
        pending = await downloadIfAvailable();
        if (pending && splashRef.current) await applyUpdate();
      } catch {
        // Offline or server busy: try again later, the app keeps working on the current version.
      } finally {
        checking = false;
      }
    };

    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (pending) void applyUpdate();
      else if (Date.now() - lastCheck >= MIN_CHECK_GAP_MS) void check();
    });
    return () => sub.remove();
  }, []);
}
