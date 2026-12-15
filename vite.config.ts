import path from 'node:path'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { seoFiles } from './vite-seo.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  // Public address of the storefront and the API the sitemap is built from
  const siteUrl = env.VITE_SITE_URL || 'https://maxxparcel.com'
  const apiUrl = env.VITE_API_URL || 'http://localhost:8000/api'

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      seoFiles({ siteUrl, apiUrl }),
    ],
    build: {
      rolldownOptions: {
        output: {
          // Split big, rarely-changing libraries into their own cacheable chunks
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 30 },
              { name: "motion", test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
              { name: "ui", test: /node_modules[\\/](radix-ui|@radix-ui|sonner|embla-carousel[^\\/]*|lucide-react|cn|class-variance-authority|zustand)[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})
