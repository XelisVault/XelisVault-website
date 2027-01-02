'use client'

import { create } from 'zustand'
import type { PreviewToken } from './token-badge'
import { computeBoostBps } from '@/lib/xelis/core-v20'

export type PreviewSection =
  | 'portfolio'
  | 'vaults'
  | 'swap'
  | 'earn'
  | 'privacy'
  | 'governance'
  | 'oracle-chat'

export interface SandboxVault {
  id: number
  label: string
  collateralXel: number
  debtXusd: number
  createdAt: string
}

export interface SandboxNote {
  id: string
  denom: 10 | 100 | 1000 | 10000
  commitment: string
  ringSize: number
  createdAt: string
  status: 'unspent' | 'withdrawn'
}

export interface SandboxActivity {
  id: string
  time: string
  module: string
  title: string
  detail: string
  txHash: string
  tone: 'vault' | 'xusd' | 'vlt' | 'alert'
}

export interface SandboxChatThread {
  id: string
  name: string
  role: string
  address: string
  online: boolean
  messages: {
    id: string
    from: 'self' | 'peer'
    text: string
    cipher: string
    topo: number
    time: string
  }[]
}

export interface ToastNotice {
  id: number
  tone: 'ok' | 'err' | 'warn'
  title: string
  detail: string
}

function fakeHex(len = 16): string {
  const hex = '0123456789abcdef'
  let s = ''
  for (let i = 0; i < len; i++) s += hex[Math.floor(Math.random() * 16)]
  return s
}

function nowTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

const INITIAL_WALLET: Record<PreviewToken, number> = {
  XEL: 14_500,
  xUSD: 3_250,
  DAI: 4_000,
  VLT: 65_000,
  XVLT: 180_000,
}

const INITIAL_VAULTS: SandboxVault[] = [
  {
    id: 104,
    label: 'Core Treasury Vault',
    collateralXel: 4_200,
    debtXusd: 3_200,
    createdAt: 'Topo #12,410,208',
  },
  {
    id: 109,
    label: 'xUSD Liquidity Vault',
    collateralXel: 1_800,
    debtXusd: 1_850,
    createdAt: 'Topo #12,458,991',
  },
]

const INITIAL_NOTES: SandboxNote[] = [
  {
    id: 'note-1',
    denom: 100,
    commitment: 'xusd1:100:a8c4e190...7d3b91fe',
    ringSize: 16,
    createdAt: '14:12',
    status: 'unspent',
  },
  {
    id: 'note-2',
    denom: 1000,
    commitment: 'xusd1:1000:3f92bc04...11ea084c',
    ringSize: 32,
    createdAt: '15:40',
    status: 'unspent',
  },
]

const INITIAL_THREADS: SandboxChatThread[] = [
  {
    id: 'multisig',
    name: 'Core MultiSig (6/6)',
    role: 'Airdrop & VaultChat Custody',
    address: 'xel:ms6...8q9k2v',
    online: true,
    messages: [
      {
        id: 'c1',
        from: 'peer',
        text: '800,000 VLT Airdrop MultiSig (6 signers) + 800,000 VLT VaultChat Reserve ready for mainnet genesis.',
        cipher: '8a4f91e0c2b7e5a1...39d1a6f8 · ChaCha20-Poly1305',
        topo: 12_480_112,
        time: '16:04',
      },
      {
        id: 'c2',
        from: 'self',
        text: 'Confirmed. Founder 1.5M VLT goes straight into Governance v3.2 10-year lock (boost capped at 2.00x).',
        cipher: '3f7c08a91e54b10d...90bc4412 · ChaCha20-Poly1305',
        topo: 12_480_119,
        time: '16:06',
      },
    ],
  },
  {
    id: 'oracle',
    name: 'StakedOracle Desk',
    role: 'SHA-256 Commit-Reveal Reporters',
    address: 'xel:orc...4p2m9x',
    online: true,
    messages: [
      {
        id: 'o1',
        from: 'peer',
        text: 'Round #4,812 finalized: 5/5 commits revealed, outlier trimmed & slashed 5%, V7 breaker armed.',
        cipher: 'd91c77f023ab12e4...77aa201b · ChaCha20-Poly1305',
        topo: 12_480_204,
        time: '16:18',
      },
    ],
  },
  {
    id: 'private-peer',
    name: 'OTC Desk · Private',
    role: 'X25519 Dead-Drop Channel',
    address: 'xel:otc...9r7c1a',
    online: false,
    messages: [
      {
        id: 'p1',
        from: 'peer',
        text: 'Settlement received via PrivacyMixerAsset 1,000 xUSD pool. Zero metadata leaked.',
        cipher: '44bc091ea27d80f1...65fe9123 · ChaCha20-Poly1305',
        topo: 12_480_240,
        time: '16:25',
      },
    ],
  },
]

