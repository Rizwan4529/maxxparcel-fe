import { create } from "zustand"

type GuidePlayerState = {
  /** The list of guides is open */
  listOpen: boolean
  /** The guide being shown, and its step */
  guideId: string | null
  step: number
  /** Goes up with every start, so the same guide can begin again */
  run: number
  /** Each step is read aloud too */
  aloud: boolean
  openList: () => void
  closeList: () => void
  start: (guideId: string, aloud?: boolean) => void
  goTo: (step: number) => void
  setAloud: (aloud: boolean) => void
  stop: () => void
}

/** Which "Show me how" guide is playing. Not saved: a reload simply ends it. */
export const useGuidePlayer = create<GuidePlayerState>()((set) => ({
  listOpen: false,
  guideId: null,
  step: 0,
  run: 0,
  aloud: false,
  openList: () => set({ listOpen: true }),
  closeList: () => set({ listOpen: false }),
  start: (guideId, aloud = false) => set((s) => ({ guideId, step: 0, run: s.run + 1, aloud, listOpen: false })),
  goTo: (step) => set({ step }),
  setAloud: (aloud) => set({ aloud }),
  stop: () => set({ guideId: null, step: 0, aloud: false }),
}))
