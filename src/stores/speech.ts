import { create } from "zustand"

/**
 * Reads text aloud with the voice built into the phone or computer (Web Speech API: free, no account, nothing is
 * sent anywhere by us). Pausing remembers the sentence and starts it again, because Android can't really pause.
 */

export const SPEEDS = [
  { rate: 0.75, label: "Slow" },
  { rate: 0.95, label: "Normal" },
  { rate: 1.2, label: "Fast" },
] as const

const RATE_KEY = "maxxparcel-admin-speech-rate"
const DEFAULT_RATE = 0.95

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window

type SpeechState = {
  /** What is being read, so its button can show it */
  id: string | null
  sentences: string[]
  index: number
  status: "idle" | "playing" | "paused"
  rate: number
  /** The device has no voice, or refused to speak */
  failed: boolean
  play: (id: string, sentences: string[]) => void
  pause: () => void
  resume: () => void
  stop: () => void
  setRate: (rate: number) => void
}

const savedRate = () => {
  const rate = Number(localStorage.getItem(RATE_KEY))
  return SPEEDS.some((s) => s.rate === rate) ? rate : DEFAULT_RATE
}

/** An English voice on the device itself, American first; otherwise the browser's choice */
function pickVoice() {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("en"))
  const score = (v: SpeechSynthesisVoice) => (/us$/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0) + (v.default ? 1 : 0)
  return voices.sort((a, b) => score(b) - score(a))[0]
}

/** Every start gets a number; events of an older one are ignored (cancel() still fires them) */
let turn = 0

export const useSpeech = create<SpeechState>()((set, get) => {
  const say = (index: number) => {
    const mine = ++turn
    const { sentences, rate } = get()
    window.speechSynthesis.cancel()
    if (index >= sentences.length) {
      set({ id: null, sentences: [], index: 0, status: "idle" })
      return
    }
    set({ index, status: "playing", failed: false })
    const u = new SpeechSynthesisUtterance(sentences[index])
    const voice = pickVoice()
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? "en-US"
    u.rate = rate
    u.onend = () => mine === turn && say(index + 1)
    u.onerror = (e) => {
      if (mine !== turn || e.error === "canceled" || e.error === "interrupted") return
      set({ id: null, sentences: [], index: 0, status: "idle", failed: true })
    }
    window.speechSynthesis.speak(u)
  }
  const halt = () => {
    turn++
    if (canSpeak()) window.speechSynthesis.cancel()
  }
  return {
    id: null,
    sentences: [],
    index: 0,
    status: "idle",
    rate: savedRate(),
    failed: false,
    play: (id, sentences) => {
      if (!canSpeak()) return set({ failed: true })
      set({ id, sentences })
      say(0)
    },
    pause: () => {
      halt()
      set({ status: "paused" })
    },
    resume: () => say(get().index),
    stop: () => {
      halt()
      set({ id: null, sentences: [], index: 0, status: "idle" })
    },
    setRate: (rate) => {
      localStorage.setItem(RATE_KEY, String(rate))
      set({ rate })
      // Hear the difference at once
      if (get().status === "playing") say(get().index)
    },
  }
})
