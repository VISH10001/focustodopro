import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const versionName=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version;
const buildId=randomUUID();
const releaseMetadata={versionName,buildId};
const releasePlugin={name:'focus-release-metadata',apply:'build',generateBundle(){
  this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify(releaseMetadata)});
}};


export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), releasePlugin],
  define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId), 'import.meta.env.VITE_APP_VERSION': JSON.stringify(versionName) },
  base: mode === 'electron' ? './' : '/',
  build: {
    outDir: mode === 'electron' ? 'dist-electron' : 'dist',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-runtime', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'cloud-client', test: /[\\/]node_modules[\\/]@supabase[\\/]/, priority: 20 },
            { name: 'icons', test: /[\\/]node_modules[\\/]lucide-react[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
}));
