import { useEffect, useRef } from 'react'
import { mountSoloBgg } from './vendor/geebkit/client'

const HUB = location.hostname.endsWith('geeb.us') ? 'https://games.geeb.us' : ''

/** "Log to BGG" for a finished solo game: appears only for a signed-in player, once the hub has the result. */
export function SoloBgg({ game, id, objectId, summary }: { game: string; id: string; objectId: number; summary: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => { if (ref.current && id) void mountSoloBgg(ref.current, { hub: HUB, game, id, objectId, summary }) }, [id])
  return <span ref={ref} className="inline-block" />
}
