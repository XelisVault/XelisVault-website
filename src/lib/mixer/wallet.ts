'use client'

import { create } from 'zustand'
import type { XSWDState } from '@/lib/xelis/xswd'
import { XEL_ASSET } from './protocol'
import {
  MIXER_APP_DATA,
  mixerClient,
  mixerConnectError,
  startMixerRelaySession,
  verifyConnectedMixerWallet,
  type MixerRelaySession,
} from './tx'

export type MixerWalletMode = 'desktop' | 'relay' | null

interface MixerWalletStore {
  state: XSWDState
  mode: MixerWalletMode
  address: string | null
  xelBalance: number | null
  balanceDenied: boolean
  error: string | null
  statusMessage: string | null
  modalOpen: boolean

  openModal: () => void
  closeModal: () => void
  clearError: () => void
  connectDesktop: () => Promise<void>
  connectRelay: (
    onQR: (qr: string | null, info?: { timeoutSeconds?: number }) => void,
    signal?: AbortSignal,
  ) => Promise<void>
  refreshBalance: () => Promise<void>
  disconnect: () => void
}

function toXel(v: bigint | null | undefined): number | null {
  if (v == null) return null
  try {
    return Number(v) / 1e8
  } catch {
    return null
  }
}

export const useMixerWallet = create<MixerWalletStore>((set, get) => ({
  state: 'disconnected',
  mode: null,
  address: null,
  xelBalance: null,
  balanceDenied: false,
  error: null,
  statusMessage: null,
  modalOpen: false,

  openModal: () => set({ modalOpen: true }),
  closeModal: () => set({ modalOpen: false }),
  clearError: () => set({ error: null, statusMessage: null }),

  connectDesktop: async () => {
    set({ state: 'connecting', error: null, statusMessage: 'Opening local XSWD connection…' })
    try {
      await mixerClient.connect(MIXER_APP_DATA)
      mixerClient.prefetchPermissions(MIXER_APP_DATA.permissions).catch(() => {})
      set({ statusMessage: 'Verifying mainnet address…' })
      const { address } = await verifyConnectedMixerWallet()
      set({
        state: 'connected',
        mode: 'desktop',
        address,
        error: null,
        statusMessage: null,
      })
      mixerClient.subscribe('balance_changed').catch(() => {})
      void get().refreshBalance()
    } catch (err) {
      mixerClient.disconnect()
      set({
        state: 'error',
        mode: null,
        address: null,
        xelBalance: null,
        balanceDenied: false,
        statusMessage: null,
        error: mixerConnectError(err),
      })
      throw err
    }
  },

  connectRelay: async (onQR, signal) => {
    let session: MixerRelaySession | null = null
    set({ state: 'connecting', error: null, statusMessage: 'Opening encrypted relay channel…' })
    try {
      session = await startMixerRelaySession({
        signal,
        onQRReady: (qr) => {
          set({ statusMessage: 'Waiting for your wallet to scan or approve the code…' })
          onQR(JSON.stringify(qr), { timeoutSeconds: 180 })
        },
        onError: () => onQR(null),
      })
      onQR(null)
      set({ statusMessage: 'Confirming wallet session…' })
      await mixerClient.connect(
        session.appData,
        session.connection.socket,
        session.connection.firstFrame,
      )
      mixerClient.prefetchPermissions(MIXER_APP_DATA.permissions).catch(() => {})
      set({ statusMessage: 'Verifying mainnet address…' })
      const { address } = await verifyConnectedMixerWallet()
      set({
        state: 'connected',
        mode: 'relay',
        address,
        error: null,
        statusMessage: null,
      })
      mixerClient.subscribe('balance_changed').catch(() => {})
      void get().refreshBalance()
    } catch (err) {
      try { session?.connection.close() } catch { /* already closed */ }
      mixerClient.disconnect()
      onQR(null)
      const isCancelled =
        signal?.aborted ||
        (err instanceof Error && err.message === 'Connection cancelled')
      if (isCancelled) {
        set({
          state: 'disconnected',
          mode: null,
          address: null,
          xelBalance: null,
          balanceDenied: false,
          statusMessage: null,
          error: null,
        })
        return
      }
      set({
        state: 'error',
        mode: null,
        address: null,
        xelBalance: null,
        balanceDenied: false,
        statusMessage: null,
        error: mixerConnectError(err),
      })
      throw err
    }
  },

  refreshBalance: async () => {
    if (mixerClient.state !== 'connected') return
    try {
      const bal = await mixerClient.getBalance(XEL_ASSET)
      set({ xelBalance: toXel(bal), balanceDenied: false })
    } catch {
      set({ xelBalance: null, balanceDenied: true })
    }
  },

  disconnect: () => {
    if (mixerClient.state !== 'disconnected') mixerClient.disconnect()
    set({
      state: 'disconnected',
      mode: null,
      address: null,
      xelBalance: null,
      balanceDenied: false,
      error: null,
      statusMessage: null,
    })
  },
}))

let syncInitialized = false

/** Keep the Zustand store synced with unexpected XSWD socket transitions & balance events. */
export function initMixerWalletSync() {
  if (syncInitialized) return
  syncInitialized = true
  mixerClient.onStateChange((s, msg) => {
    if (s === 'disconnected' || s === 'error') {
      const current = useMixerWallet.getState()
      // Preserve friendly error set by connectDesktop / connectRelay
      if (current.state === 'error' && current.error) return
      useMixerWallet.setState({
        state: s,
        mode: null,
        address: null,
        xelBalance: null,
        balanceDenied: false,
        statusMessage: null,
        error: s === 'error' ? mixerConnectError(msg ?? 'Wallet connection lost') : null,
      })
    } else if (s === 'awaiting-approval') {
      useMixerWallet.setState({
        state: s,
        statusMessage: 'Waiting for approval in your wallet…',
      })
    }
  })

  let refreshTimer: ReturnType<typeof setTimeout> | null = null
  mixerClient.onNotification(() => {
    if (useMixerWallet.getState().state !== 'connected') return
    if (refreshTimer) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      void useMixerWallet.getState().refreshBalance()
    }, 800)
  })
}
