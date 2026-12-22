import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

const cesium = 'node_modules/cesium/Build/Cesium'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: ['Workers', 'ThirdParty', 'Assets', 'Widgets'].map((dir) => ({
        src: `${cesium}/${dir}`,
        dest: 'cesium',
        rename: { stripBase: cesium.split('/').length },
      })),
    }),
  ],
  define: { CESIUM_BASE_URL: JSON.stringify('/cesium/') },
  // satellite.js includes an unused threaded build whose worker has a top-level await.
  worker: { format: 'es' },
  server: {
    watch: { usePolling: process.env.DOCKER_DEV === '1' },
    // The scheduled job's latest snapshot, on the path where a deployment will put a copy.
    // `vite preview` uses it too.
    proxy: {
      '/data/orbits': {
        target: 'https://raw.githubusercontent.com',
        changeOrigin: true,
        rewrite: (path) => path.replace('/data/', '/DanielCizmar/atlas/data/'),
      },
    },
  },
})
