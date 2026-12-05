import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.koroboro.boutiki',
  appName: 'Koroboro Boutiki',
  webDir: 'dist',
  // Hors ligne d'abord : l'app doit rester utilisable sans réseau.
  server: {
    androidScheme: 'https',
  },
  android: {
    // Icône adaptative : premier plan sur fond vert profond #14532D.
    // Le logo définitif remplacera le pictogramme provisoire (voir DECISIONS.md D10).
    backgroundColor: '#14532d',
  },
  ios: {
    backgroundColor: '#14532d',
    contentInset: 'always',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#14532d',
      showSpinner: false,
    },
  },
};

export default config;
