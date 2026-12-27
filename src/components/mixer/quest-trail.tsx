'use client'
import { useEffect, useState } from 'react'

export function QuestTrail({ path }: { path: string }) {
  const [clues, setClues] = useState<{ day: number; text: string }[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/mixer/quests?trail=' + path, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error()
        setClues((await r.json()).clues)
      })
      .catch(() => {
        if (!controller.signal.aborted && location.hash === '#quest-trail') setFailed(true)
      })
    return () => controller.abort()
  }, [path])
  useEffect(() => {
    if (location.hash === '#quest-trail') document.getElementById('quest-trail')?.scrollIntoView()
  }, [clues, failed])
  if (!failed && !clues.length) return null
  return (
    <aside id="quest-trail" className="mx-auto max-w-3xl space-y-4 px-6 py-16">
      <a className="text-vault underline" href="/mixer/giveaway">
        Daily Giveaway
      </a>
      {failed && <p>Clue unavailable. Refresh to retry.</p>}
      {clues.map((c) => (
        <p
          key={c.day}
          className="whitespace-pre-line break-words rounded-xl border border-border p-5 font-mono"
        >
          Day {c.day} · {c.text}
        </p>
      ))}
    </aside>
  )
}
