import { useEffect } from "react"
import { create } from "zustand"

type PageSpeech = {
  /** What's on the open page right now, said after the page's description */
  facts: string[]
  /** What to do next on this page; null = look at the whole store */
  next: string[] | null
}

export const usePageSpeechStore = create<PageSpeech>()(() => ({ facts: [], next: null }))

/** A page tells the Listen button what it shows. */
export function usePageSpeech(facts: string[], next: string[] | null = null) {
  const key = JSON.stringify({ facts, next })
  useEffect(() => {
    usePageSpeechStore.setState(JSON.parse(key) as PageSpeech)
    return () => usePageSpeechStore.setState({ facts: [], next: null })
  }, [key])
}
