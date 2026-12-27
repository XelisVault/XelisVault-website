import type { Pool } from '@/lib/mixer/backup'

export interface GiveawayChallenge {
  quest?: import('@/lib/mixer/season').Quest
  id: string
  day: number
  /** ISO date string, e.g. '2026-12-28' */
  date: string
  title: string
  /** PrivacyMixer pool index: 0 = 1 XEL, 1 = 10 XEL, 2 = 100 XEL, 3 = 1,000 XEL */
  pool: Pool
  category: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  prompt: string
  /** Optional formatting clue shown under the prompt (e.g. 'lowercase, no spaces') */
  passwordFormat?: string
  /** Optional collapsible hint revealed on click */
  hint?: string
  /** Optional external clue link (Discord, X, docs, explorer, etc.) */
  clueUrl?: string
  clueLabel?: string
  /**
   * Public PrivacyMixer V6.2.1 spent nullifier key (`ki:<64-hex>`) or raw
   * 32-byte key image hex (`<64-hex>`). Safe to publish: lets anyone verify
   * on-chain spent status without exposing the secret scalar or deposit link.
   */
  spentKey?: string
  /** Optional URL to download the encrypted .xv62 note file (e.g. '/giveaways/day-01.xv62') */
  noteUrl?: string
  /** Optional inline Base64-encoded encrypted .xv62 file */
  noteBase64?: string
  noteFilename: string
  status?: 'live' | 'upcoming'
}

/**
 * Daily 1 XEL PrivacyMixer V6.2.1 Giveaway Schedule.
 *
 * Add each daily challenge entry to MIXER_GIVEAWAYS below with its public
 * nullifier (`spentKey`) and either `noteUrl` or `noteBase64`.
 *
 * Example live entry:
 * {
 *   id: 'day-001',
 *   day: 1,
 *   date: '2026-12-28',
 *   title: 'The First Ring',
 *   pool: 0,
 *   category: 'Cryptography',
 *   difficulty: 'Easy',
 *   prompt: 'Solve today’s XELIS riddle to unlock the 1 XEL .xv62 note.',
 *   passwordFormat: 'Lowercase, hyphen-separated words',
 *   hint: 'Check PrivacyMixer V6.2.1 release notes.',
 *   spentKey: 'ki:<64-hex-blake3-hash-of-key-image>',
 *   noteBase64: '<base64-encoded-encrypted-xv62-bytes>',
 *   noteFilename: 'xelisvault-giveaway-day-01.xv62',
 *   status: 'live',
 * }
 */
export const MIXER_GIVEAWAYS: readonly GiveawayChallenge[] = [
  {
    id: 'day-001',
    day: 1,
    date: '2026-12-27',
    title: 'The BlockDAG Sprint',
    pool: 0,
    category: 'Speed challenge',
    difficulty: 'Easy',
    prompt:
      'Find the Day 1 password on @xelisvault on X. Enter it here, choose your XELIS address and withdraw. The first successful withdrawal wins. Unlocking the note does not reserve it.',
    passwordFormat: 'Copy the full password exactly, including capitals and hyphens.',
    clueUrl: 'https://x.com/xelisvault',
    clueLabel: 'Find the password on X',
    spentKey: 'ki:50eb99e9f868a34bf7005f84ffacd824c2f23b04a1caf071aae72ff3d2d87911',
    noteUrl: '/giveaways/xelisvault-giveaway-day-01.xv62',
    noteFilename: 'xelisvault-giveaway-day-01.xv62',
    status: 'live',
  },
]
