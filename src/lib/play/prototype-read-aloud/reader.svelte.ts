/**
 * PROTOTYPE (issue 426, throwaway): a stub Read aloud engine on the browser's speechSynthesis.
 * One Narration plays at a time on this device; pressing another cancels the one playing.
 * "Generating" fakes the wait on the Host's game server with a delay scaled to the text.
 */

export type Phase = 'idle' | 'generating' | 'playing' | 'stopped'

export const reader = $state({
  id: null as string | null,
  phase: 'idle' as Phase,
  text: '',
  voice: null as string | null,
  recap: false,
  /** Character index reached in `text`. */
  at: 0
})

let token = 0

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** The narrator gets the first English voice; each NPC a stable other voice and pitch. */
function pickVoice(npc: string | null) {
  const all = speechSynthesis.getVoices()
  const en = all.filter((v) => v.lang.startsWith('en'))
  const pool = en.length ? en : all
  if (!npc || pool.length === 0) return { voice: pool[0], pitch: 1 }
  const h = hash(npc)
  const others = pool.length > 1 ? pool.slice(1) : pool
  return { voice: others[h % others.length], pitch: 0.8 + ((h >> 4) % 5) * 0.1 }
}

export function play(
  entry: { id: string; text: string; voice: string | null; recap?: boolean },
  from = 0
) {
  const t = ++token
  speechSynthesis.cancel()
  Object.assign(reader, {
    id: entry.id,
    phase: 'generating',
    text: entry.text,
    voice: entry.voice,
    recap: !!entry.recap,
    at: from
  })
  const wait = Math.min(2500, 600 + entry.text.length * 4)
  setTimeout(() => {
    if (t !== token) return
    const u = new SpeechSynthesisUtterance(entry.text.slice(from))
    const { voice, pitch } = pickVoice(entry.voice)
    if (voice) u.voice = voice
    u.pitch = pitch
    u.onboundary = (e) => {
      if (t === token) reader.at = from + e.charIndex
    }
    u.onend = () => {
      if (t !== token) return
      Object.assign(reader, { id: null, phase: 'idle', at: 0 })
    }
    speechSynthesis.speak(u)
    reader.phase = 'playing'
  }, wait)
}

/** Stop the one playing; the entry and position are kept so a variant can offer Resume. */
export function stop() {
  ++token
  speechSynthesis.cancel()
  if (reader.id) reader.phase = 'stopped'
}

export function clear() {
  ++token
  speechSynthesis.cancel()
  Object.assign(reader, { id: null, phase: 'idle', at: 0 })
}

/** This entry's phase: every other entry reads as idle. */
export const phaseOf = (id: string): Phase => (reader.id === id ? reader.phase : 'idle')
