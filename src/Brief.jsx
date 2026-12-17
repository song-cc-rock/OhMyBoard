import React, { useEffect, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { assign, monday, offset, snapshot, summary } from './data.mjs'
import { localLabel } from './labels.mjs'
import './brief.css'

export default function Brief({cards, edits, spaces, today, lang, initialDay, initialSpace, initialWeek}) {
  const en = lang==='en'
  const t = text => localLabel(text,lang)
  const [weekly,setWeekly] = useState(initialWeek)
  const [day,setDay] = useState(initialDay && initialDay<today ? initialDay : today)
  const [space,setSpace] = useState(spaces[initialSpace] ? initialSpace : '')
  const [feedback,setFeedback] = useState('')
  const from = weekly ? monday(day) : day
  const end = weekly ? offset(from,6) : from
  const to = end>today ? today : end
  const range = from===to ? from : from+' – '+to
  const heading = weekly ? (en?'Weekly report':'工作周报') : (en?'Daily report':'工作日报')
  const all = en?'All workspaces':'全部工作区'
  const rows = snapshot(cards,from,to,edits).filter(r=>!r.hidden && (!space || assign(r,spaces,edits)===space))
  const meta = [range,spaces[space]||all,rows.length+(en?(rows.length===1?' task':' tasks'):' 项工作')].join(' · ')
  const groups = [['done','已完成','green'],['review','待验证','orange'],['active','进行中','blue']]
    .map(([state,label,color])=>({
      state, label:t(label), color,
      items:rows.filter(r=>r.state===state).map(r=>{
        const note = summary(r,lang)
        return {id:r.id, title:r.title+(r.pr?' · PR #'+r.pr:''), note:note.length>120?note.slice(0,119)+'…':note}
      })
    })).filter(g=>g.items.length)

  useEffect(()=>setFeedback(''),[weekly,day,space,lang])
  useEffect(()=>{
    if (!feedback) return
    const timer = setTimeout(()=>setFeedback(''),feedback==='copied'?2200:6000)
    return ()=>clearTimeout(timer)
  },[feedback])

  async function copy() {
    const sections = groups.map(g=>[g.label,...g.items.map(item=>'- '+item.title+'\n  '+item.note)].join('\n'))
    try {
      await navigator.clipboard.writeText([heading+'\n'+meta,...sections].join('\n\n'))
      setFeedback('copied')
    } catch {
      setFeedback('failed')
    }
  }

  return <div className="brief">
    <div className="briefBar">
      <div className="briefMode">
        <button aria-pressed={!weekly} onClick={()=>setWeekly(false)}>{en?'Daily':'日报'}</button>
        <button aria-pressed={weekly} onClick={()=>setWeekly(true)}>{en?'Weekly':'周报'}</button>
      </div>
      <div className="briefDates">
        <button aria-label={weekly?(en?'Previous week':'上一周'):t('前一天')} onClick={()=>setDay(offset(day,weekly?-7:-1))}><ChevronLeft size={16}/></button>
        <button disabled={to===today} onClick={()=>setDay(today)}>{weekly?t('本周'):t('今天')}</button>
        <button aria-label={weekly?(en?'Next week':'下一周'):t('后一天')} disabled={to===today}
          onClick={()=>setDay(weekly && offset(day,7)>today ? today : offset(day,weekly?7:1))}><ChevronRight size={16}/></button>
      </div>
      <select value={space} aria-label={t('选择工作区')} onChange={e=>setSpace(e.target.value)}>
        <option value="">{all}</option>
        {Object.entries(spaces).map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>
      <button className="briefCopy" onClick={copy} disabled={!rows.length} aria-live="polite">
        {feedback==='copied'?<><Check size={15}/>{en?'Copied':'已复制'}</>:<><Copy size={15}/>{en?'Copy report':'复制简报'}</>}
      </button>
    </div>
    {feedback==='failed' && <p role="alert">{en?'Copy failed. Select and copy the text below.':'复制失败，请手动选择下方内容复制。'}</p>}
    <article className="briefPaper">
      <h2>{heading}</h2>
      <p>{meta}</p>
      {groups.map(g=><section key={g.state} data-status={g.state}>
        <h3><i style={{background:'var(--'+g.color+')'}}/>{g.label}<small>{g.items.length}</small></h3>
        <ul>{g.items.map(item=><li key={item.id}><strong>{item.title}</strong><p>{item.note}</p></li>)}</ul>
      </section>)}
      {!rows.length && <p className="briefEmpty">{t('这段时间没有工作记录')}</p>}
    </article>
  </div>
}
