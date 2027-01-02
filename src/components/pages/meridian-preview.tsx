'use client'

import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  EyeOff,
  Flame,
  KeyRound,
  Layers,
  Lock,
  MessageSquareLock,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react'
import { CoreWalletModal } from '@/components/core/core-wallet-modal'
import { useCoreWallet } from '@/lib/xelis/core-wallet'
import {
  CORE_V20_CONSTANTS,
  GENESIS_ALLOCATION,
  computeBoostBps,
  formatToposDuration,
} from '@/lib/xelis/core-v20'

type AppModule = 'vault' | 'swap' | 'stability' | 'privacy' | 'vevlt' | 'oracle-chat'

interface ModuleMeta {
  id: AppModule
  code: string
  label: string
  short: string
  contract: string
  accent: 'vault' | 'xusd' | 'vlt'
}

const MODULES: ModuleMeta[] = [
  { id: 'vault', code: '01', label: 'xUSD Vault (CDP)', short: 'xUSD Vault', contract: 'VaultEngine v5.3', accent: 'vault' },
  { id: 'swap', code: '02', label: '1-Click Swap & PSM', short: 'Swap & PSM', contract: 'LaunchDEX v2 + PSM v1.1', accent: 'xusd' },
  { id: 'stability', code: '03', label: 'Stability Pool & Redeem', short: 'Stability Pool', contract: 'SP + BTreeStore $1', accent: 'xusd' },
  { id: 'privacy', code: '04', label: 'xUSD Privacy Pools', short: 'xUSD Mixer', contract: 'PrivacyMixerAsset v1.0', accent: 'xusd' },
  { id: 'vevlt', code: '05', label: 'veVLT, Yield & XVLT', short: 'veVLT & XVLT', contract: 'Gov v3.2 + Converter', accent: 'vlt' },
  { id: 'oracle-chat', code: '06', label: 'Oracle & VaultChat', short: 'Oracle & Chat', contract: 'Oracle v3.2 + Chat v2.1', accent: 'vault' },
]

interface ActivityItem {
  id: string
  time: string
  module: string
  action: string
  detail: string
  entry: string
}

interface MixerNote {
  id: string
  denom: number
  secretPreview: string
  ringSize: number
  status: 'unspent' | 'withdrawn'
}

interface ChatMsg {
  id: string
  from: 'self' | 'peer'
  plaintext: string
  cipherHex: string
  topo: number
}

const INITIAL_WALLET = {
  xel: 12_500,
  xusd: 2_400,
  dai: 3_000,
  vlt: 50_000,
  xvlt: 150_000,
}

const INITIAL_VAULT = {
  collateralXel: 4_000,
  debtXusd: 3_200,
}

const INITIAL_SP = {
  depositedXusd: 1_500,
  claimableXel: 42.6,
  claimableFeeXusd: 18.4,
  poolTotalXusd: 485_000,
}

const INITIAL_VEVLT = {
  lockedVlt: 25_000,
  lockDays: 3650, // 10y default showcase
  pendingXel: 14.85,
  pendingXusd: 126.4,
  burnedXvlt: 0,
}

const INITIAL_CHAT: ChatMsg[] = [
  {
    id: 'm1',
    from: 'peer',
    plaintext: 'VaultEngine v5.3 migration verified — xUSD peg holding $1.0002 on LaunchDEX v2.',
    cipherHex: '8a4f91e0c2b7...39d1a6f8 (ChaCha20-Poly1305)',
    topo: 12_480_112,
  },
  {
    id: 'm2',
    from: 'self',
    plaintext: 'Confirmed. Multisig 6/6 signers ready for the 800k VLT Airdrop + 800k VaultChat reserves.',
    cipherHex: '3f7c08a91e54...90bc4412 (ChaCha20-Poly1305)',
    topo: 12_480_119,
  },
]

function nowLabel(): string {
  return new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function fakeHex(len = 12): string {
  const chars = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * 16)]
  return out
}

function fmt(n: number, dec = 2): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dec })
}

