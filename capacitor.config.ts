import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'se.vibogruppen.viktio',
  appName: 'Viktio',
  webDir: 'dist',
  android: {
    // Required by @capacitor-community/background-geolocation so GPS keeps
    // reporting while the app is in the background for more than five minutes.
    useLegacyBridge: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      backgroundColor: '#193d34',
    },
  },
};

export default config;
