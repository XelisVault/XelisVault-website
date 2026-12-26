'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
  AlertTriangle,
  Radio,
} from 'lucide-react'
import { useLaunchWallet, initLaunchWalletSync } from '@/lib/launch/wallet'
import { ConnectModal } from '@/components/launch/app-shell'
import { useToast } from '@/hooks/use-toast'
import {
  DENOMS,
  MIN_RING_SIZE,
  MIXER_V6_BYTECODE_SHA256,
  MIXER_V6_CONTRACT,
  MIXER_V6_VERSION,
  RING_SIZE_OPTIONS,
  STALE_POOL_ESCAPE_TOPOS,
  explorerAddressUrl,
  explorerContractUrl,
  explorerTxUrl,
  formatDurationTopos,
  formatXel,
  gasForRing,
  minRelayerFeeForRing,
} from '@/lib/mixer/protocol'
import {
  type MixerNoteV6,
  type MixerKeypair,
  createNoteV6,
  decodeNoteInput,
  encodeNoteToken,
  isValidXelisAddress,
  selectDecoys,
  signRing,
  verifyRing,
} from '@/lib/mixer/crypto'
import {
  type MixerStats,
  type PoolNote,
  checkKeyImageSpent,
  fetchMixerStats,
  fetchPoolNotes,
} from '@/lib/mixer/reader'
import {
  type RelayerHealth,
  type RelayPayload,
  depositMixerTx,
  fetchRelayerHealth,
  releaseMixerTx,
  submitViaRelayer,
} from '@/lib/mixer/tx'
import { RingVisualizer } from './ring-visualizer'

type TabId = 'deposit' | 'withdraw' | 'verify' | 'specs'
type WithdrawMethod = 'self' | 'relayer'

interface InspectedNote {
  note: MixerNoteV6
  kp: MixerKeypair
  poolNotes: PoolNote[]
  matched: PoolNote | null
  spent: boolean
  unlockedCount: number
  isStaleEscape: boolean
  isCooldownDone: boolean
  remainingTopos: number
}

interface BuiltProof {
  payload: RelayPayload
  verifiedLocal: boolean
  elapsedMs: number
  ringSize: number
}

function shortHash(h: string | null | undefined, n = 8): string {
  if (!h) return '—'
  return `${h.slice(0, n)}…${h.slice(-n)}`
}