interface PreviewStore {
  section: PreviewSection
  hideBalances: boolean
  activityOpen: boolean
  xelPrice: number
  vltPrice: number
  circuitBreaker: boolean
  wallet: Record<PreviewToken, number>
  vaults: SandboxVault[]
  selectedVaultId: number
  sp: {
    depositedXusd: number
    claimableXel: number
    claimableFeeXusd: number
    poolTotalXusd: number
  }
  psmUsed: number
  psmCap: number
  notes: SandboxNote[]
  vevlt: {
    lockedVlt: number
    lockDays: number
    pendingXel: number
    pendingXusd: number
    burnedXvlt: number
  }
  threads: SandboxChatThread[]
  activeThreadId: string
  activity: SandboxActivity[]
  toast: ToastNotice | null

  setSection: (s: PreviewSection) => void
  toggleHideBalances: () => void
  setActivityOpen: (open: boolean) => void
  dismissToast: () => void
  setSelectedVaultId: (id: number) => void
  setActiveThreadId: (id: string) => void

  setOracleScenario: (price: number, tripCb: boolean, label: string) => void
  resetAll: () => void

  // Wallet actions
  sendPrivateTransfer: (token: PreviewToken, recipient: string, amount: number) => boolean

  // Multi-Vault actions
  openNewVault: (label: string, collXel: number, debtXusd: number) => boolean
  vaultDepositMint: (vaultId: number, addXel: number, mintXusd: number) => boolean
  vaultRepayWithdraw: (vaultId: number, repayXusd: number, wdXel: number) => boolean
  closeVault: (vaultId: number) => boolean

  // Swap & PSM
  executeSwap: (venue: 'dex' | 'psm', dir: 'in' | 'out', amount: number) => boolean

  // Stability Pool & BTreeStore Redeem
  depositSp: (amount: number) => boolean
  withdrawSp: (amount: number) => boolean
  triggerLiquidation: () => boolean
  harvestSp: () => boolean
  redeemXusd: (amount: number) => boolean

  // PrivacyMixerAsset
  shieldXusd: (denom: 10 | 100 | 1000 | 10000, ringSize: number) => boolean
  unshieldNote: (noteId: string) => boolean

  // veVLT & XVLT
  stakeVlt: (amount: number, lockDays: number) => boolean
  claimGovYield: () => boolean
  burnXvlt: (amount: number) => boolean

  // VaultChat
  sendChatMessage: (threadId: string, text: string) => void
}

function makeActivity(
  module: string,
  title: string,
  detail: string,
  tone: SandboxActivity['tone'],
): SandboxActivity {
  return {
    id: `${Date.now()}-${Math.random()}`,
    time: nowTime(),
    module,
    title,
    detail,
    txHash: fakeHex(64),
    tone,
  }
}