export function MeridianPreviewPage() {
  const { state: walletState, address, openModal } = useCoreWallet()
  const walletConnected = walletState === 'connected' && Boolean(address)

  const [activeMod, setActiveMod] = useState<AppModule>('vault')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  // Unified interactive mainnet sandbox state
  const [xelPrice, setXelPrice] = useState(2.4)
  const [circuitBreaker, setCircuitBreaker] = useState(false)
  const [wallet, setWallet] = useState(INITIAL_WALLET)
  const [vault, setVault] = useState(INITIAL_VAULT)
  const [sp, setSp] = useState(INITIAL_SP)
  const [vevlt, setVevlt] = useState(INITIAL_VEVLT)
  const [psmUsed, setPsmUsed] = useState(32_500)
  const psmCap = 100_000

  // Sub-form inputs
  const [vaultTab, setVaultTab] = useState<'mint' | 'repay'>('mint')
  const [vaultAddXel, setVaultAddXel] = useState('500')
  const [vaultBorrowXusd, setVaultBorrowXusd] = useState('500')
  const [vaultRepayXusd, setVaultRepayXusd] = useState('500')
  const [vaultWithdrawXel, setVaultWithdrawXel] = useState('250')
  const [vaultFeedback, setVaultFeedback] = useState<{ tone: 'ok' | 'err'; msg: string } | null>(null)

  const [swapVenue, setSwapVenue] = useState<'dex' | 'psm'>('dex')
  const [swapDir, setSwapDir] = useState<'in' | 'out'>('in')
  const [swapAmt, setSwapAmt] = useState('250')
  const [swapFeedback, setSwapFeedback] = useState<string | null>(null)

  const [spDepositAmt, setSpDepositAmt] = useState('500')
  const [redeemAmt, setRedeemAmt] = useState('250')
  const [spPoolFeedback, setSpPoolFeedback] = useState<string | null>(null)
  const [redeemFeedback, setRedeemFeedback] = useState<string | null>(null)

  const [mixDenom, setMixDenom] = useState<10 | 100 | 1000 | 10000>(100)
  const [mixRing, setMixRing] = useState(16)
  const [notes, setNotes] = useState<MixerNote[]>([
    {
      id: 'n-init',
      denom: 100,
      secretPreview: 'xusd-v1:100:a8c4...91fe',
      ringSize: 16,
      status: 'unspent',
    },
  ])
  const [mixFeedback, setMixFeedback] = useState<string | null>(null)

  const [stakeAmt, setStakeAmt] = useState('5000')
  const [stakeDays, setStakeDays] = useState(3650)
  const [burnXvltAmt, setBurnXvltAmt] = useState('50000')
  const [govFeedback, setGovFeedback] = useState<string | null>(null)

  const [chatInput, setChatInput] = useState('')
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>(INITIAL_CHAT)
  const chatListRef = useRef<HTMLDivElement | null>(null)

  const [activity, setActivity] = useState<ActivityItem[]>([
    {
      id: 'a0',
      time: 'Init',
      module: 'Core v20.2',
      action: 'Sandbox Initialized',
      detail: 'VaultEngine v5.3 · PSM v1.1 · StakedOracle v3.2 · Gov v3.2 loaded',
      entry: 'Preview Ready',
    },
  ])

  const logAction = (module: string, action: string, detail: string, entry: string) => {
    setActivity((prev) => [
      { id: `${Date.now()}-${Math.random()}`, time: nowLabel(), module, action, detail, entry },
      ...prev.slice(0, 7),
    ])
  }

  const resetSandbox = () => {
    setXelPrice(2.4)
    setCircuitBreaker(false)
    setWallet(INITIAL_WALLET)
    setVault(INITIAL_VAULT)
    setSp(INITIAL_SP)
    setVevlt(INITIAL_VEVLT)
    setPsmUsed(32_500)
    setNotes([
      { id: 'n-init', denom: 100, secretPreview: 'xusd-v1:100:a8c4...91fe', ringSize: 16, status: 'unspent' },
    ])
    setChatMsgs(INITIAL_CHAT)
    setVaultFeedback(null)
    setSwapFeedback(null)
    setSpPoolFeedback(null)
    setRedeemFeedback(null)
    setMixFeedback(null)
    setGovFeedback(null)
    logAction('Sandbox', 'State Reset', 'Restored fresh Mainnet Core v20.2 preview balances', 'reset')
  }

  // ---- Derived Vault Math ----
  const vaultStats = useMemo(() => {
    const collUsd = vault.collateralXel * xelPrice
    const crPct = vault.debtXusd > 0 ? (collUsd / vault.debtXusd) * 100 : Infinity
    const liqPrice = vault.collateralXel > 0 ? (vault.debtXusd * 1.5) / vault.collateralXel : 0
    const safeMaxDebt = collUsd / (CORE_V20_CONSTANTS.safeMcrPct / 100)
    const availableMint = Math.max(0, safeMaxDebt - vault.debtXusd)
    const status: 'healthy' | 'caution' | 'liquidatable' =
      crPct < 150 ? 'liquidatable' : crPct < 201 ? 'caution' : 'healthy'
    return { collUsd, crPct, liqPrice, safeMaxDebt, availableMint, status }
  }, [vault, xelPrice])

  // ---- Derived Swap Quote ----
  const swapQuote = useMemo(() => {
    const amt = Math.max(0, Number(swapAmt) || 0)
    if (swapVenue === 'dex') {
      const fee = amt * 0.003
      const net = amt - fee
      if (swapDir === 'in') {
        const out = net * xelPrice * 0.9992 // subtle AMM slippage
        return { inAsset: 'XEL', outAsset: 'xUSD', out, fee, feeAsset: 'XEL', rate: `1 XEL ≈ $${xelPrice.toFixed(2)} xUSD` }
      }
      const out = (net / xelPrice) * 0.9992
      return { inAsset: 'xUSD', outAsset: 'XEL', out, fee, feeAsset: 'xUSD', rate: `1 xUSD ≈ ${(1 / xelPrice).toFixed(4)} XEL` }
    }
    const fee = amt * 0.001
    const out = Math.max(0, amt - fee)
    return {
      inAsset: swapDir === 'in' ? 'DAI' : 'xUSD',
      outAsset: swapDir === 'in' ? 'xUSD' : 'DAI',
      out,
      fee,
      feeAsset: 'xUSD',
      rate: '1:1 Fixed Peg Corridor (0.10% → FeeRouter)',
    }
  }, [swapVenue, swapDir, swapAmt, xelPrice])

  // ---- Derived veVLT Math ----
  const vevltStats = useMemo(() => {
    const currentTopos = BigInt(vevlt.lockDays) * 17_280n
    const currentMult = Number(computeBoostBps(currentTopos)) / 10_000
    const currentVp = vevlt.lockedVlt * currentMult
    const nextTopos = BigInt(Math.max(7, Math.min(36500, stakeDays))) * 17_280n
    const nextMult = Number(computeBoostBps(nextTopos)) / 10_000
    return { currentMult, currentVp, nextTopos, nextMult }
  }, [vevlt, stakeDays])

  // ---- Interactive Price Scenario Triggers ----
  const applyPriceScenario = (nextPrice: number, tripCb: boolean, label: string) => {
    setXelPrice(nextPrice)
    setCircuitBreaker(tripCb)
    setVaultFeedback(null)
    logAction(
      'StakedOracle v3.2',
      label,
      `XEL/USD → $${nextPrice.toFixed(2)}${tripCb ? ' · V7 Circuit Breaker TRIPPED (borrows auto-paused)' : ' · Feeds nominal'}`,
      'oracle.reveal',
    )
  }

  // ---- Tab keyboard navigation ----
  const switchMod = (next: AppModule, focus = false) => {
    setActiveMod(next)
    if (focus) {
      const idx = MODULES.findIndex((m) => m.id === next)
      tabRefs.current[idx]?.focus()
    }
  }

  const handleTabKeyDown = (e: KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % MODULES.length
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + MODULES.length) % MODULES.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = MODULES.length - 1
    if (nextIdx != null) {
      e.preventDefault()
      switchMod(MODULES[nextIdx].id, true)
    }
  }

  // ---- Action Handlers ----
  const handleVaultMint = (e: FormEvent) => {
    e.preventDefault()
    setVaultFeedback(null)
    const addXel = Math.max(0, Number(vaultAddXel) || 0)
    const addDebt = Math.max(0, Number(vaultBorrowXusd) || 0)
    if (addXel === 0 && addDebt === 0) {
      setVaultFeedback({ tone: 'err', msg: 'Enter XEL collateral to add or xUSD to mint.' })
      return
    }
    if (addDebt > 0 && circuitBreaker) {
      setVaultFeedback({
        tone: 'err',
        msg: 'Blocked by V7 Circuit Breaker (bpz=true): new xUSD borrowing is auto-paused until Governance resets StakedOracle.',
      })
      return
    }
    if (addXel > wallet.xel) {
      setVaultFeedback({ tone: 'err', msg: `Insufficient sandbox balance (${fmt(wallet.xel)} XEL available).` })
      return
    }
    const nextColl = vault.collateralXel + addXel
    const nextDebt = vault.debtXusd + addDebt
    const nextCr = nextDebt > 0 ? ((nextColl * xelPrice) / nextDebt) * 100 : Infinity
    if (nextDebt > 0 && nextCr < 200) {
      setVaultFeedback({
        tone: 'err',
        msg: `Reverted undercol: resulting CR (${nextCr.toFixed(1)}%) falls below 200% MCR (≥ 201% recommended).`,
      })
      return
    }
    setWallet((w) => ({ ...w, xel: w.xel - addXel, xusd: w.xusd + addDebt }))
    setVault({ collateralXel: nextColl, debtXusd: nextDebt })
    const cushionWarn = nextCr >= 200 && nextCr < 201 ? ' (Note: tight 200–201% cushion!)' : ''
    setVaultFeedback({
      tone: 'ok',
      msg: `Executed: +${fmt(addXel)} XEL collateral, +${fmt(addDebt)} xUSD minted. New CR: ${isFinite(nextCr) ? nextCr.toFixed(1) : '∞'}%${cushionWarn}.`,
    })
    logAction('VaultEngine v5.3', 'Vault Updated', `+${fmt(addXel)} XEL / +${fmt(addDebt)} xUSD (CR ${nextCr.toFixed(0)}%)`, 'entry 35/37')
  }

  const handleVaultRepay = (e: FormEvent) => {
    e.preventDefault()
    setVaultFeedback(null)
    const repay = Math.min(vault.debtXusd, Math.max(0, Number(vaultRepayXusd) || 0))
    const wdXel = Math.min(vault.collateralXel, Math.max(0, Number(vaultWithdrawXel) || 0))
    if (repay === 0 && wdXel === 0) {
      setVaultFeedback({ tone: 'err', msg: 'Enter xUSD to repay or XEL collateral to withdraw.' })
      return
    }
    if (repay > wallet.xusd) {
      setVaultFeedback({ tone: 'err', msg: `Insufficient sandbox balance (${fmt(wallet.xusd)} xUSD available).` })
      return
    }
    const nextColl = vault.collateralXel - wdXel
    const nextDebt = vault.debtXusd - repay
    const nextCr = nextDebt > 0 ? ((nextColl * xelPrice) / nextDebt) * 100 : Infinity
    if (nextDebt > 0 && nextCr < 200) {
      setVaultFeedback({
        tone: 'err',
        msg: `Cannot withdraw ${fmt(wdXel)} XEL: remaining CR (${nextCr.toFixed(1)}%) would drop below 200% MCR.`,
      })
      return
    }
    setWallet((w) => ({ ...w, xusd: w.xusd - repay, xel: w.xel + wdXel }))
    setVault({ collateralXel: nextColl, debtXusd: nextDebt })
    setVaultFeedback({
      tone: 'ok',
      msg: `Executed: repaid ${fmt(repay)} xUSD, withdrew ${fmt(wdXel)} XEL. New CR: ${isFinite(nextCr) ? `${nextCr.toFixed(1)}%` : 'Debt Free'}.`,
    })
    logAction('VaultEngine v5.3', 'Repay / Withdraw', `−${fmt(repay)} xUSD debt · +${fmt(wdXel)} XEL returned`, 'entry 38/39')
  }

  const handleSwap = (e: FormEvent) => {
    e.preventDefault()
    setSwapFeedback(null)
    const amt = Math.max(0, Number(swapAmt) || 0)
    if (amt <= 0) return
    if (swapVenue === 'dex') {
      if (swapDir === 'in') {
        if (amt > wallet.xel) { setSwapFeedback('Insufficient XEL balance.'); return }
        setWallet((w) => ({ ...w, xel: w.xel - amt, xusd: w.xusd + swapQuote.out }))
      } else {
        if (amt > wallet.xusd) { setSwapFeedback('Insufficient xUSD balance.'); return }
        setWallet((w) => ({ ...w, xusd: w.xusd - amt, xel: w.xel + swapQuote.out }))
      }
      setSwapFeedback(`Swapped ${fmt(amt)} ${swapQuote.inAsset} → ${fmt(swapQuote.out, 3)} ${swapQuote.outAsset} on LaunchDEX v2.`)
      logAction('LaunchDEX v2', '1-Click Swap', `${fmt(amt)} ${swapQuote.inAsset} → ${fmt(swapQuote.out, 2)} ${swapQuote.outAsset}`, 'dex.swap')
      return
    }
    // PSM 1:1
    if (swapDir === 'in') {
      if (amt > wallet.dai) { setSwapFeedback('Insufficient DAI reserve balance.'); return }
      if (psmUsed + amt > psmCap) { setSwapFeedback('Exceeds 100,000 xUSD global PSM debt ceiling.'); return }
      setWallet((w) => ({ ...w, dai: w.dai - amt, xusd: w.xusd + swapQuote.out }))
      setPsmUsed((u) => u + amt)
    } else {
      if (amt > wallet.xusd) { setSwapFeedback('Insufficient xUSD balance.'); return }
      setWallet((w) => ({ ...w, xusd: w.xusd - amt, dai: w.dai + swapQuote.out }))
      setPsmUsed((u) => Math.max(0, u - swapQuote.out))
    }
    setSwapFeedback(`PSM 1:1 executed: ${fmt(amt)} ${swapQuote.inAsset} → ${fmt(swapQuote.out, 3)} ${swapQuote.outAsset} (0.10% fee routed to FeeRouter).`)
    logAction('PSM v1.1', '1:1 Reserve Swap', `${fmt(amt)} ${swapQuote.inAsset} → ${fmt(swapQuote.out, 2)} ${swapQuote.outAsset}`, swapDir === 'in' ? 'entry 13' : 'entry 14')
  }

  const handleSpDeposit = () => {
    const amt = Math.max(0, Number(spDepositAmt) || 0)
    if (amt <= 0 || amt > wallet.xusd) {
      setSpPoolFeedback('Enter an amount within your xUSD wallet balance.')
      return
    }
    setWallet((w) => ({ ...w, xusd: w.xusd - amt }))
    setSp((s) => ({ ...s, depositedXusd: s.depositedXusd + amt, poolTotalXusd: s.poolTotalXusd + amt }))
    setSpPoolFeedback(`Deposited ${fmt(amt)} xUSD into the Stability Pool.`)
    logAction('Stability Pool', 'Deposit xUSD', `+${fmt(amt)} xUSD earning liquidation bonus + 25% FeeRouter share`, 'entry 40')
  }

  const handleSimLiquidation = () => {
    if (sp.depositedXusd < 100) {
      setSpPoolFeedback('Deposit at least 100 xUSD into the Stability Pool to absorb a simulated liquidation.')
      return
    }
    const debtBurned = Math.min(sp.depositedXusd, 250)
    // 10% liquidation discount bonus → receive debtBurned * 1.10 worth of XEL
    const xelWon = (debtBurned * 1.1) / xelPrice
    setSp((s) => ({
      ...s,
      depositedXusd: s.depositedXusd - debtBurned,
      claimableXel: s.claimableXel + xelWon,
      claimableFeeXusd: s.claimableFeeXusd + 4.2,
    }))
    setSpPoolFeedback(`Absorbed ${fmt(debtBurned)} xUSD of undercollateralized debt (<150% LCR) → earned +${fmt(xelWon, 3)} XEL (+10% discount)!`)
    logAction('VaultEngine v5.3', 'Liquidation Absorbed', `Burned ${fmt(debtBurned)} xUSD → +${fmt(xelWon, 2)} XEL bonus`, 'entry 43')
  }

  const handleClaimSp = () => {
    if (sp.claimableXel <= 0 && sp.claimableFeeXusd <= 0) return
    const gx = sp.claimableXel
    const gu = sp.claimableFeeXusd
    setWallet((w) => ({ ...w, xel: w.xel + gx, xusd: w.xusd + gu }))
    setSp((s) => ({ ...s, claimableXel: 0, claimableFeeXusd: 0 }))
    setSpPoolFeedback(`Claimed +${fmt(gx, 3)} XEL liquidation collateral and +${fmt(gu, 2)} xUSD yield.`)
    logAction('Stability Pool', 'Claim Gains', `+${fmt(gx, 2)} XEL + ${fmt(gu, 2)} xUSD`, 'entry 41')
  }

  const handleRedeem = () => {
    const amt = Math.max(0, Number(redeemAmt) || 0)
    if (amt <= 0 || amt > wallet.xusd) {
      setRedeemFeedback('Insufficient xUSD balance for BTreeStore redemption.')
      return
    }
    const xelOut = (amt * 0.995) / xelPrice
    setWallet((w) => ({ ...w, xusd: w.xusd - amt, xel: w.xel + xelOut }))
    setRedeemFeedback(`Redeemed ${fmt(amt)} xUSD at $1.00 face value (0.50% fee) → received ${fmt(xelOut, 3)} XEL from lowest-CR vaults.`)
    logAction('BTreeStore Redeem', '$1.00 Floor Exit', `${fmt(amt)} xUSD → ${fmt(xelOut, 2)} XEL`, 'entry 45')
  }

  const handleMixDeposit = () => {
    if (wallet.xusd < mixDenom) {
      setMixFeedback(`Need ${fmt(mixDenom)} xUSD in wallet to mint a ${fmt(mixDenom)} xUSD private note.`)
      return
    }
    const newNote: MixerNote = {
      id: `n-${Date.now()}`,
      denom: mixDenom,
      secretPreview: `xusd-v1:${mixDenom}:${fakeHex(4)}...${fakeHex(4)}`,
      ringSize: mixRing,
      status: 'unspent',
    }
    setWallet((w) => ({ ...w, xusd: w.xusd - mixDenom }))
    setNotes((prev) => [newNote, ...prev])
    setMixFeedback(`Shielded ${fmt(mixDenom)} xUSD into PrivacyMixerAsset pool (Ristretto255 DLEQ, k=${mixRing}).`)
    logAction('PrivacyMixerAsset', 'Shield xUSD Note', `${fmt(mixDenom)} xUSD deposited · Merlin v3 asset-bound transcript`, 'mixer.deposit')
  }

  const handleMixWithdraw = (noteId: string) => {
    const target = notes.find((n) => n.id === noteId && n.status === 'unspent')
    if (!target) return
    const netOut = target.denom * 0.997
    setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, status: 'withdrawn' } : n)))
    setWallet((w) => ({ ...w, xusd: w.xusd + netOut }))
    setMixFeedback(`Withdrew ${fmt(netOut, 2)} xUSD (0.30% exit fee) to fresh recipient with zero on-chain linkability.`)
    logAction('PrivacyMixerAsset', 'Private xUSD Exit', `Key image verified · +${fmt(netOut, 2)} xUSD released`, 'mixer.release')
  }

  const handleStakeVlt = () => {
    const amt = Math.max(0, Number(stakeAmt) || 0)
    if (amt <= 0 || amt > wallet.vlt) {
      setGovFeedback('Enter a VLT amount within your wallet balance.')
      return
    }
    setWallet((w) => ({ ...w, vlt: w.vlt - amt }))
    setVevlt((v) => ({ ...v, lockedVlt: v.lockedVlt + amt, lockDays: Math.max(v.lockDays, stakeDays) }))
    setGovFeedback(`Locked +${fmt(amt)} VLT for ${formatToposDuration(Number(vevltStats.nextTopos))} (${vevltStats.nextMult.toFixed(2)}× boost).`)
    logAction('Governance v3.2', 'Stake veVLT', `+${fmt(amt)} VLT locked (${vevltStats.nextMult.toFixed(2)}× cap)`, 'entry 16')
  }

  const handleClaimGovYield = () => {
    if (vevlt.pendingXel <= 0 && vevlt.pendingXusd <= 0) return
    const x = vevlt.pendingXel
    const u = vevlt.pendingXusd
    setWallet((w) => ({ ...w, xel: w.xel + x, xusd: w.xusd + u }))
    setVevlt((v) => ({ ...v, pendingXel: 0, pendingXusd: 0 }))
    setGovFeedback(`Claimed +${fmt(x, 3)} XEL & +${fmt(u, 2)} xUSD real yield from FeeRouter v1.2 (principal stays locked).`)
    logAction('Governance v3.2', 'Claim Real Yield', `+${fmt(x, 3)} XEL + ${fmt(u, 2)} xUSD`, 'entry 20')
  }

  const handleBurnXvlt = () => {
    const amt = Math.max(0, Number(burnXvltAmt) || 0)
    if (amt <= 0 || amt > wallet.xvlt) {
      setGovFeedback('Enter an XVLT amount within your sandbox balance.')
      return
    }
    setWallet((w) => ({ ...w, xvlt: w.xvlt - amt }))
    setVevlt((v) => ({ ...v, burnedXvlt: v.burnedXvlt + amt }))
    const estVlt = amt / 100
    setGovFeedback(`Burned ${fmt(amt)} XVLT on-chain → reserved ≈ ${fmt(estVlt, 2)} VLT claim (100:1 hard cap) unlocked post 2-week window.`)
    logAction('XVLTConverter v1.0', 'Burn XVLT', `${fmt(amt)} XVLT burned → ~${fmt(estVlt, 2)} VLT reserved`, 'entry 8')
  }

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault()
    const text = chatInput.trim()
    if (!text) return
    setChatMsgs((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        from: 'self',
        plaintext: text,
        cipherHex: `${fakeHex(12)}...${fakeHex(8)} (ChaCha20-Poly1305)`,
        topo: 12_480_125 + prev.length,
      },
    ])
    setChatInput('')
    requestAnimationFrame(() => {
      if (chatListRef.current) {
        chatListRef.current.scrollTop = chatListRef.current.scrollHeight
      }
    })
    logAction('VaultChat v2.1', 'Encrypted Message', 'X25519 + ChaCha20-Poly1305 dead-drop anchored on-chain', 'chat.send')
  }

  const portfolioUsd =
    wallet.xel * xelPrice +
    wallet.xusd +
    wallet.dai +
    vault.collateralXel * xelPrice -
    vault.debtXusd +
    sp.depositedXusd +
    sp.claimableXel * xelPrice

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <CoreWalletModal />

      {/* ── Dedicated Unified Mainnet App Topbar ── */}
      <header className="sticky top-0 z-40 border-b border-border bg-[#07090c]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          {/* Row 1: Brand + Preview Badge + Oracle Stress Controls + Wallet */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-border/70">
            <div className="flex items-center gap-3">
              <a href="/" className="flex items-center gap-2.5 group">
                <div className="w-8 h-8 rounded-[3px] overflow-hidden ring-1 ring-foreground/20 group-hover:ring-vault/60 bg-black shrink-0">
                  <img
                    src="/images/xelisvault-logo.png"
                    alt="XELIS Vault official Φ logo"
                    width={32}
                    height={32}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="leading-none">
                  <div className="font-display font-semibold text-base tracking-tight text-foreground">
                    XELIS<span className="text-vault font-normal">Vault</span>{' '}
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-vlt ml-1">
                      Core v20.2
                    </span>
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground mt-0.5">
                    Unlisted Mainnet App Preview · Sandbox Interactive
                  </div>
                </div>
              </a>
            </div>

            {/* Live Simulated Oracle Price Switcher */}
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <div className="flex items-center gap-2 border border-border bg-ink px-3 py-1.5">
                <span className={`size-2 rounded-full ${circuitBreaker ? 'bg-destructive' : 'bg-vault'}`} aria-hidden="true" />
                <span className="text-muted-foreground">Oracle XEL</span>
                <span className="font-semibold text-foreground tabular-nums">${xelPrice.toFixed(2)}</span>
                {circuitBreaker && (
                  <span className="text-[10px] uppercase text-destructive font-semibold">CB PAUSED</span>
                )}
              </div>

              <div className="inline-flex border border-border bg-ink" role="group" aria-label="Simulate XEL oracle price shock">
                <button
                  type="button"
                  onClick={() => applyPriceScenario(1.32, true, '−45% Flash Crash')}
                  className="px-2.5 py-1.5 text-[10px] uppercase text-destructive hover:bg-destructive/15 transition-colors"
                  title="Simulate a −45% crash triggering V7 Circuit Breaker"
                >
                  −45% Crash
                </button>
                <button
                  type="button"
                  onClick={() => applyPriceScenario(2.4, false, 'Nominal $2.40')}
                  className="px-2.5 py-1.5 text-[10px] uppercase border-x border-border text-foreground hover:bg-card transition-colors"
                >
                  $2.40
                </button>
                <button
                  type="button"
                  onClick={() => applyPriceScenario(4.8, false, '+100% Rally')}
                  className="px-2.5 py-1.5 text-[10px] uppercase text-vault hover:bg-vault/15 transition-colors"
                >
                  +100%
                </button>
              </div>

              <button
                type="button"
                onClick={resetSandbox}
                title="Reset interactive sandbox balances"
                className="inline-flex h-8 items-center gap-1.5 border border-border bg-ink px-2.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground hover:border-foreground/30"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>

              <button
                type="button"
                onClick={() => openModal('testnet')}
                className="btn-maison-primary inline-flex h-8 items-center gap-1.5 rounded-[2px] px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                {walletConnected && address ? `${address.slice(0, 8)}…${address.slice(-4)}` : 'Connect Wallet'}
              </button>
            </div>
          </div>

          {/* Row 2: Live Sandbox Portfolio Strip */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5 font-mono text-[11px]">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums">
              <span className="text-muted-foreground">
                Sandbox Net: <strong className="text-foreground">${fmt(portfolioUsd, 0)}</strong>
              </span>
              <span>
                <span className="text-muted-foreground">XEL </span>
                <strong className="text-foreground">{fmt(wallet.xel, 2)}</strong>
              </span>
              <span>
                <span className="text-muted-foreground">xUSD </span>
                <strong className="text-xusd">{fmt(wallet.xusd, 2)}</strong>
              </span>
              <span>
                <span className="text-muted-foreground">DAI </span>
                <strong className="text-foreground">{fmt(wallet.dai, 0)}</strong>
              </span>
              <span>
                <span className="text-muted-foreground">VLT </span>
                <strong className="text-vlt">{fmt(wallet.vlt, 0)}</strong>
              </span>
              <span>
                <span className="text-muted-foreground">XVLT </span>
                <strong className="text-vault">{fmt(wallet.xvlt, 0)}</strong>
              </span>
            </div>

            <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <span className="text-vault">All actions live in sandbox</span>
              <span>·</span>
              <a href="/solvency" className="hover:text-vault transition-colors">Solvency</a>
              <a href="/governance" className="hover:text-vlt transition-colors">Full Gov</a>
              <a href="/convert" className="hover:text-xusd transition-colors">Converter</a>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main Interactive Cockpit ── */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6 sm:py-8">
        {/* Global Circuit Breaker Alert */}
        {circuitBreaker && (
          <div
            role="alert"
            className="mb-6 border border-destructive/55 bg-destructive/12 px-5 py-4 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <div className="font-mono uppercase tracking-[0.14em] text-destructive font-semibold">
                  V7 Autonomous Circuit Breaker Active (<code className="font-mono">bpz = true</code>)
                </div>
                <p className="mt-1 text-foreground/90">
                  StakedOracle v3.2 detected a −45% single-round price shock and emitted a V7 event to VaultEngine v5.3:
                  new xUSD minting is paused automatically while repayments, collateral top-ups, Stability Pool exits, and
                  PSM 1:1 exits remain 100% open.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => applyPriceScenario(2.4, false, 'Gov Reset Circuit Breaker')}
              className="btn-maison-ink inline-flex h-9 items-center gap-1.5 px-4 text-[11px] font-mono uppercase tracking-[0.12em] border-vault/50 text-vault shrink-0"
            >
              Simulate Gov CB Reset
            </button>
          </div>
        )}

        {/* Accessible 6-Module Tab Bar */}
        <div
          role="tablist"
          aria-label="XelisVault Core v20.2 Mainnet Modules"
          className="xv-tablist border-b border-border mb-7"
        >
          {MODULES.map((m, idx) => {
            const selected = activeMod === m.id
            const colorCls =
              m.accent === 'xusd'
                ? 'text-xusd'
                : m.accent === 'vlt'
                  ? 'text-vlt'
                  : 'text-vault'
            return (
              <button
                key={m.id}
                ref={(el) => {
                  tabRefs.current[idx] = el
                }}
                id={`mp-tab-${m.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => switchMod(m.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`px-4 sm:px-5 py-3.5 text-left transition-colors ${
                  selected ? colorCls : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] font-semibold">
                  {m.code} · {m.short}
                </div>
                <div className="font-mono text-[9px] text-muted-foreground mt-0.5 hidden sm:block">
                  {m.contract}
                </div>
              </button>
            )
          })}
        </div>

        {/* Workspace Grid: Active Module + Right Live Telemetry Rail */}
        <div className="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
          {/* ══════════════ LEFT: ACTIVE MODULE WORKSPACE ══════════════ */}
          <div className="min-w-0">
            {/* ── MODULE 01: xUSD VAULT (CDP) ── */}
            <section role="tabpanel" aria-labelledby="mp-tab-vault" hidden={activeMod !== 'vault'} className="space-y-6">
              {/* Vault Health Banner */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 border border-border divide-y sm:divide-y-0 sm:divide-x divide-border bg-card/75">
                <div className="p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Collateral Locked
                  </div>
                  <div className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
                    {fmt(vault.collateralXel, 0)} <span className="text-sm font-mono text-muted-foreground">XEL</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                    ≈ ${fmt(vaultStats.collUsd, 0)} USD
                  </div>
                </div>

                <div className="p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    xUSD Debt Minted
                  </div>
                  <div className="mt-2 font-display text-3xl font-semibold text-xusd tabular-nums">
                    {fmt(vault.debtXusd, 0)} <span className="text-sm font-mono text-muted-foreground">xUSD</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                    2.0% APR stability fee
                  </div>
                </div>

                <div className="p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Collateral Ratio
                  </div>
                  <div
                    className={`mt-2 font-display text-3xl font-semibold tabular-nums ${
                      vaultStats.status === 'liquidatable'
                        ? 'text-destructive'
                        : vaultStats.status === 'caution'
                          ? 'text-vlt'
                          : 'text-vault'
                    }`}
                  >
                    {isFinite(vaultStats.crPct) ? `${vaultStats.crPct.toFixed(1)}%` : '∞'}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {vaultStats.status === 'liquidatable'
                      ? 'BELOW 150% LCR!'
                      : vaultStats.status === 'caution'
                        ? 'Watch · < 201% safe'
                        : 'Healthy · ≥ 201% safe'}
                  </div>
                </div>

                <div className="p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Liquidation Price
                  </div>
                  <div className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
                    ${vaultStats.liqPrice.toFixed(2)}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                    Safe borrow left: ${fmt(vaultStats.availableMint, 0)}
                  </div>
                </div>
              </div>

              {/* Health Meter */}
              <div className="border border-border bg-ink/80 p-5">
                <div className="flex items-center justify-between font-mono text-[11px] mb-2">
                  <span className="uppercase tracking-[0.14em] text-muted-foreground">
                    VaultEngine v5.3 Collateral Health Gauge
                  </span>
                  <span className="text-foreground tabular-nums">
                    MCR 200% · Safe 201% · LCR 150% · Recovery 220%
                  </span>
                </div>
                <div className="h-2.5 bg-background border border-border overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      vaultStats.status === 'liquidatable'
                        ? 'bg-destructive'
                        : vaultStats.status === 'caution'
                          ? 'bg-vlt'
                          : 'bg-vault'
                    }`}
                    style={{ width: `${Math.min(100, isFinite(vaultStats.crPct) ? (vaultStats.crPct / 350) * 100 : 100)}%` }}
                  />
                </div>
              </div>

              {/* Interactive Vault Actions */}
              <div className="border border-border bg-card/75 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    <img
                      src="/images/xusd-logo.jpg"
                      alt="xUSD mark"
                      width={32}
                      height={32}
                      className="w-8 h-8 rounded-[3px] ring-1 ring-xusd/45 bg-black"
                    />
                    <div>
                      <h1 className="font-display text-xl font-semibold text-foreground">
                        Manage Your xUSD Vault
                      </h1>
                      <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        VaultEngine v5.3.0 · Native Encrypted xUSD Minting
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex border border-border bg-ink font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => { setVaultTab('mint'); setVaultFeedback(null) }}
                      className={`px-4 py-2 uppercase tracking-[0.12em] ${
                        vaultTab === 'mint' ? 'bg-vault/15 text-vault' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Deposit &amp; Mint
                    </button>
                    <button
                      type="button"
                      onClick={() => { setVaultTab('repay'); setVaultFeedback(null) }}
                      className={`px-4 py-2 uppercase tracking-[0.12em] border-l border-border ${
                        vaultTab === 'repay' ? 'bg-xusd/15 text-xusd' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Repay &amp; Withdraw
                    </button>
                  </div>
                </div>

                {vaultTab === 'mint' ? (
                  <form onSubmit={handleVaultMint} className="mt-6 grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="mp-add-xel" className="block text-sm font-medium text-foreground mb-1.5">
                        Add XEL Collateral
                      </label>
                      <input
                        id="mp-add-xel"
                        type="number"
                        min={0}
                        step={50}
                        value={vaultAddXel}
                        onChange={(e) => setVaultAddXel(e.target.value)}
                        className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-vault"
                      />
                      <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        Wallet: {fmt(wallet.xel, 2)} XEL
                      </div>
                    </div>

                    <div>
                      <label htmlFor="mp-borrow-xusd" className="block text-sm font-medium text-foreground mb-1.5">
                        Mint xUSD (Safe ≥ 201% CR)
                      </label>
                      <input
                        id="mp-borrow-xusd"
                        type="number"
                        min={0}
                        step={50}
                        value={vaultBorrowXusd}
                        onChange={(e) => setVaultBorrowXusd(e.target.value)}
                        className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-xusd"
                      />
                      <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        Safe headroom: ${fmt(vaultStats.availableMint, 0)} xUSD
                      </div>
                    </div>

                    <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        className="btn-maison-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
                      >
                        <Zap className="w-4 h-4" aria-hidden="true" />
                        Deposit XEL &amp; Mint xUSD (Sandbox)
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleVaultRepay} className="mt-6 grid sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="mp-repay-xusd" className="block text-sm font-medium text-foreground mb-1.5">
                        Repay xUSD Debt
                      </label>
                      <input
                        id="mp-repay-xusd"
                        type="number"
                        min={0}
                        step={50}
                        value={vaultRepayXusd}
                        onChange={(e) => setVaultRepayXusd(e.target.value)}
                        className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-xusd"
                      />
                      <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        Wallet: {fmt(wallet.xusd, 2)} xUSD · Debt: {fmt(vault.debtXusd, 0)} xUSD
                      </div>
                    </div>

                    <div>
                      <label htmlFor="mp-wd-xel" className="block text-sm font-medium text-foreground mb-1.5">
                        Withdraw XEL Collateral
                      </label>
                      <input
                        id="mp-wd-xel"
                        type="number"
                        min={0}
                        step={50}
                        value={vaultWithdrawXel}
                        onChange={(e) => setVaultWithdrawXel(e.target.value)}
                        className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-vault"
                      />
                      <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        Vault Collateral: {fmt(vault.collateralXel, 0)} XEL
                      </div>
                    </div>

                    <div className="sm:col-span-2 pt-1">
                      <button
                        type="submit"
                        className="btn-maison-ink inline-flex min-h-12 w-full items-center justify-center gap-2 border-xusd/50 hover:border-xusd px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
                      >
                        Repay xUSD &amp; Withdraw XEL (Sandbox)
                      </button>
                    </div>
                  </form>
                )}

                {vaultFeedback && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`mt-5 border p-3.5 text-xs font-mono ${
                      vaultFeedback.tone === 'ok'
                        ? 'border-vault/45 bg-vault/10 text-vault'
                        : 'border-destructive/50 bg-destructive/10 text-destructive'
                    }`}
                  >
                    {vaultFeedback.msg}
                  </div>
                )}
              </div>
            </section>

            {/* ── MODULE 02: 1-CLICK SWAP & PSM ── */}
            <section role="tabpanel" aria-labelledby="mp-tab-swap" hidden={activeMod !== 'swap'} className="grid lg:grid-cols-[1.08fr_0.92fr] gap-6">
              <form onSubmit={handleSwap} className="border border-border bg-card/75 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                      Track 01 · Everyday Users (Zero Liquidation Risk)
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                      1-Click xUSD Swap &amp; PSM
                    </h2>
                  </div>
                  <div className="inline-flex border border-border bg-ink font-mono text-[10px] uppercase">
                    <button
                      type="button"
                      onClick={() => setSwapVenue('dex')}
                      className={`px-3 py-1.5 ${swapVenue === 'dex' ? 'bg-xusd/15 text-xusd' : 'text-muted-foreground'}`}
                    >
                      LaunchDEX v2
                    </button>
                    <button
                      type="button"
                      onClick={() => setSwapVenue('psm')}
                      className={`px-3 py-1.5 border-l border-border ${swapVenue === 'psm' ? 'bg-xusd/15 text-xusd' : 'text-muted-foreground'}`}
                    >
                      PSM v1.1 (1:1)
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <label htmlFor="mp-swap-in" className="text-sm font-medium text-foreground">
                      Pay ({swapQuote.inAsset})
                    </label>
                    <button
                      type="button"
                      onClick={() => setSwapDir((d) => (d === 'in' ? 'out' : 'in'))}
                      className="inline-flex items-center gap-1 font-mono text-xs text-xusd hover:underline"
                    >
                      <ArrowDownUp className="w-3.5 h-3.5" aria-hidden="true" /> Flip
                    </button>
                  </div>
                  <input
                    id="mp-swap-in"
                    type="number"
                    min={0}
                    step={25}
                    value={swapAmt}
                    onChange={(e) => setSwapAmt(e.target.value)}
                    className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-xusd"
                  />
                </div>

                <div className="border border-xusd/35 bg-xusd/8 p-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-xusd">
                    Estimated Output ({swapQuote.outAsset})
                  </div>
                  <div className="mt-1.5 font-display text-3xl font-semibold text-foreground tabular-nums">
                    {fmt(swapQuote.out, 3)}{' '}
                    <span className="text-base font-mono text-xusd">{swapQuote.outAsset}</span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {swapQuote.rate} · Fee {fmt(swapQuote.fee, 3)} {swapQuote.feeAsset}
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
                >
                  Execute {swapVenue === 'dex' ? 'LaunchDEX v2 Swap' : 'PSM 1:1 Swap'} (Sandbox)
                </button>

                {swapFeedback && (
                  <p role="status" aria-live="polite" className="border border-xusd/40 bg-xusd/10 p-3 font-mono text-xs text-xusd">
                    {swapFeedback}
                  </p>
                )}
              </form>

              <div className="space-y-5">
                <div className="border border-border bg-ink/80 p-6">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                    PegStabilityModule v1.1 Live Cap
                  </div>
                  <div className="mt-3 flex items-baseline justify-between font-mono text-xs">
                    <span className="text-muted-foreground">PSM Supply Minted</span>
                    <span className="text-foreground font-semibold tabular-nums">
                      {fmt(psmUsed, 0)} / {fmt(psmCap, 0)} xUSD
                    </span>
                  </div>
                  <div className="mt-2 h-2 bg-background border border-border overflow-hidden">
                    <div className="h-full bg-xusd transition-all" style={{ width: `${Math.min(100, (psmUsed / psmCap) * 100)}%` }} />
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
                    Dual debt ceiling (per-asset + VaultEngine cap) guarantees 1:1 decentralized reserve backing while
                    keeping <strong className="text-foreground">PSM exits ungated even if paused</strong>.
                  </p>
                </div>

                <div className="border border-border bg-card/60 p-6 text-xs text-muted-foreground space-y-2 leading-relaxed">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-vault">
                    Why Users Love This UX
                  </div>
                  <p>
                    No collateral ratio to babysit: swap <strong className="text-foreground">XEL → xUSD</strong> or{' '}
                    <strong className="text-foreground">DAI → xUSD</strong> in one transaction, hold confidential
                    Twisted ElGamal dollars natively in Genesix, or jump straight to Tab 04 to mix xUSD.
                  </p>
                </div>
              </div>
            </section>

            {/* ── MODULE 03: STABILITY POOL & BTREESTORE REDEEM ── */}
            <section role="tabpanel" aria-labelledby="mp-tab-stability" hidden={activeMod !== 'stability'} className="grid lg:grid-cols-2 gap-6">
              <div className="min-w-0 border border-border bg-card/75 p-5 sm:p-6 space-y-5">
                <div className="pb-4 border-b border-border">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                    Liquidation Defense · 25% FeeRouter Yield
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                    xUSD Stability Pool
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                  <div className="min-w-0 border border-border bg-ink/80 p-4">
                    <div className="text-[10px] uppercase text-muted-foreground">Your SP Deposit</div>
                    <div className="mt-1 font-display text-2xl font-semibold text-xusd tabular-nums">
                      {fmt(sp.depositedXusd, 0)} xUSD
                    </div>
                  </div>
                  <div className="min-w-0 border border-border bg-ink/80 p-4">
                    <div className="text-[10px] uppercase text-muted-foreground">Claimable Gains</div>
                    <div className="mt-1 font-display text-xl font-semibold text-vault tabular-nums">
                      +{fmt(sp.claimableXel, 2)} XEL
                    </div>
                    <div className="text-[10px] text-xusd tabular-nums">+{fmt(sp.claimableFeeXusd, 2)} xUSD yield</div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    aria-label="xUSD amount to deposit in Stability Pool"
                    type="number"
                    min={0}
                    step={100}
                    value={spDepositAmt}
                    onChange={(e) => setSpDepositAmt(e.target.value)}
                    className="xv-input min-w-0 w-full sm:flex-1 border border-border bg-ink px-3.5 font-mono text-foreground focus:border-xusd"
                  />
                  <button
                    type="button"
                    onClick={handleSpDeposit}
                    className="btn-maison-primary inline-flex min-h-12 shrink-0 items-center justify-center px-5 rounded-[2px] text-xs font-mono uppercase tracking-[0.12em] font-semibold"
                  >
                    Deposit xUSD
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleSimLiquidation}
                    className="btn-maison-ink inline-flex min-h-11 items-center justify-center gap-1.5 border-vlt/50 text-vlt px-3 text-[11px] font-mono uppercase tracking-[0.12em]"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Trigger Liquidation (+10%)
                  </button>
                  <button
                    type="button"
                    onClick={handleClaimSp}
                    disabled={sp.claimableXel <= 0 && sp.claimableFeeXusd <= 0}
                    className="btn-maison-ink inline-flex min-h-11 items-center justify-center gap-1.5 border-vault/50 text-vault px-3 text-[11px] font-mono uppercase tracking-[0.12em] disabled:opacity-40"
                  >
                    Claim XEL + xUSD Gains
                  </button>
                </div>

                {spPoolFeedback && (
                  <p role="status" aria-live="polite" className="border border-vault/40 bg-vault/10 p-3 font-mono text-xs text-vault">
                    {spPoolFeedback}
                  </p>
                )}
              </div>

              <div className="min-w-0 border border-border bg-card/75 p-5 sm:p-6 space-y-5">
                <div className="pb-4 border-b border-border">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                    XELIS 1.26 BTreeStore Ordered Redemption
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                    $1.00 Hard Peg Redemption Floor
                  </h2>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  If xUSD ever dips below $1.00 on DEXs, anyone can redeem <strong className="text-foreground">1 xUSD</strong>{' '}
                  directly against <code className="font-mono text-foreground">VaultEngine v5.3</code> for{' '}
                  <strong className="text-foreground">$1.00 of native XEL</strong> (minus 0.50% base fee), targeting the
                  riskiest vaults first via native XELIS 1.26 <code className="font-mono text-vault">BTreeStore</code>.
                </p>

                <div>
                  <label htmlFor="mp-redeem-xusd" className="block text-sm font-medium text-foreground mb-1.5">
                    Redeem xUSD for Native XEL
                  </label>
                  <input
                    id="mp-redeem-xusd"
                    type="number"
                    min={0}
                    step={50}
                    value={redeemAmt}
                    onChange={(e) => setRedeemAmt(e.target.value)}
                    className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-xusd"
                  />
                  <div className="mt-2 font-mono text-xs text-vault tabular-nums">
                    Estimated Receive: {fmt(((Math.max(0, Number(redeemAmt) || 0) * 0.995) / xelPrice), 3)} XEL at ${xelPrice.toFixed(2)}/XEL
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRedeem}
                  className="btn-maison-ink inline-flex min-h-12 w-full items-center justify-center gap-2 border-xusd/50 hover:border-xusd px-5 text-xs font-mono uppercase tracking-[0.14em]"
                >
                  Redeem xUSD at $1.00 Floor (Sandbox)
                </button>

                {redeemFeedback && (
                  <p role="status" aria-live="polite" className="border border-xusd/40 bg-xusd/10 p-3 font-mono text-xs text-xusd">
                    {redeemFeedback}
                  </p>
                )}
              </div>
            </section>

            {/* ── MODULE 04: xUSD PRIVACY POOLS (PrivacyMixerAsset v1.0) ── */}
            <section role="tabpanel" aria-labelledby="mp-tab-privacy" hidden={activeMod !== 'privacy'} className="grid lg:grid-cols-[1fr_1fr] gap-6">
              <div className="border border-border bg-card/75 p-6 space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                      PrivacyMixerAsset v1.0 · Zero Cross-Calls
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                      Shield xUSD into Fixed Pools
                    </h2>
                  </div>
                  <Layers className="w-5 h-5 text-xusd" aria-hidden="true" />
                </div>

                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-2">
                    Select Fixed xUSD Denomination
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {([10, 100, 1000, 10000] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setMixDenom(d)}
                        className={`border py-3 font-mono text-xs font-semibold tabular-nums transition-colors ${
                          mixDenom === d
                            ? 'border-xusd bg-xusd/15 text-xusd'
                            : 'border-border bg-ink text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {d.toLocaleString('en-US')} xUSD
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-xs mb-1.5">
                    <label htmlFor="mp-ring" className="text-muted-foreground">
                      Ristretto255 DLEQ Ring Size (k)
                    </label>
                    <span className="text-xusd font-semibold">k = {mixRing} decoys</span>
                  </div>
                  <input
                    id="mp-ring"
                    type="range"
                    min={4}
                    max={32}
                    step={4}
                    value={mixRing}
                    onChange={(e) => setMixRing(Number(e.target.value))}
                    className="w-full accent-xusd cursor-pointer h-8"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleMixDeposit}
                  className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
                >
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                  Shield {mixDenom.toLocaleString('en-US')} xUSD &amp; Mint Private Note
                </button>

                {mixFeedback && (
                  <p role="status" aria-live="polite" className="border border-xusd/45 bg-xusd/10 p-3 font-mono text-xs text-xusd">
                    {mixFeedback}
                  </p>
                )}
              </div>

              <div className="border border-border bg-ink/80 p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <h3 className="font-display text-xl font-semibold text-foreground">
                    Your Encrypted xUSD Notes ({notes.filter((n) => n.status === 'unspent').length} active)
                  </h3>
                  <span className="font-mono text-[10px] uppercase text-xusd">Merlin v3</span>
                </div>

                <div className="space-y-3">
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="border border-border bg-card/70 p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs"
                    >
                      <div>
                        <div className="text-foreground font-semibold">
                          {n.denom.toLocaleString('en-US')} xUSD · k={n.ringSize}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">{n.secretPreview}</div>
                      </div>
                      {n.status === 'unspent' ? (
                        <button
                          type="button"
                          onClick={() => handleMixWithdraw(n.id)}
                          className="border border-vault/50 bg-vault/12 px-3 py-1.5 text-[10px] uppercase text-vault hover:bg-vault hover:text-primary-foreground"
                        >
                          Withdraw Anonymously
                        </button>
                      ) : (
                        <span className="text-[10px] uppercase text-muted-foreground">Spent (Key Image Recorded)</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ── MODULE 05: veVLT, REAL YIELD & XVLT CONVERTER ── */}
            <section role="tabpanel" aria-labelledby="mp-tab-vevlt" hidden={activeMod !== 'vevlt'} className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                {/* veVLT Stake & Real Yield */}
                <div className="border border-border bg-card/75 p-6 space-y-5">
                  <div className="flex items-center justify-between pb-4 border-b border-border">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                        Governance v3.2.0 · FeeRouter v1.2.0
                      </div>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                        veVLT Lock &amp; Real Yield
                      </h2>
                    </div>
                    <Lock className="w-5 h-5 text-vlt" aria-hidden="true" />
                  </div>

                  <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                    <div className="border border-vlt/35 bg-vlt/8 p-3.5">
                      <div className="text-[10px] uppercase text-muted-foreground">Locked VLT</div>
                      <div className="mt-1 font-display text-2xl font-semibold text-vlt tabular-nums">
                        {fmt(vevlt.lockedVlt, 0)}
                      </div>
                      <div className="text-[10px] text-foreground mt-0.5">
                        {fmt(vevltStats.currentVp, 0)} VP ({vevltStats.currentMult.toFixed(2)}× cap)
                      </div>
                    </div>
                    <div className="border border-vault/35 bg-vault/8 p-3.5">
                      <div className="text-[10px] uppercase text-muted-foreground">Claimable Yield</div>
                      <div className="mt-1 font-display text-xl font-semibold text-vault tabular-nums">
                        +{fmt(vevlt.pendingXel, 2)} XEL
                      </div>
                      <div className="text-[10px] text-xusd tabular-nums">+{fmt(vevlt.pendingXusd, 2)} xUSD</div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="mp-stake-vlt" className="block text-xs font-mono uppercase text-muted-foreground mb-1">
                        Lock More VLT
                      </label>
                      <input
                        id="mp-stake-vlt"
                        type="number"
                        min={0}
                        step={1000}
                        value={stakeAmt}
                        onChange={(e) => setStakeAmt(e.target.value)}
                        className="xv-input w-full border border-border bg-ink px-3.5 font-mono text-foreground focus:border-vlt"
                      />
                    </div>
                    <div>
                      <label htmlFor="mp-stake-days" className="block text-xs font-mono uppercase text-muted-foreground mb-1">
                        Duration (7–36,500d)
                      </label>
                      <input
                        id="mp-stake-days"
                        type="number"
                        min={7}
                        max={36500}
                        value={stakeDays}
                        onChange={(e) => setStakeDays(Math.max(7, Math.min(36500, Number(e.target.value) || 7)))}
                        className="xv-input w-full border border-border bg-ink px-3.5 font-mono text-foreground focus:border-vlt"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleStakeVlt}
                      className="btn-maison-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[2px] px-4 text-xs font-mono uppercase tracking-[0.12em] font-semibold"
                    >
                      Lock VLT ({vevltStats.nextMult.toFixed(2)}×)
                    </button>
                    <button
                      type="button"
                      onClick={handleClaimGovYield}
                      disabled={vevlt.pendingXel <= 0 && vevlt.pendingXusd <= 0}
                      className="btn-maison-ink inline-flex min-h-11 items-center justify-center gap-1.5 border-vault/50 text-vault px-4 text-xs font-mono uppercase tracking-[0.12em] disabled:opacity-40"
                    >
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                      Claim XEL + xUSD
                    </button>
                  </div>
                </div>

                {/* XVLT Converter Quick Preview */}
                <div className="border border-border bg-card/75 p-6 space-y-5">
                  <div className="flex items-center justify-between pb-4 border-b border-border">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                        XVLTConverter v1.0.0 · 2-Week Window
                      </div>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                        Burn XVLT → Claim VLT
                      </h2>
                    </div>
                    <Flame className="w-5 h-5 text-vlt" aria-hidden="true" />
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Fixed <strong className="text-foreground">180,000 VLT pool</strong> (1.8% of supply). Burn legacy
                    XVLT during the 2-week deposit window to reserve your pro-rata VLT claim (hard anti-snipe cap 100
                    XVLT = 1 VLT).
                  </p>

                  <div>
                    <label htmlFor="mp-burn-xvlt" className="block text-xs font-mono uppercase text-muted-foreground mb-1">
                      Burn Legacy XVLT (Balance: {fmt(wallet.xvlt, 0)})
                    </label>
                    <input
                      id="mp-burn-xvlt"
                      type="number"
                      min={0}
                      step={5000}
                      value={burnXvltAmt}
                      onChange={(e) => setBurnXvltAmt(e.target.value)}
                      className="xv-input w-full border border-border bg-ink px-3.5 font-mono text-foreground focus:border-vlt"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs border border-border bg-ink/70 p-3.5">
                    <span className="text-muted-foreground">Your Burned XVLT:</span>
                    <span className="text-vlt font-semibold tabular-nums">
                      {fmt(vevlt.burnedXvlt, 0)} XVLT (≈ {fmt(vevlt.burnedXvlt / 100, 1)} VLT claim)
                    </span>
                  </div>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={handleBurnXvlt}
                      className="btn-maison-ink inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 border-vlt/50 text-vlt px-4 text-xs font-mono uppercase tracking-[0.12em]"
                    >
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      Simulate Burn XVLT
                    </button>
                    <a
                      href="/convert"
                      className="btn-maison-ink inline-flex min-h-11 items-center justify-center gap-1 px-4 text-xs font-mono uppercase"
                    >
                      Full Page <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>

              {govFeedback && (
                <p role="status" aria-live="polite" className="border border-vlt/45 bg-vlt/10 p-3.5 font-mono text-xs text-vlt">
                  {govFeedback}
                </p>
              )}

              {/* Compact 10M Genesis Custody Summary */}
              <div className="border border-border bg-ink/75 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    10,000,000 VLT Genesis · Dual MultiSig Custody &amp; 10y Founder Lock
                  </div>
                  <a href="/governance?tab=genesis" className="font-mono text-[11px] text-vault hover:underline">
                    Full Ledger →
                  </a>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-[11px]">
                  {GENESIS_ALLOCATION.map((g) => (
                    <div key={g.id} className="border border-border/80 bg-card/50 p-3">
                      <div className="text-foreground font-semibold truncate">{g.label}</div>
                      <div className="text-vlt tabular-nums mt-0.5">
                        {g.amountVlt.toLocaleString('en-US')} ({g.pct}%)
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate mt-0.5">{g.custody}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ── MODULE 06: STAKEDORACLE & VAULTCHAT ── */}
            <section role="tabpanel" aria-labelledby="mp-tab-oracle-chat" hidden={activeMod !== 'oracle-chat'} className="grid lg:grid-cols-2 gap-6">
              {/* StakedOracle v3.2 */}
              <div className="min-w-0 border border-border bg-card/75 p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                      StakedOracle v3.2.0 · Native SHA-256 Commit-Reveal
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                      Decentralized XEL/USD Consensus
                    </h2>
                  </div>
                  <Radio className="w-5 h-5 text-vault shrink-0" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                  <div className="min-w-0 border border-border bg-ink/80 p-3.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Spot Median</div>
                    <div className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">
                      ${xelPrice.toFixed(2)}
                    </div>
                  </div>
                  <div className="min-w-0 border border-border bg-ink/80 p-3.5">
                    <div className="text-[10px] uppercase text-muted-foreground">TWAP Window</div>
                    <div className="mt-1 font-display text-2xl font-semibold text-vault tabular-nums">
                      ${(xelPrice * 0.994).toFixed(2)}
                    </div>
                  </div>
                  <div className="min-w-0 border border-border bg-ink/80 p-3.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Breaker V7</div>
                    <div className={`mt-1 font-display text-xl font-semibold ${circuitBreaker ? 'text-destructive' : 'text-vault'}`}>
                      {circuitBreaker ? 'TRIPPED' : 'ARMED'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 font-mono text-[11px]">
                  {[
                    { name: 'Reporter #1 (Geneva)', px: xelPrice * 0.998, stake: '25,000 VLT', status: 'Revealed' },
                    { name: 'Reporter #2 (Tokyo)', px: xelPrice * 1.001, stake: '20,000 VLT', status: 'Revealed' },
                    { name: 'Reporter #3 (Frankfurt)', px: xelPrice * 1.0, stake: '30,000 VLT', status: 'Median' },
                    { name: 'Reporter #4 (Outlier Test)', px: xelPrice * 1.18, stake: 'Slashed −5%', status: 'Trimmed' },
                  ].map((r) => (
                    <div key={r.name} className="border border-border/80 bg-ink/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-foreground">{r.name}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-muted-foreground">${r.px.toFixed(3)}</span>
                        <span className={r.status === 'Trimmed' ? 'text-destructive' : 'text-vault'}>{r.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* VaultChat v2.1 */}
              <div className="min-w-0 border border-border bg-card/75 p-5 sm:p-6 flex flex-col justify-between space-y-4">
                <div className="min-w-0">
                  <div className="flex items-center justify-between pb-4 border-b border-border">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                        VaultChat v2.1 · 800k VLT MultiSig Reserve
                      </div>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                        E2E Encrypted Dead-Drop
                      </h2>
                    </div>
                    <MessageSquareLock className="w-5 h-5 text-xusd shrink-0" aria-hidden="true" />
                  </div>

                  <div ref={chatListRef} className="mt-4 space-y-3 max-h-64 overflow-y-auto pr-1">
                    {chatMsgs.map((m) => (
                      <div
                        key={m.id}
                        className={`border p-3.5 text-xs ${
                          m.from === 'self'
                            ? 'border-vault/40 bg-vault/8 ml-3 sm:ml-6'
                            : 'border-border bg-ink/80 mr-3 sm:mr-6'
                        }`}
                      >
                        <div className="text-foreground leading-relaxed break-words">{m.plaintext}</div>
                        <div className="mt-2 font-mono text-[10px] text-muted-foreground flex flex-wrap justify-between gap-2">
                          <span className="truncate max-w-full">{m.cipherHex}</span>
                          <span className="tabular-nums">Topo #{m.topo.toLocaleString('en-US')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSendChat} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
                  <input
                    aria-label="Send encrypted preview message"
                    type="text"
                    placeholder="Encrypt a dead-drop message..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="xv-input min-w-0 w-full sm:flex-1 border border-border bg-ink px-3.5 text-sm text-foreground focus:border-xusd"
                  />
                  <button
                    type="submit"
                    aria-label="Send encrypted message"
                    className="btn-maison-primary inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-[2px] px-4 text-xs font-mono uppercase font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Send
                  </button>
                </form>
              </div>
            </section>
          </div>

          {/* ══════════════ RIGHT RAIL: LIVE SANDBOX ACTIVITY & STATUS ══════════════ */}
          <aside aria-label="Sandbox activity and protocol health" className="space-y-5">
            <div className="border border-border bg-ink/85 p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Mainnet Readiness Matrix
                </span>
                <span className="font-mono text-[10px] text-vault">263/263</span>
              </div>
              <ul className="mt-3.5 space-y-2.5 font-mono text-[11px]">
                {[
                  { label: 'VaultEngine v5.3 + Migration', ok: true },
                  { label: 'PegStabilityModule v1.1 (1:1)', ok: true },
                  { label: 'StakedOracle v3.2 + V7 CB', ok: true },
                  { label: 'Governance v3.2 (100y / 2×)', ok: true },
                  { label: 'FeeRouter v1.2 (1.5M V7 gas)', ok: true },
                  { label: 'XVLTConverter v1.0 (180k)', ok: true },
                  { label: 'PrivacyMixerAsset xUSD Pools', ok: true },
                ].map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{item.label}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-vault shrink-0" aria-hidden="true" />
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-border bg-card/70 p-5">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vlt pb-3 border-b border-border">
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                Live Sandbox Action Feed
              </div>
              <div className="mt-3.5 space-y-3">
                {activity.map((ev) => (
                  <div key={ev.id} className="border-b border-border/60 pb-2.5 last:border-b-0 last:pb-0 text-xs">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-vault uppercase tracking-[0.1em]">{ev.module}</span>
                      <span className="text-muted-foreground tabular-nums">{ev.time}</span>
                    </div>
                    <div className="mt-0.5 font-medium text-foreground">{ev.action}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground leading-snug">{ev.detail}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-vlt/35 bg-vlt/6 p-4 text-[11px] text-muted-foreground leading-relaxed">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-vlt mb-1">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                Unlisted Founder Preview
              </div>
              This route (<code className="font-mono text-foreground">/meridian-preview</code>) is blocked from search
              engines and excluded from public navigation, footer, and sitemap.
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
