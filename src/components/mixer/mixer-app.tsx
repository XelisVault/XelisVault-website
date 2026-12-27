'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, LockKeyhole, RefreshCw, Wallet } from 'lucide-react'
import { DENOMS, V6_READ_ONLY, explorerTxUrl, formatXel, gasForRing, minRelayerFeeForRing } from '@/lib/mixer/protocol'
import { openNote, sealNote, type Note, type Pool } from '@/lib/mixer/backup'
import { keygen, isValidXelisAddress } from '@/lib/mixer/crypto'
import { fetchMixerStats, type MixerStats } from '@/lib/mixer/reader'
import { connectMixer, mixerClient, invoke, execution, fetchRelayerHealth, submitViaRelayer, type RelayerHealth, type RelayPayload } from '@/lib/mixer/tx'
import { buildProof, plan, verifySubmission } from '@/lib/mixer/withdraw'

const primary = 'inline-flex min-h-11 items-center justify-center gap-2 bg-foreground text-background px-5 py-3 text-sm font-semibold disabled:opacity-40 enabled:hover:bg-vault enabled:cursor-pointer'
const field = 'mt-2 block min-w-0 w-full border border-foreground/25 bg-background px-3 py-3 text-base focus:outline-vault file:mr-3 file:font-semibold'
const caption = 'font-mono text-[11px] uppercase tracking-widest text-muted-foreground'
const tabs = ['Deposit','Withdraw','Run a relay'] as const
const short = (s:string) => s.slice(0,10)+'…'+s.slice(-6)
const label = (n:bigint) => formatXel(n,8)+' XEL'
const payout = (pool:number, fee:number) => label(DENOMS[pool].atomic*997n/1000n-BigInt(fee))
function download(data:Blob, filename:string) {
  const url=URL.createObjectURL(data)
  const link=document.createElement('a')
  link.href=url
  link.download=filename
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export function MixerApp(){
  const [tab,setTab]=useState<typeof tabs[number]>('Deposit')
  const [stats,setStats]=useState<MixerStats|null>(null)
  const [health,setHealth]=useState<RelayerHealth>({configured:false,online:false})
  const [wallet,setWallet]=useState('')
  const [busy,setBusy]=useState('')
  const [message,setMessage]=useState('')
  const [hash,setHash]=useState('')
  const working=useRef(false)
  const [pool,setPool]=useState<Pool>(0)
  const [password,setPassword]=useState('')
  const [repeat,setRepeat]=useState('')
  const [draft,setDraft]=useState<{blob:Blob,pk:string}|null>(null)
  const [file,setFile]=useState<File|null>(null)
  const [restored,setRestored]=useState<Note|null>(null)
  const [review,setReview]=useState<Awaited<ReturnType<typeof plan>>|null>(null)
  const [recipient,setRecipient]=useState('')
  const [method,setMethod]=useState('self')
  const [race,setRace]=useState(false)
  const [accepted,setAccepted]=useState(false)
  const [proof,setProof]=useState<RelayPayload|null>(null)
  const [submitted,setSubmitted]=useState(false)
  const [reset,setReset]=useState(0)

  async function refresh(){
    await Promise.all([fetchMixerStats(true).then(setStats).catch(()=>setStats(null)),fetchRelayerHealth().then(setHealth)])
  }
  useEffect(()=>{
    void refresh()
    const timer=setInterval(()=>void refresh(),30000)
    const stop=mixerClient.onStateChange(state=>{if(state!=='connected') setWallet('')})
    return ()=>{clearInterval(timer);stop();mixerClient.disconnect()}
  },[])
  function clear(){
    setMessage('');setHash('');setDraft(null);setPassword('');setRepeat('');setRestored(null)
    setFile(null);setReview(null);setAccepted(false);setProof(null);setSubmitted(false)
    setRecipient('');setMethod('self');setRace(false);setReset(n=>n+1)
  }
  async function run(status:string,action:()=>Promise<void>){
    if(working.current)return
    working.current=true
    setBusy(status);setMessage('')
    try { await action() }
    catch(error){setMessage(error instanceof Error ? error.message : 'Request failed. Check wallet history before retrying.')}
    finally{working.current=false;setBusy('')}
  }
  async function connect(){
    if(wallet){mixerClient.disconnect();setWallet('');return}
    try{setWallet(await connectMixer())}
    catch(e){mixerClient.disconnect();throw e}
  }
  async function prepare(){
    if(password!==repeat)throw Error('Passwords do not match.')
    const key=keygen()
    const blob=new Blob([await sealNote({key,pool},password)],{type:'application/octet-stream'})
    setPassword('');setRepeat('');setDraft({blob,pk:key.pkHex})
  }
  async function restore(){
    if(!file) return
    const note=await openNote(file,password)
    if(tab==='Deposit'){
      if(note.pool!==pool || note.key.pkHex!==draft?.pk)throw Error('Choose the exact file you just saved.')
      setMessage('Backup verified. Keep the file and password in separate safe places.')
    }else{
      setReview(await plan(note))
      setAccepted(false)
    }
    setRestored(note);setPassword('')
  }
  async function readProof(){
    if(!file || file.size>8192)throw Error('Choose a proof JSON file smaller than 8 KB.')
    let data:RelayPayload
    try {data=JSON.parse(await file.text())}catch{throw Error('Select a signed proof JSON file. Never use a private note here.')}
    await verifySubmission(data)
    setProof(data);setAccepted(false)
  }
  async function send(action:Parameters<typeof invoke>[1]){
    const tx=await invoke(wallet,action)
    setHash(tx);setSubmitted(true)
    setBusy('Submitted. Checking execution…')
    const result=await execution(tx)
    setMessage(result==='executed'?'Contract executed successfully. Wait for finality before relying on this result.':
      result==='failed'?'Contract execution failed. Keep the backup and check your wallet.':
      'Execution pending or unknown. Check the transaction before trying again.')
    await refresh()
  }
  const size=review?.size??0
  const fee=method==='self'?0:Number(minRelayerFeeForRing(size))
  async function withdraw(){
    if(!restored || !review || review.reason || !accepted)return
    const payload=await buildProof(restored,recipient,fee,size)
    if(method==='export'){
      download(new Blob([JSON.stringify(payload)],{type:'application/json'}),'xelis-relay-proof.json')
      setMessage('Proof exported. Anyone with this file can submit the signed payout. Check the note before retrying.')
    }else if(method==='relay'){
      const res=await submitViaRelayer(payload,race && (health.relayCount??0)>1)
      setMessage(res.message)
      if(res.hash){setHash(res.hash);setSubmitted(true)}
      await refresh()
    }else await send(payload)
  }
  const fileInput=(relay=false)=><label className="block text-sm font-medium">{relay?'Signed proof (.json)':'Encrypted note (.xv62)'}
    <input key={reset} className={field} type="file" accept={relay?'.json':'.xv62'} onChange={e=>{
      setFile(e.target.files?.[0]??null);setRestored(null);setReview(null);setProof(null);setAccepted(false);setMessage('')
    }}/></label>
  const passwordInput=<label className="block text-sm font-medium">Note password
    <input className={field} type="password" autoComplete="new-password" value={password} placeholder="At least 16 characters" onChange={e=>setPassword(e.target.value)}/></label>
  const consent=(text:string)=><label className="flex items-start gap-3 text-sm leading-relaxed">
    <input type="checkbox" className="mt-1 size-4 shrink-0 accent-vault" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>{text}</label>
  const blocked=!stats || !stats.solvencyOk || V6_READ_ONLY
  const canDeposit=!blocked && !stats?.paused && !stats?.emode
  const canRelay=health.online && !stats?.emode
  const relayStatus=canRelay ? health.relayCount+' online' : health.states?.includes('retired-v61')?'V6.1 provider · use manual relay'
    : health.states?.some(s=>s==='wrong-deployment'||s==='incompatible')?'Incompatible deployment':health.configured?'Unavailable':'No automatic relay'
  return <section className="my-8 min-w-0 border border-foreground/20 bg-card shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/15 p-4 sm:px-6">
      <div><p className={caption}>Mainnet · {stats?'#'+stats.topoheight.toLocaleString('en-US'):'Checking node'}</p>
        <p className="mt-1 text-sm">Relay · {relayStatus}</p></div>
      <button className={primary} disabled={!!busy} onClick={()=>run('Waiting for XSWD…',connect)}><Wallet size={16}/>{wallet?short(wallet)+' · Disconnect':'Connect XSWD'}</button>
    </div>
    <div className="grid grid-cols-3 border-b border-foreground/15">
      {tabs.map(t=><button key={t} disabled={!!busy} aria-pressed={tab===t} className={'min-h-12 cursor-pointer px-1 text-sm font-semibold '+(tab===t?'bg-foreground text-background':'hover:bg-muted')} onClick={()=>{if(tab!==t){clear();setTab(t)}}}>{t}</button>)}
    </div>
    <div className="space-y-5 p-4 sm:p-7">
      {!stats && <button className="flex items-center gap-2 text-sm underline" onClick={()=>void refresh()}><RefreshCw size={14}/> Verify mainnet status again</button>}
      {V6_READ_ONLY && <p>Transactions are temporarily disabled.</p>}
      {stats?.emode && <p role="alert">Emergency mode. Use direct withdrawal only. Small rings can reveal your deposit.</p>}
      {stats && !stats.solvencyOk && <p role="alert">Reserve shortfall. Keep your note. Transactions are blocked.</p>}
      <fieldset disabled={!!busy || submitted} className="min-w-0 space-y-5">
      {tab==='Deposit' && <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DENOMS.map(d=><button key={d.idx} disabled={!!draft} aria-pressed={pool===d.idx} onClick={()=>{clear();setPool(d.idx)}} className={'border p-3 text-left '+(pool===d.idx?'border-vault bg-vault/10':'border-foreground/20')}>
            <span className="block font-semibold">{d.label}</span><span className="text-xs text-muted-foreground">{stats?.poolCounts[d.idx]??'—'} notes issued</span>
          </button>)}
        </div>
        <p className="text-sm leading-relaxed">Net withdrawal before relay and network fees <b>{payout(pool,0)}</b>. Normal withdrawals need four eligible notes. If the pool stays below four, you may wait about 30 days.</p>
        {!draft ? <>
          <h2 className="font-display text-xl font-semibold">1. Protect your note</h2>
          <p className="text-sm">Use a unique password. Never enter your wallet password or recovery phrase here. Losing the file or password can permanently lock your funds.</p>
          {passwordInput}
          <label className="block text-sm font-medium">Repeat note password<input className={field} type="password" autoComplete="new-password" value={repeat} onChange={e=>setRepeat(e.target.value)}/></label>
          <button className={primary} disabled={!canDeposit || !password || !repeat} onClick={()=>run('Encrypting locally…',prepare)}><LockKeyhole size={15}/> Create encrypted backup</button>
        </> : <>
          <h2 className="font-display text-xl font-semibold">2. Save and reopen the backup</h2>
          <button className={primary} onClick={()=>download(draft.blob,'xelis-'+DENOMS[pool].xel+'-'+draft.pk.slice(0,10)+'.xv62')}>Download .xv62</button>
          {!restored && <>{fileInput()}{passwordInput}<button className={primary} disabled={!file || !password} onClick={()=>run('Verifying your saved copy…',restore)}>Verify backup</button></>}
          {restored && <>
            {consent('I have saved the note and its password. I understand the owner can move the reserve, the contract has no independent audit and withdrawals may be delayed.')}
            <button className={primary} disabled={!canDeposit || !accepted || !wallet} onClick={()=>run('Review the deposit in your wallet…',()=>send({pool,publicKey:draft.pk}))}>Deposit {DENOMS[pool].label}</button>
          </>}
        </>}
        {stats?.paused && <p>Deposits are closed.</p>}
      </>}
      {tab==='Withdraw' && <>
        {!review || !restored ? <>
          <h2 className="font-display text-xl font-semibold">Open a V6.2.1 note</h2>
          <p className="text-sm">The file is decrypted locally. Your password and secret never go to the relay.</p>
          {fileInput()}{passwordInput}
          <button className={primary} disabled={!file || !password} onClick={()=>run('Checking the note…',restore)}>Check note</button>
        </> : <>
          <p className="font-display text-xl">{DENOMS[restored.pool].label} · {size} eligible ring members selected</p>
          {review.reason ? <p>{review.reason}</p> : <>
            <label className="block text-sm">Recipient address<input className={field} value={recipient} placeholder="xel:…" spellCheck={false} onChange={e=>{setRecipient(e.target.value.trim());setAccepted(false)}}/></label>
            <label className="block text-sm">Submission method<select className={field} value={method} onChange={e=>{setMethod(e.target.value);setAccepted(false);setRace(false)}}>
              <option value="self">Direct · pay network fees with XSWD</option>
              <option disabled={!canRelay} value="relay">Automatic relay · {relayStatus}</option>
              <option disabled={stats?.emode} value="export">Export signed proof for an operator</option>
            </select></label>
            {method==='relay' && (health.relayCount??0)>1 && <label><input type="checkbox" checked={race} onChange={e=>setRace(e.target.checked)}/> Share with all available operators</label>}
            <p className="text-sm">Protocol fee {label(DENOMS[restored.pool].atomic*3n/1000n)} · Relay reward {label(BigInt(fee))}</p>
            <p className="font-display text-2xl">Recipient gets {payout(restored.pool,fee)}</p>
            {size<4 && <p role="alert">Small ring. A single member identifies your deposit.</p>}
            {consent(method==='self'?'I checked the recipient and understand my submitting wallet is public.':'I checked the recipient and fee. Anyone who receives this proof can submit it.')}
            <button className={primary} disabled={blocked || !accepted || !isValidXelisAddress(recipient) || (method==='self' && !wallet) || (method==='relay' && !canRelay)} onClick={()=>run('Verifying the withdrawal…',withdraw)}>{method==='export'?'Export signed proof':'Submit withdrawal'}</button>
          </>}
          <button className="block text-sm underline" onClick={()=>run('Refreshing…',async()=>{setAccepted(false);setReview(await plan(restored))})}>Recheck note</button>
        </>}
      </>}
      {tab==='Run a relay' && <>
        <h2 className="font-display text-xl font-semibold">Submit a signed withdrawal</h2>
        <p className="text-sm leading-relaxed">Ask the holder for the exported proof JSON only. Connect a funded mainnet wallet. The first successful eligible caller receives the signed reward. A competing transaction can cost fees even if it loses.</p>
        {fileInput(true)}
        {!proof ? <button className={primary} disabled={!file || blocked} onClick={()=>run('Checking proof against mainnet…',readProof)}>Verify proof</button> : <>
          <p className="break-all text-sm">Recipient · {proof.recipient}</p>
          <p className="text-sm">Payout {payout(proof.denom_idx,proof.relayer_fee)} · Gas limit {label(BigInt(gasForRing(proof.ring_indices.length)))}</p>
          <p className="font-display text-2xl">Relay reward {label(BigInt(proof.relayer_fee))}</p>
          {consent('I accept the gas and network fee risk. My wallet is different from the recipient.')}
          <button className={primary} disabled={blocked || !wallet || !accepted || wallet===proof.recipient || stats?.emode} onClick={()=>run('Rechecking before submission…',async()=>{await verifySubmission(proof);await send(proof)})}>Submit as operator</button>
        </>}
        <a className="block text-sm underline" href="https://github.com/XelisVault/xelis-vault/blob/main/releases/mixer-v6.2/RELAIS.md" target="_blank" rel="noopener noreferrer">Automatic relay setup ↗</a>
      </>}
      </fieldset>
      <div aria-live="polite" className="break-words text-sm">
        {busy || message}
        {hash && <a className="mt-2 flex items-center gap-1 underline" href={explorerTxUrl(hash)} target="_blank" rel="noopener noreferrer">Check transaction <ArrowUpRight size={14}/></a>}
      </div>
      {(draft || file || hash) && <button className="text-sm underline" disabled={!!busy} onClick={clear}>Clear session</button>}
      {!wallet && <p className="text-xs text-muted-foreground">For direct transactions, open Genesix or xelis_wallet on this device and enable XSWD. A browser may ask for local network access.</p>}
    </div>
  </section>
}
