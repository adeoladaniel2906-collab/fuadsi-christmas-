import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'edu.fuadsi.winter',
  appName: 'FUADSI Winter',
  webDir: 'dist',
  server: {
    url: 'https://fuadsi-winter-2tpoa1.v2.appdeploy.ai/',
    cleartext: false,
    androidScheme: 'https'
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert']
    }
  }
};

export default config;
