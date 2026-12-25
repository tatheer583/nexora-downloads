import { useState } from 'react'
import { ArrowLeft, Check, Circle, Plus, ArrowUpRight, Copy, FileUp, Download, ChevronRight, ListChecks } from 'lucide-react'

const apps = {ChatGPT:'https://chatgpt.com/', Claude:'https://claude.ai/new', Gemini:'https://gemini.google.com/app'}
type Task = {title:string; notes:string; done:boolean; app:keyof typeof apps}
const key = 'nexora:mobile:v1'
const blank: Task = {title:'', notes:'', done:false, app:'ChatGPT'}
const button = 'min-h-12 flex items-center justify-center gap-2 rounded-xl bg-white/7 px-4 font-medium active:bg-white/15'
const primary = button+' bg-white! text-black disabled:opacity-40'
const input = 'block w-full bg-neutral-950 border border-white/15 rounded-xl mt-2 p-3 text-base text-white focus:border-indigo-400'
function read(): Task[] {
  const items = JSON.parse(localStorage.getItem(key) || '[]')
  if (!Array.isArray(items) || !items.every(t=>t && typeof t.title==='string' && typeof t.notes==='string' && typeof t.done==='boolean' && Object.hasOwn(apps,t.app))) throw Error()
  return items
}

export default function Mobile(){
  const [tasks,setTasks] = useState<Task[]|null>(()=>{try{return read()}catch{return null}})
  const [index,setIndex] = useState<number|null>(null)
  const [draft,setDraft] = useState(blank)
  const [status,notify] = useState('')
  const [filter,setFilter] = useState('All')
  const [dirty,setDirty] = useState(false)
  if (!tasks) return <p className="p-8">Cannot read storage. Open this page with site storage enabled. Existing data was left untouched.</p>
  const count = tasks.filter(t=>t.done).length
  function edit(i:number,t:Task){setDraft(t);setIndex(i);setDirty(false);notify('');window.scrollTo(0,0)}
  function change(p:Partial<Task>){setDraft({...draft,...p});setDirty(true);notify('')}
  function save(next:Task[]){
    try {
      if(JSON.stringify(read())!==JSON.stringify(tasks)){notify('Tasks changed in another tab. Copy your edits before refreshing.');return}
      localStorage.setItem(key,JSON.stringify(next)); setTasks(next); setIndex(null);setDirty(false);notify('Saved on this device')
    } catch {notify('Could not save. Check storage space or export your notes.')}
  }
  const text = '# '+draft.title.trim()+'\n\n'+draft.notes
  const visible = tasks.map((t,i)=>({t,i})).filter(({t})=>filter==='All'||t.done===(filter==='Done'))
  return <main className="max-w-lg mx-auto px-5 pt-5 pb-16 text-sm [overflow-wrap:anywhere]">
    <header className="flex items-center gap-3 border-b border-white/10 pb-4 mb-7">
      <span className="rounded-xl bg-white text-black font-black text-lg w-9 h-9 grid place-items-center">N</span>
      <strong className="text-base tracking-tight">Nexora AI</strong>
      <span className="ml-auto text-xs text-neutral-400">Mobile workspace</span>
    </header>
    {index===null ? <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">My tasks</h1>
        <button className={primary} onClick={()=>edit(tasks.length,blank)}><Plus size={18}/>New task</button>
      </div>
      <div className="my-6 rounded-2xl p-5 border border-indigo-400/20 bg-linear-to-br from-indigo-500/20 to-zinc-950">
        <div className="flex gap-2 items-center text-indigo-200"><ListChecks size={20}/>Progress</div>
        <p className="my-3 text-2xl font-semibold">{count} of {tasks.length} complete</p>
        <div className="h-2 rounded bg-white/10 overflow-hidden"><div className="h-full rounded bg-indigo-400" style={{width:100*count/(tasks.length||1)+'%'}}/></div>
      </div>
      <div className="flex gap-1 mb-3">{['All','Open','Done'].map(f=><button key={f} aria-pressed={filter===f} className={'min-h-11 px-4 rounded-full '+(filter===f?'bg-white/12':'text-neutral-400')} onClick={()=>setFilter(f)}>{f}</button>)}</div>
      {visible.map(({t,i})=><article key={i} className="flex items-center border-b border-white/10 py-3">
        <button aria-label={(t.done?'Reopen ':'Complete ')+t.title} className="min-w-11 min-h-12" onClick={()=>save(tasks.map((x,j)=>i===j?{...t,done:!t.done}:x))}>{t.done?<Check className="text-emerald-400"/>:<Circle className="text-neutral-500" size={21}/>}</button>
        <button className="flex flex-1 min-w-0 gap-2 items-center text-left min-h-14" onClick={()=>edit(i,t)}><span className="flex-1"><strong className={'text-base font-medium '+(t.done?'text-neutral-400 line-through':'')}>{t.title}</strong><span className="block mt-1 text-xs text-neutral-400">{t.done?'Done':'Open'} · {t.app}</span></span><ChevronRight size={18}/></button>
      </article>)}
      {!visible.length && <p className="py-7 text-neutral-400">{tasks.length?'No tasks in this view.':'Start a task or import a Markdown export from Desktop.'}</p>}
      <p className="mt-7 text-neutral-400 leading-6">Saved in this browser only. No Desktop sync. Keep secrets and private client files out.</p>
      <a href="./" className="inline-flex gap-2 items-center min-h-12 text-indigo-300"><ArrowLeft size={16}/>Downloads</a>
    </> : <>
      <div className="flex justify-between mb-4">
        <button className={button} onClick={()=>{if(!dirty||confirm('Discard unsaved edits?')){setIndex(null);notify('')}}}><ArrowLeft size={16}/>Back</button>
        <button className={primary} disabled={!draft.title.trim()} onClick={()=>{const next=tasks.slice();next[index]={...draft,title:draft.title.trim()};setFilter('All');save(next)}}>Save task</button>
      </div>
      <label>Task<input className={input} maxLength={140} value={draft.title} onChange={e=>change({title:e.target.value})}/></label>
      <label className="block my-4">Notes and evidence<textarea rows={6} className={input} value={draft.notes} onChange={e=>change({notes:e.target.value})}/></label>
      <div className="flex gap-2 mb-5">
        <label className={button+' relative'}><FileUp size={16}/>Import<input className="absolute inset-0 w-full opacity-0" type="file" accept=".md,.txt" onChange={async e=>{
          const file=e.target.files?.[0];e.target.value=''
          if(!file)return
          if(file.size>65536 || !/\.(md|txt)$/i.test(file.name))return notify('Choose a Markdown or text file up to 64 KB.')
          try{const notes=await file.text();setDraft(old=>({...old,notes:[old.notes,notes].filter(Boolean).join('\n\n'),title:old.title||file.name}));setDirty(true);notify('Imported. Review before saving.')}catch{notify('Could not read file.')}
        }}/></label>
        <a className={button} href={'data:text/markdown;charset=utf-8,'+encodeURIComponent(text)} download="nexora-task.md"><Download size={16}/>Export</a>
      </div>
      <label>AI app<select className={input} value={draft.app} onChange={e=>change({app:e.target.value as Task['app']})}>{Object.keys(apps).map(a=><option key={a}>{a}</option>)}</select></label>
      <p className="my-4 text-neutral-400">Copy the brief, paste it into your AI app, then check the reply against your sources. Nothing is sent automatically.</p>
      <div className="flex flex-wrap gap-2"><button disabled={!draft.title.trim()} className={button} onClick={async()=>{
        try{await navigator.clipboard.writeText('Use only the supplied evidence. Flag unknowns and do not invent details.\n'+text);notify('Brief copied.')}catch{notify('Clipboard unavailable. Use Export instead.')}
      }}><Copy size={16}/>Copy brief</button><a href={apps[draft.app]} target="_blank" rel="noreferrer" className={button}>Open {draft.app}<ArrowUpRight size={16}/></a></div>
      {tasks[index]&&<button className="mt-5 min-h-12 text-rose-300" onClick={()=>{if(confirm('Delete this task?'))save(tasks.filter((_,i)=>i!==index))}}>Delete task</button>}
    </>}
    <p role="status" className="mt-3 text-indigo-200">{status}</p>
  </main>
}
