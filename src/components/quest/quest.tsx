'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'

// Lazy-load the Quest overlay so zero Quest UI code ships on initial page load
const QuestOverlay = dynamic(
  () => import('./quest-overlay').then((m) => m.QuestOverlay),
  { ssr: false },
)

export function Quest() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#quest') {
        setOpen(true)
      }
    }
    checkHash()
    window.addEventListener('hashchange', checkHash)
    return () => window.removeEventListener('hashchange', checkHash)
  }, [])

  const handleClose = () => {
    setOpen(false)
    if (window.location.hash === '#quest') {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }

  useEffect(() => {
    ;(window as unknown as { __openQuest?: () => void }).__openQuest = () => setOpen(true)
    return () => {
      delete (window as unknown as { __openQuest?: () => void }).__openQuest
    }
  }, [])

  if (!open) return null
  return <QuestOverlay open={open} onClose={handleClose} />
}
