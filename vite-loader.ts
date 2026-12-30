import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

const file = (name: string) => path.resolve(import.meta.dirname, 'src/components/brand', name)

/**
 * Puts the Maxxparcel loader (src/components/brand/parcel-loader.css and .html) into index.html in place of
 * <!-- parcel-loader-css --> and <!-- parcel-loader -->, so it shows before the app's JavaScript arrives.
 * The app draws the same files later (ParcelLoader), so there is only one loader to change.
 */
export function bootLoader(): Plugin {
  return {
    name: 'maxxparcel-boot-loader',
    configureServer(server) {
      server.watcher.add([file('parcel-loader.css'), file('parcel-loader.html')])
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html
          .replace('<!-- parcel-loader-css -->', () => `<style>\n${readFileSync(file('parcel-loader.css'), 'utf8')}</style>`)
          .replace('<!-- parcel-loader -->', () => readFileSync(file('parcel-loader.html'), 'utf8')),
    },
  }
}