export function MixerApp() {
  const wallet = useLaunchWallet()
  const { toast } = useToast()

  const [connectOpen, setConnectOpen] = useState(false)
  const [tab, setTab] = useState<TabId>('deposit')
  const [stats, setStats] = useState<MixerStats | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [relayer, setRelayer] = useState<RelayerHealth>({ configured: false, online: false })
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Deposit state
  const [denomIdx, setDenomIdx] = useState<0 | 1 | 2 | 3>(0)
  const [draftNote, setDraftNote] = useState<{ note: MixerNoteV6; kp: MixerKeypair } | null>(null)
  const [depositBusy, setDepositBusy] = useState(false)
  const [depositTx, setDepositTx] = useState<{ ok: boolean; message: string; hash: string | null } | null>(null)
  const [savedConfirmed, setSavedConfirmed] = useState(false)

  // Withdraw state
  const [noteInput, setNoteInput] = useState('')
  const [fallbackDenom, setFallbackDenom] = useState<0 | 1 | 2 | 3>(0)
  const [inspecting, setInspecting] = useState(false)
  const [inspectError, setInspectError] = useState<string | null>(null)
  const [inspected, setInspected] = useState<InspectedNote | null>(null)
  const [recipient, setRecipient] = useState('')
  const [ringSize, setRingSize] = useState<number>(4)
  const [race, setRace] = useState(false)
  const [method, setMethod] = useState<WithdrawMethod>('self')
  const [builtProof, setBuiltProof] = useState<BuiltProof | null>(null)
  const [withdrawBusy, setWithdrawBusy] = useState(false)
  const [withdrawTx, setWithdrawTx] = useState<{ ok: boolean; message: string; hash: string | null } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Verify tab state
  const [verifyInput, setVerifyInput] = useState('')
  const [verifyDenom, setVerifyDenom] = useState<0 | 1 | 2 | 3>(0)
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyErr, setVerifyErr] = useState<string | null>(null)
  const [verifiedNote, setVerifiedNote] = useState<InspectedNote | null>(null)

  const copy = useCallback(async (text: string, key: string, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      toast({ title: label, description: text.length > 48 ? `${text.slice(0, 32)}…` : text })
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
    } catch {
      toast({ title: 'Copy failed', description: 'Please copy manually.' })
    }
  }, [toast])

  const downloadNoteJson = useCallback((note: MixerNoteV6, filename?: string) => {
    const blob = new Blob([JSON.stringify(note, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename ?? `xvmix6-${DENOMS[note.denom_idx].xel}xel-${note.pk_hex.slice(0, 8)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [])

  const refreshStats = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([fetchMixerStats(), fetchRelayerHealth()])
      setStats(s)
      setRelayer(r)
      if (r.online) {
        setMethod((prev) => prev)
      }
    } catch {
      // keep previous snapshot
    } finally {
      setStatsLoading(false)
    }
  }, [])

  useEffect(() => {
    initLaunchWalletSync()
    void refreshStats()
    const id = setInterval(() => void refreshStats(), 15_000)
    return () => clearInterval(id)
  }, [refreshStats])

  // Generate fresh draft note when changing denomination
  useEffect(() => {
    setDraftNote(createNoteV6(denomIdx))
    setSavedConfirmed(false)
    setDepositTx(null)
  }, [denomIdx])

  const regenerateDraft = () => {
    setDraftNote(createNoteV6(denomIdx))
    setSavedConfirmed(false)
    setDepositTx(null)
  }

  const handleDeposit = async () => {
    if (!draftNote) return
    if (wallet.state !== 'connected') {
      setConnectOpen(true)
      return
    }
    if (wallet.isMainnet === false) {
      toast({
        title: 'Switch wallet to mainnet',
        description: 'PrivacyMixer V6.1 is deployed on the official XELIS mainnet.',
      })
      return
    }
    setDepositBusy(true)
    setDepositTx(null)
    try {
      const res = await depositMixerTx(denomIdx, draftNote.kp.pkHex)
      setDepositTx({ ok: res.ok, message: res.message, hash: res.hash })
      if (res.ok && res.hash) {
        const updated: MixerNoteV6 = { ...draftNote.note, deposit_tx: res.hash }
        setDraftNote({ note: updated, kp: draftNote.kp })
        toast({ title: 'Deposit submitted', description: `Save your private note backup now (${DENOMS[denomIdx].label}).` })
        setTimeout(() => void refreshStats(), 2500)
      } else {
        toast({ title: 'Deposit failed', description: res.message })
      }
    } finally {
      setDepositBusy(false)
    }
  }

  const runInspect = useCallback(
    async (raw: string, fbDenom: 0 | 1 | 2 | 3): Promise<InspectedNote> => {
      const { note, kp } = decodeNoteInput(raw, fbDenom)
      const currentStats = stats ?? (await fetchMixerStats())
      const count = currentStats.poolCounts[note.denom_idx] ?? 0
      const [poolNotes, spent] = await Promise.all([
        fetchPoolNotes(note.denom_idx, count),
        checkKeyImageSpent(kp.kiHex),
      ])
      const matched = poolNotes.find((n) => n.pkHex === kp.pkHex) ?? null
      const topo = currentStats.topoheight
      const unlockedCount = poolNotes.filter((n) => topo >= n.unlockTopo).length
      const remainingTopos = matched ? Math.max(0, matched.unlockTopo - topo) : 0
      const isCooldownDone = Boolean(matched && (currentStats.emode || topo >= matched.unlockTopo))
      const isStaleEscape = Boolean(
        matched &&
          count < MIN_RING_SIZE &&
          topo >= matched.unlockTopo + STALE_POOL_ESCAPE_TOPOS,
      )
      return {
        note: matched
          ? { ...note, note_index: matched.index, unlock_topo: matched.unlockTopo }
          : note,
        kp,
        poolNotes,
        matched,
        spent,
        unlockedCount,
        isStaleEscape,
        isCooldownDone,
        remainingTopos,
      }
    },
    [stats],
  )

  const handleInspectWithdraw = async () => {
    setInspecting(true)
    setInspectError(null)
    setInspected(null)
    setBuiltProof(null)
    setWithdrawTx(null)
    try {
      const result = await runInspect(noteInput, fallbackDenom)
      setInspected(result)
      const maxAllowed = Math.max(1, result.unlockedCount)
      const best = [...RING_SIZE_OPTIONS].reverse().find((k) => k <= maxAllowed) ?? 4
      setRingSize(result.unlockedCount >= MIN_RING_SIZE ? best : 1)
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : 'Unable to parse note')
    } finally {
      setInspecting(false)
    }
  }

  const handleInspectVerify = async () => {
    setVerifyBusy(true)
    setVerifyErr(null)
    setVerifiedNote(null)
    try {
      const result = await runInspect(verifyInput, verifyDenom)
      setVerifiedNote(result)
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : 'Unable to inspect note')
    } finally {
      setVerifyBusy(false)
    }
  }

  const handleNoteFileUpload = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    setNoteInput(text.trim())
    setInspectError(null)
    setInspected(null)
    setBuiltProof(null)
  }

  const effectiveRingSize = useMemo(() => {
    if (!inspected) return ringSize
    if (stats?.emode || inspected.isStaleEscape) return Math.min(ringSize, Math.max(1, inspected.unlockedCount))
    return ringSize
  }, [inspected, ringSize, stats?.emode])

  const feeBreakdown = useMemo(() => {
    const denom = inspected ? DENOMS[inspected.note.denom_idx] : DENOMS[0]
    const feeBps = BigInt(stats?.feeBps ?? 30)
    const protocolFeeAtomic = (denom.atomic * feeBps) / 10_000n
    const relayerFeeAtomic = method === 'relayer' ? minRelayerFeeForRing(effectiveRingSize) : 0n
    const netAtomic = denom.atomic - protocolFeeAtomic - relayerFeeAtomic
    return { denom, protocolFeeAtomic, relayerFeeAtomic, netAtomic }
  }, [inspected, stats?.feeBps, method, effectiveRingSize])

  const recipientValid = isValidXelisAddress(recipient, 'xel')

  const canBuildProof = useMemo(() => {
    if (!inspected || !inspected.matched || inspected.spent) return false
    if (!inspected.isCooldownDone) return false
    if (!recipientValid) return false
    if (feeBreakdown.netAtomic <= 0n) return false
    if (stats?.emode || inspected.isStaleEscape) return inspected.unlockedCount >= 1
    return inspected.unlockedCount >= MIN_RING_SIZE && effectiveRingSize >= MIN_RING_SIZE && inspected.unlockedCount >= effectiveRingSize
  }, [inspected, recipientValid, feeBreakdown.netAtomic, stats?.emode, effectiveRingSize])

  const generateProof = async (): Promise<BuiltProof | null> => {
    if (!inspected || !inspected.matched) return null
    const started = performance.now()
    const currentTopo = stats?.topoheight ?? 0
    const unlockedMask = inspected.poolNotes.map((n) => currentTopo >= n.unlockTopo)
    const poolCount = inspected.poolNotes.length
    const ringIndices = selectDecoys(
      poolCount,
      inspected.matched.index,
      effectiveRingSize,
      unlockedMask,
    )
    const byIdx = new Map(inspected.poolNotes.map((n) => [n.index, n]))
    const ringPksHex = ringIndices.map((idx) => {
      const found = byIdx.get(idx)
      if (!found) throw new Error(`Missing pubkey for note #${idx}`)
      return found.pkHex
    })
    const signerPos = ringIndices.indexOf(inspected.matched.index)
    const notBeforeTopo = 0
    const sig = signRing({
      contractHashHex: MIXER_V6_CONTRACT,
      denomIdx: inspected.note.denom_idx,
      recipientAddress: recipient.trim(),
      ringIndices,
      ringPksHex,
      signerPos,
      sk: inspected.kp.sk,
      relayerFee: feeBreakdown.relayerFeeAtomic,
      notBeforeTopo,
    })
    const verifiedLocal = verifyRing({
      contractHashHex: MIXER_V6_CONTRACT,
      denomIdx: inspected.note.denom_idx,
      recipientAddress: recipient.trim(),
      ringIndices,
      ringPksHex,
      sig,
      relayerFee: feeBreakdown.relayerFeeAtomic,
      notBeforeTopo,
    })
    const payload: RelayPayload = {
      denom_idx: inspected.note.denom_idx,
      ring_indices: ringIndices,
      key_image: sig.keyImageHex,
      c0: sig.c0Hex,
      responses: sig.responsesHex,
      recipient: recipient.trim(),
      relayer_fee: Number(feeBreakdown.relayerFeeAtomic),
      not_before_topo: notBeforeTopo,
    }
    const built: BuiltProof = {
      payload,
      verifiedLocal,
      elapsedMs: Math.round(performance.now() - started),
      ringSize: ringIndices.length,
    }
    setBuiltProof(built)
    return built
  }

  const handleWithdraw = async () => {
    if (!canBuildProof || !inspected) return
    if (method === 'self' && wallet.state !== 'connected') {
      setConnectOpen(true)
      return
    }
    setWithdrawBusy(true)
    setWithdrawTx(null)
    try {
      const proof = await generateProof()
      if (!proof || !proof.verifiedLocal) {
        setWithdrawTx({ ok: false, hash: null, message: 'Local ring proof self-verification failed.' })
        return
      }
      if (method === 'relayer') {
        if (!relayer.online) {
          setWithdrawTx({
            ok: false,
            hash: null,
            message: 'HTTP relayer proxy is offline. Your signed proof is ready below — export it or switch to Self-Release (0 XEL fee).',
          })
          return
        }
        const res = await submitViaRelayer(proof.payload, race && (relayer.relayCount ?? 0) > 1)
        setWithdrawTx({ ok: res.ok, hash: res.hash, message: res.message })
        if (res.ok) setTimeout(() => void refreshStats(), 2500)
      } else {
        const res = await releaseMixerTx({
          denomIdx: inspected.note.denom_idx,
          ringIndices: proof.payload.ring_indices,
          keyImageHex: proof.payload.key_image,
          c0Hex: proof.payload.c0,
          responsesHex: proof.payload.responses,
          recipient: proof.payload.recipient,
          relayerFeeAtomic: BigInt(proof.payload.relayer_fee),
          notBeforeTopo: proof.payload.not_before_topo,
        })
        setWithdrawTx({ ok: res.ok, hash: res.hash, message: res.message })
        if (res.ok) setTimeout(() => void refreshStats(), 2500)
      }
    } catch (err) {
      setWithdrawTx({
        ok: false,
        hash: null,
        message: err instanceof Error ? err.message : 'Withdrawal failed',
      })
    } finally {
      setWithdrawBusy(false)
    }
  }

  const handleExportProofOnly = async () => {
    if (!canBuildProof) return
    try {
      const proof = await generateProof()
      if (!proof) return
      const blob = new Blob([JSON.stringify(proof.payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `xvmix6-proof-${proof.payload.key_image.slice(0, 8)}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast({ title: 'Signed proof exported', description: 'Zero-trust proof verified locally before export.' })
    } catch (err) {
      toast({ title: 'Proof failed', description: err instanceof Error ? err.message : 'Error' })
    }
  }

  const draftToken = useMemo(() => (draftNote ? encodeNoteToken(draftNote.note) : ''), [draftNote])
  const selectedDenom = DENOMS[denomIdx]
  const totalPoolNotes = stats ? stats.poolCounts.reduce((a, b) => a + b, 0) : 0

  return (
    <div className="app-dark min-h-screen bg-background text-foreground selection:bg-vault/30 selection:text-foreground">
      {/* Subtle institutional ambient lighting (zero GPU blur) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/2 h-[540px] w-[1040px] -translate-x-1/2 glow-dark-vault" />
        <div className="absolute bottom-0 right-0 h-[440px] w-[660px] glow-dark-xusd" />
      </div>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 md:px-8">
          <div className="flex items-center gap-4">
            <Link href="/" className="group inline-flex items-center gap-2.5">
              <div className="h-8 w-8 overflow-hidden rounded-[3px] ring-1 ring-border transition-colors group-hover:ring-vault/60">
                <img src="/images/xelisvault-logo.png" alt="XelisVault" className="h-full w-full object-cover" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-base font-semibold tracking-tight">
                  XELIS<span className="text-vault">Vault</span>
                </span>
                <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                  / PrivacyMixer {MIXER_V6_VERSION}
                </span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-border/60">
              <Link href="/" className="px-2.5 py-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1">
                <ArrowLeft className="w-3 h-3" /> Home
              </Link>
              <Link href="/launch" className="px-2.5 py-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors">
                Launchpad
              </Link>
              <Link href="/explorer" className="px-2.5 py-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors">
                Explorer
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Relayer status badge */}
            <div
              className={`hidden md:inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                relayer.online
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-border bg-card/70 text-muted-foreground'
              }`}
              title={relayer.online ? `${relayer.relayCount ?? 1} synchronized relay(s)` : 'HTTP relayer not configured — Self-Release via XSWD works with 0 XEL fee'}
            >
              <Radio className={`w-3 h-3 ${relayer.online ? 'text-emerald-400 animate-pulse' : 'text-muted-foreground/70'}`} />
              {relayer.online ? 'Relayer Live' : 'Self-Release Ready'}
            </div>

            {/* Live Mainnet topo pill */}
            <div className="hidden sm:inline-flex items-center gap-2 border border-border bg-card/70 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Mainnet {stats?.topoheight ? `#${stats.topoheight.toLocaleString('en-US')}` : '…'}
            </div>

            {/* Wallet Button */}
            <button
              type="button"
              onClick={() => setConnectOpen(true)}
              className="inline-flex h-9 items-center gap-2 border border-vault/60 bg-vault/10 px-3.5 font-mono text-[11px] font-semibold text-vault transition-all hover:bg-vault hover:text-primary-foreground"
            >
              <Wallet className="h-3.5 w-3.5" />
              {wallet.state === 'connected' ? (
                <span>
                  {wallet.xelBalance != null ? `${wallet.xelBalance.toFixed(2)} XEL` : shortHash(wallet.address, 5)}
                </span>
              ) : (
                <span>Connect Wallet</span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        {/* Hero Announcement Strip */}
        <section className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center pb-10 border-b border-border/70">
          <div>
            <div className="inline-flex flex-wrap items-center gap-2 border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              Live on XELIS Mainnet · {MIXER_V6_VERSION} Ring Dead-Drop
            </div>

            <h1 className="mt-5 font-display text-4xl font-medium tracking-[-0.02em] leading-[1.03] sm:text-5xl md:text-6xl">
              Private XEL transfers,
              <br />
              <span className="italic font-light text-vault">mathematically unlinkable.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm md:text-base leading-relaxed text-muted-foreground/85">
              Zero trusted setup. Zero sender link. Every deposit commits only a fresh Ristretto255 public key{' '}
              <code className="font-mono text-vault">P = x·G</code> into a shared pool. Withdrawals prove membership with a
              fixed-base DLEQ linkable ring signature verified natively on the XELIS BlockDAG VM.
            </p>

            {/* Contract verification ribbon */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void copy(MIXER_V6_CONTRACT, 'contract', 'Contract hash copied')}
                className="inline-flex items-center gap-2 border border-border bg-card/80 px-3 py-1.5 font-mono text-[11px] text-foreground/85 hover:border-vault/50 transition-colors"
              >
                <span className="text-muted-foreground/60 uppercase text-[9px] tracking-[0.16em]">Contract</span>
                <span>{shortHash(MIXER_V6_CONTRACT, 10)}</span>
                {copiedKey === 'contract' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
              </button>
              <a
                href={explorerContractUrl(MIXER_V6_CONTRACT)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 border border-border bg-card/80 px-3 py-1.5 font-mono text-[11px] text-muted-foreground hover:border-vault/50 hover:text-vault transition-colors"
              >
                Verify on Explorer <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => void refreshStats()}
                className="inline-flex items-center gap-1.5 border border-border bg-card/80 px-3 py-1.5 font-mono text-[11px] text-muted-foreground hover:border-vault/50 hover:text-foreground transition-colors"
              >
                <RefreshCw className={`h-3 w-3 ${statsLoading ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
          </div>

          {/* Live Ring Visualizer */}
          <div className="border border-border bg-card/60 p-4 backdrop-blur-sm">
            <RingVisualizer theme="dark" ringSize={Math.max(4, Math.min(12, totalPoolNotes || 4))} poolCount={4} />
          </div>
        </section>

        {/* Live Mainnet KPI Strip */}
        <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="border border-border bg-card/75 p-4">
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">Active Pool TVL</div>
            <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-vault">
              {stats ? `${formatXel(stats.pendingPoolAtomic, 2)} XEL` : '—'}
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-emerald-400">
              {stats ? (stats.solvencyOk ? 'Solvent · verified' : 'Check alarm') : 'Reading chain…'}
            </div>
          </div>

          <div className="border border-border bg-card/75 p-4">
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">Total Deposited</div>
            <div className="mt-2 font-display text-2xl font-semibold tabular-nums">
              {stats ? `${formatXel(stats.totalDepositedAtomic, 2)} XEL` : '—'}
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-muted-foreground/70">
              Released: {stats ? `${formatXel(stats.totalReleasedAtomic, 2)} XEL` : '—'}
            </div>
          </div>

          <div className="border border-border bg-card/75 p-4">
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">Anonymity Notes</div>
            <div className="mt-2 font-display text-2xl font-semibold tabular-nums">
              {stats ? stats.activeNotes : '—'}
              <span className="ml-1.5 text-sm font-mono font-normal text-muted-foreground/70">active</span>
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-muted-foreground/70">
              {stats ? `${stats.notesIssued} issued · ${stats.notesSpent} spent` : '—'}
            </div>
          </div>

          <div className="border border-border bg-card/75 p-4">
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">Protocol Fee</div>
            <div className="mt-2 font-display text-2xl font-semibold tabular-nums">
              {stats ? `${(stats.feeBps / 100).toFixed(2)}%` : '0.30%'}
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-muted-foreground/70">
              Withdraw only · 0% deposit
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 border border-border bg-card/75 p-4">
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">Uniform Cooldown</div>
            <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-xusd">
              {stats ? formatDurationTopos(stats.cooldownTopos) : '10m'}
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-muted-foreground/70">
              {stats ? `${stats.cooldownTopos} topos · no delay leak` : '120 topos'}
            </div>
          </div>
        </section>

        {/* Live 4-Pool Anonymity Depth Bar */}
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80">
              Live Anonymity Pools · Select Denomination
            </h2>
            <span className="font-mono text-[10px] text-muted-foreground/60">
              {stats?.paused ? '⚠ Protocol Paused' : stats?.emode ? '⚠ Emergency Mode' : 'Status: Active'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {DENOMS.map((d) => {
              const count = stats?.poolCounts[d.idx] ?? 0
              const ready = count >= MIN_RING_SIZE
              const selected = denomIdx === d.idx && tab === 'deposit'
              return (
                <button
                  key={d.idx}
                  type="button"
                  onClick={() => {
                    setDenomIdx(d.idx)
                    setTab('deposit')
                  }}
                  className={`group text-left border p-4 transition-all ${
                    selected
                      ? 'border-vault bg-vault/10 shadow-[0_0_0_1px_var(--vault)]'
                      : 'border-border bg-card/70 hover:border-vault/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xl font-semibold">{d.label}</span>
                    <span
                      className={`font-mono text-[9px] uppercase tracking-[0.16em] px-2 py-0.5 border ${
                        ready
                          ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-vault/40 bg-vault/10 text-vault'
                      }`}
                    >
                      {ready ? 'Ring Ready' : `Seeding ${count}/${MIN_RING_SIZE}`}
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between font-mono text-[11px] text-muted-foreground">
                    <span>{count} notes</span>
                    <span className="tabular-nums text-foreground/80">{(count * d.xel).toLocaleString('en-US')} XEL</span>
                  </div>
                  <div className="mt-2 h-1 w-full bg-background/80 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${ready ? 'bg-emerald-400' : 'bg-vault'}`}
                      style={{ width: `${Math.min(100, (count / MIN_RING_SIZE) * 100)}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Main 4-Tab Workspace */}
        <section className="mt-8 border border-border bg-card/85 backdrop-blur-sm">
          {/* Tab header */}
          <div className="flex flex-wrap border-b border-border bg-background/50">
            {(
              [
                { id: 'deposit', label: '01 · Deposit', icon: Lock },
                { id: 'withdraw', label: '02 · Withdraw', icon: KeyRound },
                { id: 'verify', label: '03 · Verify Note', icon: Eye },
                { id: 'specs', label: '04 · Specs & Security', icon: ShieldCheck },
              ] as const
            ).map((t) => {
              const Icon = t.icon
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 border-b-2 px-5 py-4 font-mono text-xs uppercase tracking-[0.14em] transition-colors ${
                    active
                      ? 'border-vault bg-vault/8 text-vault'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              )
            })}
          </div>

          <div className="p-5 md:p-8">
            {/* ── TAB 1: DEPOSIT ── */}
            {tab === 'deposit' && (
              <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
                <div className="space-y-6">
                  <div>
                    <h3 className="font-display text-2xl font-medium">Mint a private note</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Pick a fixed denomination pool. Your browser generates a fresh Ristretto255 keypair locally and
                      deposits only <code className="font-mono text-vault">P = x·G</code> on-chain. No recipient address is stored.
                    </p>
                  </div>

                  {/* Denomination buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {DENOMS.map((d) => (
                      <button
                        key={d.idx}
                        type="button"
                        onClick={() => setDenomIdx(d.idx)}
                        className={`border py-3 font-mono text-xs font-semibold transition-all ${
                          denomIdx === d.idx
                            ? 'border-vault bg-vault text-primary-foreground'
                            : 'border-border bg-background/60 text-foreground hover:border-vault/50'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  {/* Parameters summary */}
                  <div className="divide-y divide-border/70 border border-border bg-background/50 font-mono text-xs">
                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-muted-foreground">Exact deposit</span>
                      <span className="font-semibold text-foreground">{selectedDenom.label}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-muted-foreground">Deposit fee</span>
                      <span className="text-emerald-400">0.00% (free)</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-muted-foreground">Uniform cooldown</span>
                      <span>{stats ? `${stats.cooldownTopos} topos (~${formatDurationTopos(stats.cooldownTopos)})` : '120 topos (~10m)'}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-muted-foreground">Pool anonymity set</span>
                      <span>{stats ? `${stats.poolCounts[denomIdx]} notes → ${stats.poolCounts[denomIdx] + 1}` : '…'}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-3">
                      <span className="text-muted-foreground">On-chain commitment</span>
                      <span className="text-vault">{draftNote ? shortHash(draftNote.kp.pkHex, 8) : '…'}</span>
                    </div>
                  </div>

                  {/* Save confirmation checkbox */}
                  <label className="flex items-start gap-3 border border-vault/30 bg-vault/5 p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={savedConfirmed}
                      onChange={(e) => setSavedConfirmed(e.target.checked)}
                      className="mt-0.5 accent-amber-400"
                    />
                    <span className="text-xs leading-relaxed text-foreground/85">
                      I have backed up the private note token or JSON file on the right. I understand the secret scalar{' '}
                      <code className="font-mono text-vault">sk</code> never leaves my browser and cannot be recovered if lost.
                    </span>
                  </label>

                  {/* Submit button */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleDeposit()}
                      disabled={depositBusy || (wallet.state === 'connected' && !savedConfirmed)}
                      className="inline-flex h-12 flex-1 min-w-[220px] items-center justify-center gap-2 bg-vault px-6 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground transition-all hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {depositBusy ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" /> Waiting for wallet / chain…
                        </>
                      ) : wallet.state !== 'connected' ? (
                        <>
                          <Wallet className="h-4 w-4" /> Connect Wallet to Deposit {selectedDenom.label}
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" /> Deposit {selectedDenom.label}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={regenerateDraft}
                      disabled={depositBusy}
                      className="inline-flex h-12 items-center gap-2 border border-border bg-background/60 px-4 font-mono text-[11px] text-muted-foreground hover:border-vault/50 hover:text-foreground transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> New Key
                    </button>
                  </div>

                  {depositTx && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`border p-4 font-mono text-xs ${
                        depositTx.ok
                          ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                          : 'border-destructive/50 bg-destructive/10 text-destructive'
                      }`}
                    >
                      <div>{depositTx.message}</div>
                      {depositTx.hash && (
                        <a
                          href={explorerTxUrl(depositTx.hash)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1.5 text-vault underline underline-offset-4"
                        >
                          View TX {shortHash(depositTx.hash, 10)} on Explorer <ArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                      {depositTx.ok && (
                        <div className="mt-3 flex items-start gap-2.5 border border-vault/40 bg-vault/10 p-3 text-[11px] leading-relaxed text-foreground/90">
                          <Clock className="h-4 w-4 shrink-0 mt-0.5 text-vault" />
                          <div>
                            <div className="font-semibold text-vault">
                              Mandatory Privacy Cooldown (~{stats ? formatDurationTopos(stats.cooldownTopos) : '10m'} · {stats?.cooldownTopos ?? 120} blocks)
                            </div>
                            <p className="mt-1 font-sans text-muted-foreground">
                              Your funds are safely anchored on-chain. Wait ~{stats ? formatDurationTopos(stats.cooldownTopos) : '10 minutes'} ({stats?.cooldownTopos ?? 120} blocks) before withdrawing so your deposit blends into the anonymity set. Withdraw will stay locked until the countdown ends — this is normal and protects your privacy.
                            </p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>

                {/* Right: Private Note Backup Card */}
                <div className="flex flex-col border border-vault/40 bg-background/80 p-5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                      Private Note Backup · Client-Side Only
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">{selectedDenom.label}</span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    Save this token <strong>before</strong> signing the deposit. It is the only way to spend your note later.
                  </p>

                  <div className="mt-4 flex-1 border border-border bg-card/80 p-3 font-mono text-[11px] break-all leading-relaxed text-foreground/90 max-h-48 overflow-y-auto">
                    {draftToken || 'Generating Ristretto255 note…'}
                  </div>

                  {draftNote && (
                    <div className="mt-4 space-y-2 border-t border-border/70 pt-4 font-mono text-[10px] text-muted-foreground">
                      <div className="flex justify-between gap-2">
                        <span>Public key (on-chain):</span>
                        <span className="text-foreground/85">{shortHash(draftNote.kp.pkHex, 10)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Key image (private until spend):</span>
                        <span className="text-xusd">{shortHash(draftNote.kp.kiHex, 10)}</span>
                      </div>
                    </div>
                  )}

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => void copy(draftToken, 'note-token', 'Note token copied')}
                      className="inline-flex h-10 items-center justify-center gap-2 border border-vault/60 bg-vault/10 font-mono text-[11px] font-semibold text-vault hover:bg-vault hover:text-primary-foreground transition-colors"
                    >
                      {copiedKey === 'note-token' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy Token
                    </button>
                    <button
                      type="button"
                      onClick={() => draftNote && downloadNoteJson(draftNote.note)}
                      className="inline-flex h-10 items-center justify-center gap-2 border border-border bg-card font-mono text-[11px] text-foreground hover:border-vault/50 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" /> Download .json
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 2: WITHDRAW ── */}
            {tab === 'withdraw' && (
              <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
                <div className="space-y-6">
                  <div>
                    <h3 className="font-display text-2xl font-medium">Release to a fresh address</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Paste your <code className="font-mono text-vault">xvmix6:</code> backup token, upload its JSON file, or paste a raw 64-hex secret scalar.
                      The ring proof is generated and verified locally in your browser.
                    </p>
                    <div className="mt-3 flex items-start gap-2.5 border border-vault/35 bg-vault/8 p-3.5 text-xs leading-relaxed">
                      <Clock className="h-4 w-4 shrink-0 mt-0.5 text-vault" />
                      <div>
                        <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-vault">
                          Just deposited? Please wait ~{stats ? formatDurationTopos(stats.cooldownTopos) : '10 minutes'} before withdrawing.
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          New deposits take ~10–15s to anchor on the BlockDAG, followed by a mandatory {stats?.cooldownTopos ?? 120}-block (~{stats ? formatDurationTopos(stats.cooldownTopos) : '10 min'}) privacy cooldown. Your funds are safe — withdrawal unlocks automatically once the cooldown completes.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Note input */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                        Note Token / JSON / Secret Scalar
                      </label>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 font-mono text-[10px] text-vault hover:underline"
                      >
                        <Upload className="h-3 w-3" /> Import .json
                      </button>
                      <input
                        ref={fileRef}
                        type="file"
                        accept=".json,application/json,text/plain"
                        className="hidden"
                        onChange={(e) => void handleNoteFileUpload(e.target.files?.[0])}
                      />
                    </div>
                    <textarea
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      rows={3}
                      spellCheck={false}
                      placeholder="xvmix6:eyJ2ZXJzaW9uIjo2..."
                      className="w-full border border-border bg-background/70 p-3 font-mono text-xs outline-none focus:border-vault/60 transition-colors"
                    />
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                        <span>Pool (if raw hex):</span>
                        <select
                          value={fallbackDenom}
                          onChange={(e) => setFallbackDenom(Number(e.target.value) as 0 | 1 | 2 | 3)}
                          className="border border-border bg-background px-2 py-1 text-foreground outline-none"
                        >
                          {DENOMS.map((d) => (
                            <option key={d.idx} value={d.idx}>{d.label}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleInspectWithdraw()}
                        disabled={!noteInput.trim() || inspecting}
                        className="ml-auto inline-flex h-9 items-center gap-2 border border-vault/60 bg-vault/10 px-4 font-mono text-[11px] font-semibold text-vault hover:bg-vault hover:text-primary-foreground transition-colors disabled:opacity-45"
                      >
                        {inspecting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                        Inspect Note On-Chain
                      </button>
                    </div>
                    {inspectError && (
                      <div className="border border-destructive/50 bg-destructive/10 p-3 font-mono text-xs text-destructive">
                        {inspectError}
                      </div>
                    )}
                  </div>

                  {/* Recipient */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                        Fresh Recipient Address (mainnet xel:)
                      </label>
                      {recipient.trim() && (
                        <span className={`font-mono text-[10px] ${recipientValid ? 'text-emerald-400' : 'text-destructive'}`}>
                          {recipientValid ? 'Valid Bech32 checksum' : 'Invalid xel: address'}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder="xel:..."
                      spellCheck={false}
                      className="w-full border border-border bg-background/70 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-vault/60 transition-colors"
                    />
                  </div>

                  {/* Ring size selector */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                        Ring Anonymity Size (k)
                      </label>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        Unlocked in pool: {inspected ? inspected.unlockedCount : '—'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {RING_SIZE_OPTIONS.map((k) => {
                        const disabled = Boolean(inspected && inspected.unlockedCount < k)
                        return (
                          <button
                            key={k}
                            type="button"
                            disabled={disabled}
                            onClick={() => setRingSize(k)}
                            className={`border py-2.5 font-mono text-xs font-semibold transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                              effectiveRingSize === k
                                ? 'border-vault bg-vault text-primary-foreground'
                                : 'border-border bg-background/60 hover:border-vault/50'
                            }`}
                          >
                            {k}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Release Method */}
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMethod('self')}
                      className={`text-left border p-3.5 transition-all ${
                        method === 'self'
                          ? 'border-vault bg-vault/10'
                          : 'border-border bg-background/50 hover:border-vault/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold">Self-Release (XSWD)</span>
                        <span className="font-mono text-[10px] text-emerald-400">0 XEL fee</span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Sign TX directly with your wallet (no relayer needed).
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMethod('relayer')}
                      className={`text-left border p-3.5 transition-all ${
                        method === 'relayer'
                          ? 'border-xusd bg-xusd/10'
                          : 'border-border bg-background/50 hover:border-xusd/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold">Gasless Relayer</span>
                        <span className={`font-mono text-[10px] ${relayer.online ? 'text-emerald-400' : 'text-vault'}`}>
                          {relayer.online ? 'Online' : 'Export / Proxy'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Min fee {formatXel(minRelayerFeeForRing(effectiveRingSize), 2)} XEL · first successful on-chain relay earns the fee.
                      </p>
                    </button>
                  </div>

                  {method === 'relayer' && (relayer.relayCount ?? 0) > 1 && (
                    <label className="flex items-start gap-2 text-xs text-muted-foreground">
                      <input type="checkbox" checked={race} onChange={e => setRace(e.target.checked)} />
                      Share my signed proof and recipient with all available relays to compete for one fee.
                    </label>
                  )}
                  {/* Dynamic reassuring anchoring / cooldown notices */}
                  {inspected && !inspected.matched && (
                    <div className="flex items-start gap-2.5 border border-vault/40 bg-vault/10 p-3.5 text-xs leading-relaxed">
                      <Clock className="h-4 w-4 shrink-0 mt-0.5 text-vault" />
                      <div>
                        <div className="font-mono text-[11px] font-semibold text-vault">
                          Deposit not found on-chain yet?
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          If you just deposited, wait 10–15 seconds for BlockDAG confirmation and click <strong>Inspect Note On-Chain</strong> again. Your funds are safe.
                        </p>
                      </div>
                    </div>
                  )}

                  {inspected && inspected.matched && !inspected.spent && !inspected.isCooldownDone && (() => {
                    const cooldownTotal = stats?.cooldownTopos || 120
                    const pct = Math.max(4, Math.min(100, ((cooldownTotal - inspected.remainingTopos) / cooldownTotal) * 100))
                    return (
                      <div className="border border-vault/50 bg-vault/10 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-vault">
                            <Clock className="h-4 w-4 shrink-0" />
                            <span>Your funds are safe on-chain — Privacy Cooldown active</span>
                          </div>
                          <span className="border border-vault/40 bg-background/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-vault tabular-nums">
                            {inspected.remainingTopos} blocks left (~{formatDurationTopos(inspected.remainingTopos)})
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-background/80 overflow-hidden">
                          <div
                            className="h-full bg-vault transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="flex-1 min-w-[220px] text-[11px] leading-relaxed text-foreground/85">
                            Every deposit waits ~{formatDurationTopos(cooldownTotal)} ({cooldownTotal} blocks) so withdrawals cannot be correlated by timing. Everything is working normally — click Refresh once the countdown reaches 0.
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleInspectWithdraw()}
                            disabled={inspecting}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-vault/60 bg-background/70 px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-vault hover:bg-vault hover:text-primary-foreground transition-colors disabled:opacity-45"
                          >
                            <RefreshCw className={`h-3 w-3 ${inspecting ? 'animate-spin' : ''}`} />
                            Refresh
                          </button>
                        </div>
                      </div>
                    )
                  })()}

                  {/* Action buttons */}
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleWithdraw()}
                      disabled={withdrawBusy || !canBuildProof}
                      className="inline-flex h-12 flex-1 min-w-[210px] items-center justify-center gap-2 bg-vault px-6 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground transition-all hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {withdrawBusy ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" /> Generating proof & sending…
                        </>
                      ) : inspected && inspected.matched && !inspected.spent && !inspected.isCooldownDone ? (
                        <>
                          <Clock className="h-4 w-4" /> Cooldown Active · Wait ~{formatDurationTopos(inspected.remainingTopos)}
                        </>
                      ) : method === 'relayer' ? (
                        <>
                          <Radio className="h-4 w-4" /> Submit via Relayer
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-4 w-4" /> Withdraw Privately
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportProofOnly()}
                      disabled={!canBuildProof || withdrawBusy}
                      className="inline-flex h-12 items-center gap-2 border border-border bg-background/60 px-4 font-mono text-[11px] text-muted-foreground hover:border-vault/50 hover:text-foreground transition-colors disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" /> Export Proof JSON
                    </button>
                  </div>

                  {builtProof && (
                    <div className="border border-emerald-400/35 bg-emerald-500/8 p-3.5 font-mono text-[11px] text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Local Ristretto255 + Merlin v3 proof:{' '}
                        <strong>{builtProof.verifiedLocal ? 'VERIFIED' : 'INVALID'}</strong> · ring k={builtProof.ringSize}
                      </span>
                      <span className="text-emerald-300/80">{builtProof.elapsedMs} ms</span>
                    </div>
                  )}

                  {withdrawTx && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`border p-4 font-mono text-xs ${
                        withdrawTx.ok
                          ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                          : 'border-destructive/50 bg-destructive/10 text-destructive'
                      }`}
                    >
                      <div>{withdrawTx.message}</div>
                      {withdrawTx.hash && (
                        <a
                          href={explorerTxUrl(withdrawTx.hash)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1.5 text-vault underline underline-offset-4"
                        >
                          View TX {shortHash(withdrawTx.hash, 10)} on Explorer <ArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                    </motion.div>
                  )}
                </div>

                {/* Right: On-chain Status & Payout Summary */}
                <div className="space-y-4">
                  <div className="border border-border bg-background/70 p-5">
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground pb-3 border-b border-border/70">
                      On-Chain Note Status
                    </div>
                    {!inspected ? (
                      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                        Click <strong>Inspect Note On-Chain</strong> to verify pool inclusion, uniform cooldown progress,
                        and whether the key image has been spent.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-3 font-mono text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Pool</span>
                          <span>{DENOMS[inspected.note.denom_idx].label}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Pool inclusion</span>
                          <span className={inspected.matched ? 'text-emerald-400' : 'text-destructive'}>
                            {inspected.matched ? `Found (#${inspected.matched.index})` : 'Not found'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Key image status</span>
                          <span className={inspected.spent ? 'text-destructive' : 'text-emerald-400'}>
                            {inspected.spent ? 'Already spent' : 'Unspent'}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Cooldown</span>
                            <span className={inspected.isCooldownDone ? 'text-emerald-400' : 'text-vault'}>
                              {inspected.matched
                                ? inspected.isCooldownDone
                                  ? 'Unlocked'
                                  : `${inspected.remainingTopos} topos (~${formatDurationTopos(inspected.remainingTopos)})`
                                : '—'}
                            </span>
                          </div>
                          {inspected.matched && !inspected.isCooldownDone && (
                            <div className="h-1 w-full bg-background/80 overflow-hidden">
                              <div
                                className="h-full bg-vault transition-all duration-500"
                                style={{
                                  width: `${Math.max(4, Math.min(100, (((stats?.cooldownTopos || 120) - inspected.remainingTopos) / (stats?.cooldownTopos || 120)) * 100))}%`,
                                }}
                              />
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Public key</span>
                          <span>{shortHash(inspected.kp.pkHex, 8)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Key image</span>
                          <span className="text-xusd">{shortHash(inspected.kp.kiHex, 8)}</span>
                        </div>
                        {inspected.unlockedCount < MIN_RING_SIZE && !stats?.emode && !inspected.isStaleEscape && (
                          <div className="mt-3 flex items-start gap-2 border border-vault/40 bg-vault/10 p-3 text-[11px] text-vault">
                            <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                            <span>
                              This pool currently has {inspected.unlockedCount}/{MIN_RING_SIZE} unlocked notes. Standard
                              withdrawals require at least {MIN_RING_SIZE} unlocked deposits in the pool.
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Payout breakdown */}
                  <div className="border border-border bg-background/70 p-5 font-mono text-xs">
                    <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground pb-3 border-b border-border/70">
                      Exact Payout Breakdown
                    </div>
                    <div className="mt-4 space-y-2.5">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Gross note value</span>
                        <span>{formatXel(feeBreakdown.denom.atomic, 4)} XEL</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Protocol fee ({((stats?.feeBps ?? 30) / 100).toFixed(2)}%)</span>
                        <span className="text-muted-foreground">−{formatXel(feeBreakdown.protocolFeeAtomic, 4)} XEL</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Relayer fee (max gas {gasForRing(effectiveRingSize).toLocaleString('en-US')})</span>
                        <span className="text-muted-foreground">−{formatXel(feeBreakdown.relayerFeeAtomic, 4)} XEL</span>
                      </div>
                      <div className="flex justify-between border-t border-border/70 pt-3 text-sm font-semibold">
                        <span className="text-foreground">Net to recipient</span>
                        <span className="text-emerald-400">{formatXel(feeBreakdown.netAtomic, 4)} XEL</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 3: VERIFY NOTE ── */}
            {tab === 'verify' && (
              <div className="max-w-2xl space-y-5">
                <div>
                  <h3 className="font-display text-2xl font-medium">Local-only note verification</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Your secret scalar is processed exclusively inside your browser to derive <code className="font-mono text-vault">P = x·G</code>{' '}
                    and <code className="font-mono text-xusd">I = x·H</code>. Only the public key and hashed key-image lookup touch the public XELIS node.
                  </p>
                </div>

                <textarea
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  placeholder="Paste xvmix6:... token, JSON backup, or 64-hex secret scalar"
                  className="w-full border border-border bg-background/70 p-3 font-mono text-xs outline-none focus:border-vault/60"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={verifyDenom}
                    onChange={(e) => setVerifyDenom(Number(e.target.value) as 0 | 1 | 2 | 3)}
                    className="h-10 border border-border bg-background px-3 font-mono text-xs text-foreground outline-none"
                  >
                    {DENOMS.map((d) => (
                      <option key={d.idx} value={d.idx}>{d.label} pool</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleInspectVerify()}
                    disabled={!verifyInput.trim() || verifyBusy}
                    className="inline-flex h-10 items-center gap-2 bg-vault px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground disabled:opacity-45"
                  >
                    {verifyBusy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                    Verify Status
                  </button>
                </div>

                {verifyErr && (
                  <div className="border border-destructive/50 bg-destructive/10 p-3 font-mono text-xs text-destructive">
                    {verifyErr}
                  </div>
                )}

                {verifiedNote && (
                  <div className="border border-border bg-background/70 p-5 space-y-3 font-mono text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Pool</span>
                      <span>{DENOMS[verifiedNote.note.denom_idx].label}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">On-chain index</span>
                      <span className={verifiedNote.matched ? 'text-emerald-400' : 'text-destructive'}>
                        {verifiedNote.matched ? `#${verifiedNote.matched.index} (unlock topo ${verifiedNote.matched.unlockTopo})` : 'Not found in pool'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Spent?</span>
                      <span className={verifiedNote.spent ? 'text-destructive' : 'text-emerald-400'}>
                        {verifiedNote.spent ? 'YES — nullifier consumed' : 'NO — note is unspent'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Public key (P)</span>
                      <span className="break-all text-right">{verifiedNote.kp.pkHex}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Key image (I)</span>
                      <span className="break-all text-right text-xusd">{verifiedNote.kp.kiHex}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 4: SPECS & SECURITY ── */}
            {tab === 'specs' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <div className="border border-border bg-background/70 p-5">
                    <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault mb-4">
                      On-Chain Verification
                    </h3>
                    <div className="space-y-3 font-mono text-xs">
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase mb-1">Mainnet Contract Hash</div>
                        <div className="flex items-center justify-between gap-2 border border-border bg-card px-3 py-2">
                          <span className="break-all text-[11px]">{MIXER_V6_CONTRACT}</span>
                          <button type="button" onClick={() => void copy(MIXER_V6_CONTRACT, 'spec-c')}>
                            {copiedKey === 'spec-c' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground uppercase mb-1">Bytecode SHA-256</div>
                        <div className="border border-border bg-card px-3 py-2 break-all text-[11px] text-muted-foreground">
                          {MIXER_V6_BYTECODE_SHA256}
                        </div>
                      </div>
                      <div className="flex justify-between gap-2 pt-1">
                        <span className="text-muted-foreground">Owner status</span>
                        <span className={stats?.owner ? 'text-vault' : 'text-emerald-400'}>
                          {stats?.owner ? (
                            <a href={explorerAddressUrl(stats.owner)} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                              Active ({shortHash(stats.owner, 8)})
                            </a>
                          ) : (
                            'Renounced (immutable)'
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Fee recipient</span>
                        <span>{stats?.feeRecipient ? shortHash(stats.feeRecipient, 8) : '—'}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Solvency invariant</span>
                        <span className={stats?.solvencyOk ? 'text-emerald-400' : 'text-destructive'}>
                          {stats ? `${formatXel(stats.contractBalanceAtomic, 4)} ≥ ${formatXel(stats.pendingPoolAtomic, 4)} XEL` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="border border-vault/40 bg-vault/8 p-5">
                    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                      <AlertTriangle className="h-4 w-4" /> Beta Launch Security Disclosure
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-foreground/85">
                      During the initial mainnet launch phase, the contract includes an owner-gated{' '}
                      <code className="font-mono text-vault">emergency_rescue</code> safeguard designed to protect pooled funds if a critical issue is discovered.
                      It is permanently disabled the moment <code className="font-mono text-vault">renounce_ownership()</code> is executed on-chain.
                      Always verify the current owner status above before depositing large amounts.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="border border-border bg-background/70 p-5">
                    <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault mb-4">
                      Cryptographic Architecture
                    </h3>
                    <ul className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
                      <li><strong className="text-foreground">Primitive:</strong> Fixed-base DLEQ linkable ring signature over RFC 9496 Ristretto255 (native XELIS v1.25.0 VM opcodes).</li>
                      <li><strong className="text-foreground">Fiat-Shamir Transcript:</strong> Merlin v3 (STROBE-128 / Keccak-f[1600]) binding contract hash, denomination, recipient bytes, relayer fee, not-before topoheight, key image, and sorted ring members.</li>
                      <li><strong className="text-foreground">No Trusted Setup:</strong> Uses standard XELIS Pedersen generators <code className="font-mono text-foreground">G</code> and <code className="font-mono text-foreground">H</code> with unknown discrete log relation.</li>
                      <li><strong className="text-foreground">Double-Spend Defense:</strong> Deterministic key image <code className="font-mono text-foreground">I = x·H</code> hashed with BLAKE3 into a permanent on-chain nullifier.</li>
                      <li><strong className="text-foreground">Timing Resistance:</strong> Uniform protocol cooldown ({stats?.cooldownTopos ?? 120} topos) removes per-note delay fingerprinting.</li>
                      <li><strong className="text-foreground">Decoy Selection:</strong> Gamma-weighted spend-age sampling matching organic transaction distributions.</li>
                    </ul>
                  </div>

                  <div className="border border-border bg-background/70 p-5">
                    <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault mb-3">
                      CLI & Permissionless Relayer
                    </h3>
                    <pre className="overflow-x-auto border border-border bg-card p-3 font-mono text-[11px] leading-relaxed text-foreground/85">
{`# Run your own zero-trust relayer
MIXER_CONTRACT=${MIXER_V6_CONTRACT.slice(0, 16)}… \\
  python scripts/mixer_relayer.py

# Health endpoint
curl http://127.0.0.1:8765/health`}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <ConnectModal open={connectOpen} onClose={() => setConnectOpen(false)} />
    </div>
  )
}
