import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { bootLoader } from './vite-loader.ts'
import { seoFiles } from './vite-seo.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  // Public address of the storefront and the API the sitemap is built from
  const siteUrl = env.VITE_SITE_URL || 'https://maxxparcel.com'
  const apiUrl = env.VITE_API_URL || 'http://localhost:8000/api'
  // Release stamped into every error report: VITE_APP_VERSION, or "<package version>+<git commit>"
  const release = env.VITE_APP_VERSION || (() => {
    const version = JSON.parse(readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')).version
    try {
      return `${version}+${execSync('git rev-parse --short HEAD', { cwd: import.meta.dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()}`
    } catch {
      return version
    }
  })()

  return {
    define: {
      __APP_RELEASE__: JSON.stringify(release),
    },
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      bootLoader(),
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