export const usePreviewStore = create<PreviewStore>((set, get) => {
  const push = (
    module: string,
    title: string,
    detail: string,
    tone: SandboxActivity['tone'],
    toastTone: ToastNotice['tone'] = 'ok',
  ) => {
    const item = makeActivity(module, title, detail, tone)
    set((s) => ({
      activity: [item, ...s.activity.slice(0, 19)],
      toast: { id: Date.now(), tone: toastTone, title, detail },
    }))
  }

  const notifyErr = (title: string, detail: string) => {
    set({ toast: { id: Date.now(), tone: 'err', title, detail } })
  }

  return {
    section: 'portfolio',
    hideBalances: false,
    activityOpen: false,
    xelPrice: 2.4,
    vltPrice: 1.45,
    circuitBreaker: false,
    wallet: { ...INITIAL_WALLET },
    vaults: INITIAL_VAULTS.map((v) => ({ ...v })),
    selectedVaultId: 104,
    sp: {
      depositedXusd: 2_200,
      claimableXel: 58.4,
      claimableFeeXusd: 24.6,
      poolTotalXusd: 540_000,
    },
    psmUsed: 34_200,
    psmCap: 100_000,
    notes: INITIAL_NOTES.map((n) => ({ ...n })),
    vevlt: {
      lockedVlt: 35_000,
      lockDays: 3650,
      pendingXel: 18.45,
      pendingXusd: 142.8,
      burnedXvlt: 0,
    },
    threads: INITIAL_THREADS.map((t) => ({ ...t, messages: [...t.messages] })),
    activeThreadId: 'multisig',
    activity: [
      makeActivity(
        'Core v20.2',
        'Mainnet Preview Loaded',
        'Multi-Vaults, LaunchDEX v2, PSM v1.1, xUSD Mixer, veVLT & VaultChat online in sandbox',
        'vault',
      ),
    ],
    toast: null,

    setSection: (section) => set({ section }),
    toggleHideBalances: () => set((s) => ({ hideBalances: !s.hideBalances })),
    setActivityOpen: (activityOpen) => set({ activityOpen }),
    dismissToast: () => set({ toast: null }),
    setSelectedVaultId: (selectedVaultId) => set({ selectedVaultId }),
    setActiveThreadId: (activeThreadId) => set({ activeThreadId }),

    setOracleScenario: (price, tripCb, label) => {
      set({ xelPrice: price, circuitBreaker: tripCb })
      push(
        'StakedOracle v3.2',
        label,
        tripCb
          ? `XEL/USD → $${price.toFixed(2)} · V7 Circuit Breaker TRIPPED (borrows auto-paused)`
          : `XEL/USD → $${price.toFixed(2)} · Feeds nominal`,
        tripCb ? 'alert' : 'vault',
        tripCb ? 'warn' : 'ok',
      )
    },

    resetAll: () => {
      set({
        xelPrice: 2.4,
        circuitBreaker: false,
        wallet: { ...INITIAL_WALLET },
        vaults: INITIAL_VAULTS.map((v) => ({ ...v })),
        selectedVaultId: 104,
        sp: { depositedXusd: 2_200, claimableXel: 58.4, claimableFeeXusd: 24.6, poolTotalXusd: 540_000 },
        psmUsed: 34_200,
        notes: INITIAL_NOTES.map((n) => ({ ...n })),
        vevlt: { lockedVlt: 35_000, lockDays: 3650, pendingXel: 18.45, pendingXusd: 142.8, burnedXvlt: 0 },
        threads: INITIAL_THREADS.map((t) => ({ ...t, messages: [...t.messages] })),
      })
      push('Sandbox', 'Workspace Reset', 'Restored clean Mainnet Core v20.2 sandbox balances', 'vault')
    },

    sendPrivateTransfer: (token, recipient, amount) => {
      const s = get()
      if (!recipient.trim().startsWith('xel:') || recipient.trim().length < 14) {
        notifyErr('Invalid XELIS Address', 'Mainnet confidential addresses start with xel:')
        return false
      }
      if (amount <= 0 || amount > s.wallet[token]) {
        notifyErr('Insufficient Balance', `Available: ${s.wallet[token].toLocaleString('en-US')} ${token}`)
        return false
      }
      set((st) => ({ wallet: { ...st.wallet, [token]: st.wallet[token] - amount } }))
      push(
        'Encrypted L1',
        `Sent ${amount.toLocaleString('en-US')} ${token}`,
        `Twisted ElGamal private transfer to ${recipient.slice(0, 12)}…`,
        'vault',
      )
      return true
    },

    openNewVault: (label, collXel, debtXusd) => {
      const s = get()
      if (debtXusd > 0 && s.circuitBreaker) {
        notifyErr('V7 Circuit Breaker Active', 'New xUSD minting is auto-paused until StakedOracle resets.')
        return false
      }
      if (collXel <= 0 || collXel > s.wallet.XEL) {
        notifyErr('Invalid Collateral', `Enter between 1 and ${s.wallet.XEL.toLocaleString('en-US')} XEL.`)
        return false
      }
      if (debtXusd > 0 && debtXusd < 50) {
        notifyErr('Minimum Debt Guard', 'Minimum borrow is 50 xUSD (dust DoS guard).')
        return false
      }
      const cr = debtXusd > 0 ? ((collXel * s.xelPrice) / debtXusd) * 100 : Infinity
      if (debtXusd > 0 && cr < 200) {
        notifyErr('Reverted undercol', `CR ${cr.toFixed(1)}% is below 200% MCR (≥ 201% recommended).`)
        return false
      }
      const nextId = Math.max(110, ...s.vaults.map((v) => v.id)) + 1
      const newVault: SandboxVault = {
        id: nextId,
        label: label.trim() || `Vault #${nextId}`,
        collateralXel: collXel,
        debtXusd,
        createdAt: `Topo #${(12_480_300 + nextId).toLocaleString('en-US')}`,
      }
      set((st) => ({
        wallet: { ...st.wallet, XEL: st.wallet.XEL - collXel, xUSD: st.wallet.xUSD + debtXusd },
        vaults: [newVault, ...st.vaults],
        selectedVaultId: nextId,
      }))
      push(
        'VaultEngine v5.3',
        `Opened ${newVault.label}`,
        `Locked ${collXel.toLocaleString('en-US')} XEL · Minted ${debtXusd.toLocaleString('en-US')} xUSD (${isFinite(cr) ? `${cr.toFixed(0)}% CR` : '0 Debt'})`,
        'vault',
      )
      return true
    },

    vaultDepositMint: (vaultId, addXel, mintXusd) => {
      const s = get()
      const target = s.vaults.find((v) => v.id === vaultId)
      if (!target) return false
      if (addXel <= 0 && mintXusd <= 0) {
        notifyErr('Nothing to Submit', 'Enter XEL to add or xUSD to mint.')
        return false
      }
      if (mintXusd > 0 && s.circuitBreaker) {
        notifyErr('V7 Circuit Breaker (bpz=true)', 'Borrowing is auto-paused until Governance resets StakedOracle.')
        return false
      }
      if (addXel > s.wallet.XEL) {
        notifyErr('Insufficient XEL', `Wallet has ${s.wallet.XEL.toLocaleString('en-US')} XEL available.`)
        return false
      }
      const nextColl = target.collateralXel + addXel
      const nextDebt = target.debtXusd + mintXusd
      const nextCr = nextDebt > 0 ? ((nextColl * s.xelPrice) / nextDebt) * 100 : Infinity
      if (nextDebt > 0 && nextCr < 200) {
        notifyErr('Reverted undercol', `Resulting CR (${nextCr.toFixed(1)}%) falls below 200% MCR.`)
        return false
      }
      set((st) => ({
        wallet: { ...st.wallet, XEL: st.wallet.XEL - addXel, xUSD: st.wallet.xUSD + mintXusd },
        vaults: st.vaults.map((v) =>
          v.id === vaultId ? { ...v, collateralXel: nextColl, debtXusd: nextDebt } : v,
        ),
      }))
      push(
        'VaultEngine v5.3',
        `${target.label} Updated`,
        `+${addXel.toLocaleString('en-US')} XEL · +${mintXusd.toLocaleString('en-US')} xUSD → ${isFinite(nextCr) ? `${nextCr.toFixed(1)}% CR` : '∞'}`,
        'vault',
        nextCr >= 200 && nextCr < 201 ? 'warn' : 'ok',
      )
      return true
    },

    vaultRepayWithdraw: (vaultId, repayXusd, wdXel) => {
      const s = get()
      const target = s.vaults.find((v) => v.id === vaultId)
      if (!target) return false
      const repay = Math.min(target.debtXusd, Math.max(0, repayXusd))
      const wd = Math.min(target.collateralXel, Math.max(0, wdXel))
      if (repay <= 0 && wd <= 0) {
        notifyErr('Nothing to Submit', 'Enter xUSD debt to repay or XEL to withdraw.')
        return false
      }
      if (repay > s.wallet.xUSD) {
        notifyErr('Insufficient xUSD', `Wallet has ${s.wallet.xUSD.toLocaleString('en-US')} xUSD available.`)
        return false
      }
      const nextColl = target.collateralXel - wd
      const nextDebt = target.debtXusd - repay
      const nextCr = nextDebt > 0 ? ((nextColl * s.xelPrice) / nextDebt) * 100 : Infinity
      if (nextDebt > 0 && nextCr < 200) {
        notifyErr('Withdrawal Blocked', `Remaining CR (${nextCr.toFixed(1)}%) would drop under 200% MCR.`)
        return false
      }
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD - repay, XEL: st.wallet.XEL + wd },
        vaults: st.vaults.map((v) =>
          v.id === vaultId ? { ...v, collateralXel: nextColl, debtXusd: nextDebt } : v,
        ),
      }))
      push(
        'VaultEngine v5.3',
        `${target.label} Repaid`,
        `−${repay.toLocaleString('en-US')} xUSD debt · +${wd.toLocaleString('en-US')} XEL unlocked`,
        'xusd',
      )
      return true
    },

    closeVault: (vaultId) => {
      const s = get()
      const target = s.vaults.find((v) => v.id === vaultId)
      if (!target) return false
      if (target.debtXusd > s.wallet.xUSD) {
        notifyErr('Need xUSD to Close', `Requires ${target.debtXusd.toLocaleString('en-US')} xUSD to repay full debt.`)
        return false
      }
      const remaining = s.vaults.filter((v) => v.id !== vaultId)
      set((st) => ({
        wallet: {
          ...st.wallet,
          xUSD: st.wallet.xUSD - target.debtXusd,
          XEL: st.wallet.XEL + target.collateralXel,
        },
        vaults: remaining,
        selectedVaultId: remaining[0]?.id ?? 0,
      }))
      push(
        'VaultEngine v5.3',
        `Closed ${target.label}`,
        `Repaid ${target.debtXusd.toLocaleString('en-US')} xUSD and reclaimed ${target.collateralXel.toLocaleString('en-US')} XEL`,
        'vault',
      )
      return true
    },

    executeSwap: (venue, dir, amount) => {
      const s = get()
      if (amount <= 0) return false
      if (venue === 'dex') {
        const net = amount * 0.997
        if (dir === 'in') {
          if (amount > s.wallet.XEL) { notifyErr('Insufficient XEL', 'Reduce swap amount.'); return false }
          const out = net * s.xelPrice * 0.9992
          set((st) => ({ wallet: { ...st.wallet, XEL: st.wallet.XEL - amount, xUSD: st.wallet.xUSD + out } }))
          push('LaunchDEX v2', '1-Click Swap', `${amount.toLocaleString('en-US')} XEL → ${out.toFixed(2)} xUSD`, 'xusd')
          return true
        }
        if (amount > s.wallet.xUSD) { notifyErr('Insufficient xUSD', 'Reduce swap amount.'); return false }
        const out = (net / s.xelPrice) * 0.9992
        set((st) => ({ wallet: { ...st.wallet, xUSD: st.wallet.xUSD - amount, XEL: st.wallet.XEL + out } }))
        push('LaunchDEX v2', '1-Click Swap', `${amount.toLocaleString('en-US')} xUSD → ${out.toFixed(2)} XEL`, 'vault')
        return true
      }

      // PSM 1:1
      const out = amount * 0.999
      if (dir === 'in') {
        if (amount > s.wallet.DAI) { notifyErr('Insufficient DAI', 'Reduce swap amount.'); return false }
        if (s.psmUsed + amount > s.psmCap) {
          notifyErr('PSM Debt Ceiling Reached', 'Capped at 100,000 xUSD to isolate reserve concentration.')
          return false
        }
        set((st) => ({
          wallet: { ...st.wallet, DAI: st.wallet.DAI - amount, xUSD: st.wallet.xUSD + out },
          psmUsed: st.psmUsed + amount,
        }))
        push('PSM v1.1', '1:1 Reserve Mint', `${amount.toLocaleString('en-US')} DAI → ${out.toFixed(2)} xUSD (0.10% → FeeRouter)`, 'xusd')
        return true
      }
      if (amount > s.wallet.xUSD) { notifyErr('Insufficient xUSD', 'Reduce swap amount.'); return false }
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD - amount, DAI: st.wallet.DAI + out },
        psmUsed: Math.max(0, st.psmUsed - out),
      }))
      push('PSM v1.1', '1:1 Reserve Exit', `${amount.toLocaleString('en-US')} xUSD → ${out.toFixed(2)} DAI (ungated)`, 'xusd')
      return true
    },

    depositSp: (amount) => {
      const s = get()
      if (amount <= 0 || amount > s.wallet.xUSD) {
        notifyErr('Insufficient xUSD', 'Enter an amount within your xUSD wallet balance.')
        return false
      }
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD - amount },
        sp: { ...st.sp, depositedXusd: st.sp.depositedXusd + amount, poolTotalXusd: st.sp.poolTotalXusd + amount },
      }))
      push('Stability Pool', 'Deposited xUSD', `+${amount.toLocaleString('en-US')} xUSD defending peg & earning 25% fees`, 'xusd')
      return true
    },

    withdrawSp: (amount) => {
      const s = get()
      if (amount <= 0 || amount > s.sp.depositedXusd) {
        notifyErr('Invalid Withdraw', 'Amount exceeds your Stability Pool deposit.')
        return false
      }
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD + amount },
        sp: { ...st.sp, depositedXusd: st.sp.depositedXusd - amount, poolTotalXusd: Math.max(0, st.sp.poolTotalXusd - amount) },
      }))
      push('Stability Pool', 'Withdrew xUSD', `Returned ${amount.toLocaleString('en-US')} xUSD to wallet`, 'xusd')
      return true
    },

    triggerLiquidation: () => {
      const s = get()
      if (s.sp.depositedXusd < 100) {
        notifyErr('Need SP Balance', 'Deposit at least 100 xUSD to absorb a liquidation.')
        return false
      }
      const absorbed = Math.min(s.sp.depositedXusd, 300)
      const xelBonus = (absorbed * 1.1) / s.xelPrice
      set((st) => ({
        sp: {
          ...st.sp,
          depositedXusd: st.sp.depositedXusd - absorbed,
          claimableXel: st.sp.claimableXel + xelBonus,
          claimableFeeXusd: st.sp.claimableFeeXusd + 5.4,
        },
      }))
      push(
        'VaultEngine v5.3',
        'Liquidation Absorbed (+10%)',
        `Burned ${absorbed.toFixed(0)} xUSD debt → won +${xelBonus.toFixed(2)} XEL discounted collateral`,
        'vault',
      )
      return true
    },

    harvestSp: () => {
      const s = get()
      if (s.sp.claimableXel <= 0 && s.sp.claimableFeeXusd <= 0) return false
      const gx = s.sp.claimableXel
      const gu = s.sp.claimableFeeXusd
      set((st) => ({
        wallet: { ...st.wallet, XEL: st.wallet.XEL + gx, xUSD: st.wallet.xUSD + gu },
        sp: { ...st.sp, claimableXel: 0, claimableFeeXusd: 0 },
      }))
      push('Stability Pool', 'Gains Harvested', `+${gx.toFixed(2)} XEL + ${gu.toFixed(2)} xUSD credited to wallet`, 'vault')
      return true
    },

    redeemXusd: (amount) => {
      const s = get()
      if (amount <= 0 || amount > s.wallet.xUSD) {
        notifyErr('Insufficient xUSD', 'Reduce redemption amount.')
        return false
      }
      const xelOut = (amount * 0.995) / s.xelPrice
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD - amount, XEL: st.wallet.XEL + xelOut },
      }))
      push(
        'BTreeStore Redeem',
        '$1.00 Floor Redemption',
        `Burned ${amount.toLocaleString('en-US')} xUSD → received ${xelOut.toFixed(2)} XEL from lowest-CR vault`,
        'xusd',
      )
      return true
    },

    shieldXusd: (denom, ringSize) => {
      const s = get()
      if (s.wallet.xUSD < denom) {
        notifyErr('Insufficient xUSD', `Need ${denom.toLocaleString('en-US')} xUSD in wallet.`)
        return false
      }
      const note: SandboxNote = {
        id: `note-${Date.now()}`,
        denom,
        commitment: `xusd1:${denom}:${fakeHex(8)}...${fakeHex(8)}`,
        ringSize,
        createdAt: nowTime().slice(0, 5),
        status: 'unspent',
      }
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD - denom },
        notes: [note, ...st.notes],
      }))
      push(
        'PrivacyMixerAsset',
        `Shielded ${denom.toLocaleString('en-US')} xUSD`,
        `Minted Ristretto255 DLEQ note (k=${ringSize}, asset-bound Merlin v3)`,
        'xusd',
      )
      return true
    },

    unshieldNote: (noteId) => {
      const s = get()
      const target = s.notes.find((n) => n.id === noteId && n.status === 'unspent')
      if (!target) return false
      const net = target.denom * 0.997
      set((st) => ({
        wallet: { ...st.wallet, xUSD: st.wallet.xUSD + net },
        notes: st.notes.map((n) => (n.id === noteId ? { ...n, status: 'withdrawn' } : n)),
      }))
      push(
        'PrivacyMixerAsset',
        `Private Exit +${net.toFixed(1)} xUSD`,
        `Ring proof verified (k=${target.ringSize}) · Key image recorded · Zero linkability`,
        'vault',
      )
      return true
    },

    stakeVlt: (amount, lockDays) => {
      const s = get()
      if (amount <= 0 || amount > s.wallet.VLT) {
        notifyErr('Insufficient VLT', 'Enter an amount within your VLT wallet balance.')
        return false
      }
      const clampedDays = Math.max(7, Math.min(36500, Math.round(lockDays)))
      const boost = Number(computeBoostBps(BigInt(clampedDays) * 17_280n)) / 10_000
      set((st) => ({
        wallet: { ...st.wallet, VLT: st.wallet.VLT - amount },
        vevlt: {
          ...st.vevlt,
          lockedVlt: st.vevlt.lockedVlt + amount,
          lockDays: Math.max(st.vevlt.lockDays, clampedDays),
        },
      }))
      push(
        'Governance v3.2',
        `Locked +${amount.toLocaleString('en-US')} VLT`,
        `${clampedDays >= 365 ? `${(clampedDays / 365).toFixed(1)}y` : `${clampedDays}d`} horizon · ${boost.toFixed(2)}× boost cap`,
        'vlt',
      )
      return true
    },

    claimGovYield: () => {
      const s = get()
      if (s.vevlt.pendingXel <= 0 && s.vevlt.pendingXusd <= 0) return false
      const x = s.vevlt.pendingXel
      const u = s.vevlt.pendingXusd
      set((st) => ({
        wallet: { ...st.wallet, XEL: st.wallet.XEL + x, xUSD: st.wallet.xUSD + u },
        vevlt: { ...st.vevlt, pendingXel: 0, pendingXusd: 0 },
      }))
      push('FeeRouter v1.2', 'Real Yield Claimed', `+${x.toFixed(2)} XEL + ${u.toFixed(2)} xUSD (VLT principal stays locked)`, 'vlt')
      return true
    },

    burnXvlt: (amount) => {
      const s = get()
      if (amount <= 0 || amount > s.wallet.XVLT) {
        notifyErr('Insufficient XVLT', 'Enter an amount within your XVLT balance.')
        return false
      }
      set((st) => ({
        wallet: { ...st.wallet, XVLT: st.wallet.XVLT - amount },
        vevlt: { ...st.vevlt, burnedXvlt: st.vevlt.burnedXvlt + amount },
      }))
      push(
        'XVLTConverter v1.0',
        `Burned ${amount.toLocaleString('en-US')} XVLT`,
        `Reserved ≈ ${(amount / 100).toLocaleString('en-US')} VLT pro-rata claim (100:1 max cap)`,
        'vlt',
      )
      return true
    },

    sendChatMessage: (threadId, text) => {
      const trimmed = text.trim()
      if (!trimmed) return
      const msg = {
        id: `m-${Date.now()}`,
        from: 'self' as const,
        text: trimmed,
        cipher: `${fakeHex(16)}...${fakeHex(8)} · ChaCha20-Poly1305`,
        topo: 12_480_260 + Math.floor(Math.random() * 90),
        time: nowTime().slice(0, 5),
      }
      set((st) => ({
        threads: st.threads.map((t) =>
          t.id === threadId ? { ...t, messages: [...t.messages, msg] } : t,
        ),
      }))
      push('VaultChat v2.1', 'Encrypted Dead-Drop Sent', 'X25519 + ChaCha20-Poly1305 payload anchored on-chain', 'xusd')
    },
  }
})
