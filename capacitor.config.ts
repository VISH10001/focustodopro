import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.focustodopro.app',
  appName: 'Focus Pro Personal Edition',
  webDir: 'dist',
  plugins: { SystemBars: { insetsHandling: 'disable', style: 'DARK' } }
};

export default config;
