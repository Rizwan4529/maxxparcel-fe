/** "<version>+<git commit>" (or VITE_APP_VERSION), set by vite.config.ts at build time */
declare const __APP_RELEASE__: string

interface Window {
  /** Picks what "Add to Home Screen" installs for this path: the admin or the shop (index.html) */
  setHomeScreenApp: (path: string) => void
}
