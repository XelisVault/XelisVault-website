import { Copy, Download, Layers, RefreshCw, Upload } from 'lucide-react'
import type { MixerStats } from '@/lib/mixer/reader'
import { DENOMS, formatXel } from '@/lib/mixer/protocol'

type Snapshot = MixerStats | null
const amount = (n?:bigint) => n === undefined ? '—' : formatXel(n,8)+' XEL'
const count = (n?:number) => n?.toLocaleString('en-US') ?? '—'

export function Totals({data:s}:{data:Snapshot}) {
  const metrics = [
    {icon:Layers, name:'Contract balance', value:amount(s?.contractBalanceAtomic)},
    {icon:Copy, name:'Active notes', value:count(s?.activeNotes)},
    {icon:Download, name:'Total deposited', value:amount(s?.totalDepositedAtomic)},
    {icon:Upload, name:'Total released', value:amount(s?.totalReleasedAtomic)}
  ]
  return <dl className="mx-panel grid grid-cols-2 gap-y-4 py-5 md:grid-cols-4">
    {metrics.map(({icon:Icon,name,value})=><div key={name} className="flex items-center gap-3 px-4 even:border-l border-border md:not-first:border-l lg:gap-5 lg:px-8">
      <Icon aria-hidden strokeWidth={1.4} className="hidden size-8 shrink-0 text-vault sm:block"/>
      <div className="min-w-0"><dt className="text-xs text-muted-foreground sm:text-sm">{name}</dt>
        <dd className="mt-1 break-words font-display text-lg font-semibold lg:text-2xl">{value}</dd></div>
    </div>)}
  </dl>
}

export function Overview({data:s,relay,refresh,loading}:{data:Snapshot,relay:string,refresh:()=>void,loading:boolean}) {
  return <aside className="mx-panel min-w-0 p-4 sm:p-6">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-display text-2xl font-semibold lg:text-3xl">Pool overview</h2>
      <button disabled={loading} onClick={refresh} className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-vault/70 px-3 py-2 text-sm text-vault hover:bg-vault/10">
        <RefreshCw className={loading?'motion-safe:animate-spin':''} size={15}/>Refresh</button>
    </div>
    <div className="my-5 overflow-hidden rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-white/5 text-xs text-muted-foreground"><tr><th>Pool</th><th>Notes issued</th><th>First 4</th></tr></thead>
        <tbody>{DENOMS.map(d=>{
          const issued=s?.poolCounts[d.idx]
          return <tr key={d.idx} className="border-t border-border"><th className="font-display font-semibold">{d.label}</th>
            <td className="tabular-nums">{count(issued)}</td>
            <td className="w-[36%]"><div aria-hidden className="flex gap-1">{[0,1,2,3].map(i=><span key={i} className={'h-1.5 flex-1 rounded-full '+(issued===undefined?'bg-white/5':issued>i?'bg-vault':'border border-white/35')}/>)}</div></td>
          </tr>
        })}</tbody>
      </table>
    </div>
    <p className="mb-5 text-sm leading-relaxed text-muted-foreground">Bars track the first four deposits per pool. Issued notes include spent and locked notes. Check your note under Withdraw for eligibility.</p>
    <dl className="mx-rows">
      <div><dt>Withdrawal fee</dt><dd>{s?(s.feeBps/100).toFixed(2)+'%':'—'}</dd></div>
      <div><dt>Cooldown</dt><dd>{s?s.cooldownTopos+' topoheights':'—'}</dd></div>
      <div><dt>Relay</dt><dd className="text-vault">{relay}</dd></div>
      <div><dt>Reserve</dt><dd className={s?.solvencyOk?'text-emerald-300':'text-vault'}>{s?s.solvencyOk?'Covers pending notes':'Shortfall':'—'}</dd></div>
    </dl>
    <p className="mt-4 text-xs text-muted-foreground">{s?'Updated '+new Date(s.fetchedAt).toISOString().slice(11,19)+' UTC · Auto-refresh every 30s':loading?'Checking mainnet…':'Mainnet data unavailable'}</p>
  </aside>
}

export function ContractData({data:s}:{data:Snapshot}){
  const rows=[
    ['Notes issued',count(s?.notesIssued)],['Notes spent',count(s?.notesSpent)],
    ['Pending principal',amount(s?.pendingPoolAtomic)],['Fees owed',amount(s?.feesOwedAtomic)],
    ['Relay rewards paid',amount(s?.bountyPaidAtomic)],['Deposits',s?s.paused?'Paused':'Open':'—'],
    ['Emergency mode',s?s.emode?'Active':'Inactive':'—'],
    ['Owner',s?.owner || '—'],['Fee recipient',s?.feeRecipient || '—']
  ]
  return <details className="mx-panel"><summary>Contract data</summary>
    <dl className="mx-rows">{rows.map(([name,value])=><div key={name}><dt>{name}</dt><dd className="break-all font-mono">{value}</dd></div>)}</dl>
  </details>
}
