import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => {
  const base = command === 'build' ? '/dm-tools/' : '/';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        manifest: {
          id: base,
          start_url: base,
          scope: base,
          lang: 'cs',
          name: 'DM Tools — D&D Session Assistant',
          short_name: 'DM Tools',
          description: 'Offline-first nástroj pro přípravu a vedení D&D 5e sezení.',
          theme_color: '#1c1917',
          background_color: '#faf7f2',
          display: 'standalone',
          orientation: 'any',
          categories: ['games', 'utilities', 'productivity'],
          icons: [
            {
              src: 'icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        },
      }),
    ],
  };
});
