import React, { useState, useEffect, useMemo, useRef, useContext } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Archive, ArchiveRestore, ArrowUpRight, CalendarDays, CalendarRange, Check, CheckCheck,
  ChevronLeft, ChevronRight, CircleCheck, CircleDashed, CircleHelp, CirclePause, Columns3, Clock3, GitPullRequest, FilePenLine,
  ListTree, Plus, Trash2, History, Layers as All, List, MessageSquare, Minus, PanelLeftClose, PanelLeftOpen, Pencil,
  RefreshCw, Search, Square, Star, X, ChartColumn, Palette, ListChecks, CalendarClock, Languages, Type,
  FileText, ArrowDown, ArrowUp, Sun, Moon, Ban, Shapes, BriefcaseBusiness, GraduationCap, Rocket, Inbox
} from 'lucide-react'
import { activity, assign, defaults, elapsed, summary, atDate, clock, dayKey, monday, offset, prepare, snapshot } from './data.mjs'
import { localLabel } from './labels.mjs'
import './style.css'
import Brief from './Brief.jsx'
import Insights from './Insights.jsx'
import mark from './mark.svg'

const states = {
  active:{ name:'进行中', icon:CircleDashed },
  review:{ name:'待验证', icon:CirclePause },
  done:{ name:'已完成', icon:CircleCheck }
}
const palette = ['#9364ed','#12b495','#3986ef','#ed8952','#e8749f','#80ac40','#c39415']
const workspaceIcons = {work:BriefcaseBusiness,learn:GraduationCap,side:Rocket,inbox:Inbox}
const themes = {无主题色:'#53565d',雾蓝:'#2369f6',紫藤:'#8152dc',蔷薇:'#d04485',珊瑚:'#df573e',暖金:'#b87509',薄荷:'#008c70'}
const fonts = {
  系统默认:'inherit',
  微软雅黑:'"Microsoft YaHei", sans-serif',
  等线:'DengXian, "Microsoft YaHei UI", sans-serif',
  宋体:'Georgia, SimSun, serif',
  等宽:'Consolas, "Microsoft YaHei UI", monospace'
}
const Language = React.createContext()
function usePreference(key, fallback) {
  const [value,set] = useState(()=>localStorage.getItem(key) || fallback)
  return [value,next=>{set(next);localStorage.setItem(key,next)}]
}
const labelDate = (day,en) => {
  const d = atDate(day)
  if (en) return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})
  return (d.getMonth()+1) + ' 月 ' + d.getDate() + ' 日 · 星期' + '日一二三四五六'[d.getDay()]
}
const syncEvery = 10000

function IconButton({label,icon:Icon,selected,onClick,className='',size=18}) {
  return <button title={label} aria-label={label} className={'icon '+className+(selected?' selected':'')} onClick={onClick}><Icon size={size}/></button>
}

function WindowControls() {
  const {t} = useContext(Language)
  return <div className="windows">
    {[[Minus,'minimize','最小化'],[Square,'maximize','最大化或还原'],[X,'close','关闭']].map(([Icon,a,label])=>
      <IconButton key={a} icon={Icon} size={a==='maximize'?13:17} label={t(label)} onClick={()=>window.board.windowAction(a)}/>)}
  </div>
}

const pages = {tasks:['任务',ListChecks], calendar:['日历',CalendarClock], insights:['统计',ChartColumn], brief:['工作简报',FileText], design:['设计',Palette]}

function Calendar({today,rows,colors,pickDay}) {
  const {en,t,count} = useContext(Language)
  const weekdays = en ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : [...'一二三四五六日'].map(d=>'星期'+d)
  const [month,setMonth] = useState(today.slice(0,7)+'-01')
  const firstDay = monday(month)
  const d = atDate(month)
  const start = delta => dayKey(new Date(d.getFullYear(),d.getMonth()+delta,1,12))
  const next = start(1)
  const byDay = new Map()
  for (const row of rows) {
    for (const day of new Set(row.events.map(e=>e.day))) {
      if (!byDay.has(day)) byDay.set(day,[])
      byDay.get(day).push(row)
    }
  }
  const dates = Array.from({length:42},(_,i)=>offset(firstDay,i)).filter((day,i)=>i<35||offset(firstDay,35)<next)
  return <section className="calendar">
    <div className="month">
      <strong>{en?d.toLocaleDateString('en-US',{month:'long',year:'numeric'}):d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月'}</strong>
      <span className="spacer"/>
      <IconButton icon={ChevronLeft} label={t('上个月')} onClick={()=>setMonth(start(-1))}/>
      <button className="returnMonth" onClick={()=>setMonth(today.slice(0,7)+'-01')}>{t('本月')}</button>
      <button className="icon" aria-label={t('下个月')} disabled={next>today} onClick={()=>setMonth(next)}><ChevronRight size={17}/></button>
    </div>
    <div className="weekdays">{weekdays.map(d=><span key={d}>{d}</span>)}</div>
    <div className="monthGrid">{dates.map(day=>{
      const tasks=byDay.get(day)||[]
      return <button key={day} disabled={day>today} aria-label={day} aria-current={day===today?'date':undefined}
        className={day<month||day>=next?'adjacent':''} onClick={()=>pickDay(day)}>
        <span><strong>{Number(day.slice(8))}</strong>{tasks.length>0 && <small>{count(tasks.length)}</small>}</span>
        {tasks.slice(0,2).map(row=><span className="miniTask" style={{'--tint':colors[row.spaceId]}} key={row.id} title={row.title}>{row.title}</span>)}
      </button>
    })}</div>
  </section>
}

function Design({theme,setTheme,mode,setMode,font,setFont,setLang}) {
  const {lang,t} = useContext(Language)
  return <section className="design">
    <div className="settings">
      <h2>{t('外观')}</h2>
      <div className="modes">
        {[[Sun,'light','浅色'],[Moon,'dark','深色']].map(([Icon,id,label])=>
          <button key={id} className={'mode '+id} aria-pressed={mode===id} onClick={()=>setMode(id)}>
            <div className="preview" aria-hidden="true">
              <div className="sampleSide"><i/><div>{Array.from({length:32},(_,i)=><b key={i} style={{opacity:[.25,.5,.1,.4,1,.1,.7][i%7]}}/>)}</div><i/><i/></div>
              <div className="sampleBody"><i/>{[1,2,3].map(i=><div key={i}><i/><i/><i/></div>)}</div>
            </div>
            <span><Icon size={17}/>{t(label)}<span className="spacer"/>{mode===id && <CircleCheck size={18}/>}</span>
          </button>)}
      </div>
      <h2>{t('主题色')}</h2>
      <div className="themes" role="group" aria-label={t('主题色')}>
        {Object.entries(themes).map(([name,color])=><button key={name} aria-label={t(name)} aria-pressed={theme===name}
          style={{'--swatch':color}} onClick={()=>setTheme(name)}>
          <i>{name==='无主题色'?<Ban size={22}/>:theme===name && <Check size={18}/>}</i>{t(name)}
        </button>)}
      </div>
      <div className="preferences">
        <div role="group" aria-label={t('界面语言')}>
          <Languages size={18}/>{t('界面语言')}
          <div className="switch">
            {Object.entries({'zh-CN':'简体中文',en:'English'}).map(([id,name])=>
              <button key={id} lang={id} aria-pressed={lang===id} className={lang===id?'selected':''} onClick={()=>setLang(id)}>{name}</button>)}
          </div>
        </div>
        <label><Type size={18}/>{t('界面字体')}
          <select aria-label={t('界面字体')} value={font} onChange={e=>setFont(e.target.value)}>
            {Object.keys(fonts).map(name=><option key={name} value={name} style={{fontFamily:fonts[name]}}>{t(name)}</option>)}
          </select>
        </label>
      </div>
    </div>
  </section>
}

function Heatmap({days,today,selected,pick}) {
  const {count} = useContext(Language)
  const start = offset(monday(today), -15*7)
  return <div className="heatmap">
    {Array.from({length:112}, (_,i) => {
      const day = offset(start,i)
      const n = days[day] || 0
      return <button key={day} disabled={day>today} className={selected===day?'marked':''}
        data-level={!n?0:n<2?1:n<4?2:n<7?3:4} title={day+' · '+count(n)} onClick={()=>pick(day)}/>
    })}
  </div>
}

function State({state}) {
  const {t} = useContext(Language)
  const {icon:Icon,name} = states[state]
  return <span className={'state '+state}><Icon size={17}/>{t(name)}</span>
}

function Topics({row, full=false}) {
  const {t} = useContext(Language)
  return <div className="topics">
    <span className="kind" data-kind={row.kind}>{t(row.kind)}</span>
    {row.topics.slice(0,full?7:2).map(tag=><span key={tag} className="tag" data-tag={tag}>{t(tag)}</span>)}
  </div>
}

function Progress({rows,status,select}) {
  const {t} = useContext(Language)
  const total = rows.length
  const counts = {active:0,review:0,done:0}
  for (const row of rows) counts[row.state]++
  const percent = n=> (total ? 100*n/total : 0)+'%'
  const segments = total ? 'conic-gradient(var(--blue) '+percent(counts.active)+',var(--orange) 0 '+percent(total-counts.done)+',var(--green) 0)' : 'var(--line)'
  return <div className="progress" role="group" aria-label={t('按状态筛选')}>
    {Object.entries({'':{name:'全部任务',icon:Shapes},...states}).map(([id,{icon:Icon,name}])=>
      <button key={id} className={id} aria-pressed={status===id} onClick={()=>select(status===id?'':id)}>
        <span>{t(name)}</span>
        <strong>{id?counts[id]:total}</strong>
        <i aria-hidden="true" style={id?{'--part':percent(counts[id])}:{background:segments}}><Icon size={17}/></i>
      </button>)}
  </div>
}

function Card({row, label, color, showDate, list, open, star, toggle, change}) {
  const {lang,t,count} = useContext(Language)
  const done = row.state==='done'
  const mark = t(done?'取消完成':'标记完成')
  return <article className={'card '+row.state} onClick={open} tabIndex="0" role="button"
    onKeyDown={e=>{if(e.target===e.currentTarget && e.key==='Enter') open()}}>
    <div className="cardTop">
      <button className="tick" aria-label={mark} title={mark} onClick={e=>{e.stopPropagation();toggle()}}><Check size={12}/></button>
      <h3>{row.title}</h3>
      <IconButton label={t(row.starred?'取消收藏':'收藏')} size={15} icon={Star} className={'star '+(row.starred?'on':'')}
        onClick={e=>{e.stopPropagation();star()}}/>
    </div>
    <div className="copy"><p>{summary(row,lang)}</p></div>
    <div className="meta">
      <span className="spaceTag"><i style={{background:color}}/>{label}</span>
      <span title={t('Codex 轮次累计时长，包含等待')}><Clock3 size={13}/>{!list && 'Codex '}{elapsed(row.seconds,lang)}</span>
      <span title={t('所选日期内的对话轮次')}><MessageSquare size={13}/>{count(row.events.length,'轮','turn')}</span>
    </div>
    {list && <select className="statusPicker" aria-label={t('修改状态')+' · '+row.title} value={row.state}
      onClick={e=>e.stopPropagation()} onChange={e=>change(e.target.value)}>
      {Object.entries(states).map(([id,s])=><option className={id} key={id} value={id}>{t(s.name)}</option>)}
    </select>}
    <div className="evidence">
      <time>{showDate && row.day.slice(5).replace('-','/')+' '}{row.time}{!list && ' '+t(row.last.state==='active'?'开始':'更新')}</time>
      {row.pr?<span><GitPullRequest size={13}/>PR #{row.pr}</span>
        :row.changes>0?<span><FilePenLine size={13}/>{count(row.changes,'次变更','change')}</span>:null}
    </div>
    <Topics row={row}/>
  </article>
}

function SpaceManager({spaces,save,close}) {
  const {t} = useContext(Language)
  const [names,setNames] = useState(spaces)
  const [extra,setExtra] = useState('')
  const draft = {...names}
  if (extra.trim()) draft.newName = extra
  const labels = Object.values(draft).map(name=>name.trim())
  const valid = !labels.includes('') && new Set(labels).size===labels.length
  function submit(e) {
    e.preventDefault()
    if (!valid) return
    const result = {...names}
    if (extra.trim()) result[crypto.randomUUID()] = extra.trim()
    save(Object.fromEntries(Object.entries(result).map(([k,v])=>[k,v.trim()])))
    close()
  }
  return <>
    <div className="drawerHeader">{t('管理工作区')}<span className="spacer"/><IconButton icon={X} label={t('关闭管理')} onClick={close}/></div>
    <form className="manager" onSubmit={submit}>
      <p>{t('可以修改默认名称。自建工作区会自动收录标题包含该名称的工作，也可以在卡片详情中调整归属。')}</p>
      {Object.entries(names).map(([id,name])=><div key={id}>
        <ListTree size={17}/><input aria-label={t('工作区名称')+' '+name} value={name} maxLength="20" onChange={e=>setNames({...names,[id]:e.target.value})}/>
        {!defaults[id] && <button type="button" title={t('移除工作区，保留记录')} onClick={()=>{const rest={...names};delete rest[id];setNames(rest)}}><Trash2 size={15}/></button>}
      </div>)}
      <div><Plus size={17}/><input autoFocus placeholder={t('新增工作区')} maxLength="20" value={extra} onChange={e=>setExtra(e.target.value)}/></div>
      <p>{t(valid?'移除自建工作区后，原记录按默认规则归类。':'名称不能为空或重复。')}</p>
      <button className="primary" disabled={!valid}>{t('保存工作区')}</button>
    </form>
  </>
}

function Detail({row,spaces,update,close}) {
  const {lang,t,en,count} = useContext(Language)
  const [editing, setEditing] = useState(false)
  const [failed, setFailed] = useState(false)
  const {last} = row
  return <>
    <div className="drawerHeader"><span>{t('工作详情')}</span><span className="spacer"/>
      <IconButton icon={Star} label={t(row.starred?'取消收藏':'收藏')} className={row.starred?'on':''} onClick={()=>update({starred:!row.starred})}/>
      <IconButton icon={row.hidden?ArchiveRestore:Archive} label={t(row.hidden?'恢复记录':'隐藏记录')} onClick={()=>{update({hidden:!row.hidden}); close()}}/>
      <IconButton icon={X} label={t('关闭详情')} onClick={close}/>
    </div>
    <div className="detail">
      <div className="sub"><span className="kind" data-kind={row.kind}>{t(row.kind)}</span><label>{t('工作区')} <select aria-label={t('选择工作区')} value={row.spaceId} onChange={e=>update({space:e.target.value})}>
        {Object.entries(spaces).map(([id,n])=><option key={id} value={id}>{n}</option>)}
      </select></label></div>
      {editing?<form onSubmit={e=>{
        e.preventDefault()
        const title = e.target.elements.title.value.trim()
        if (title) update({title})
        setEditing(false)
      }}>
        <input name="title" aria-label={t('工作标题')} autoFocus maxLength="80" defaultValue={row.title}/>
        <button title={t('保存')}><Check size={17}/></button>
      </form>:<h2>{row.title}<IconButton label={t('编辑标题')} icon={Pencil} size={15} onClick={()=>setEditing(true)}/></h2>}
      <div className="choices">{Object.keys(states).map(s=><button key={s}
        className={row.state===s?'chosen':''}
        onClick={()=>update({state:s===last.state?'':s,revision:last.id+last.state})}><State state={s}/></button>)}</div>
      <p className="why">{row.manual && (en?'Manually set · ':'已手动调整本轮状态 · ')}{t(last.reason)}
        {row.manual && <button onClick={()=>update({state:''})}>{t('恢复自动')}</button>}
      </p>
      <Topics row={row} full/>
      <p className="duration"><Clock3 size={14}/> Codex {en?'':'累计 '}{elapsed(row.seconds,lang)}{en?', including waits':'，含等待时间'}</p>
      <h4>{t('对话进展')} <b>{row.events.length}</b></h4>
      {[...row.events].reverse().map(e=><section key={e.id} className={'event '+e.state}>
        <div>{e.day}　{e.time} {e.changes>0 && <span>·　{count(e.changes,'次文件变更','file change')}</span>}</div>
        <p>{e.note===e.reason?t(e.note):e.note}</p>
      </section>)}
    </div>
    <div className="drawerFooter">
      {failed && <span>{t('请检查 Codex 桌面版是否已安装')}</span>}
      <button className="primary" onClick={async()=>setFailed(!await window.board.openThread(row.thread))}>{t('在 Codex 中打开')} <ArrowUpRight size={16}/></button>
    </div>
  </>
}

function Help({stats,close}) {
  const {en,t} = useContext(Language)
  return <>
    <div className="drawerHeader"><span>{t('同步说明')}</span><span className="spacer"/><IconButton icon={X} label={t('关闭说明')} onClick={close}/></div>
    <div className="detail help">
      <h2>{t('Codex 本地同步')}</h2>
      <p>{en?`Sessions: ${stats.threads} · Turns: ${stats.turns}. Sync runs every ${syncEvery/1000} seconds while open and catches up on launch.`
        :`已读取 ${stats.threads} 个主会话，共 ${stats.turns} 轮对话。运行期间每 ${syncEvery/1000} 秒同步一次，关闭后下次启动自动补录。`}</p>
      <h4>{t('一项工作，一张卡片')}</h4>
      <p>{en?'Follow-ups stay on the same card unless the issue number or task changes. Finished turns appear on their end date, active turns on their start date. Durations include waits and start at the selected period.'
        :'同一会话的追问默认归入原卡。切换工单号或明确提出新需求时尝试拆分。已结束轮次按结束日显示，进行中的按开始日显示。卡片时长包含 Codex 等待时间，跨夜轮次只计算筛选起点后的时间。'}</p>
      <h4>{t('工作区')}</h4>
      <p>{en?'Keywords suggest Work, Learning or Side projects. Unmatched tasks go to Inbox. Your manual choice takes priority.'
        :'根据标题和需求中的关键词自动分到工作、学习或副业，无法判断的留在收件箱。手动调整后，同一卡片以你的选择为准。'}</p>
      <h4>{t('如何判断进度')}</h4>
      <p>{en?'Status is inferred from the final reply. Interrupted or uncertain results need verification. OhMyBoard does not run tests.'
        :'进行中的对话实时更新。根据最终回复里的交付和测试描述推断完成状态。中断、验证不足或结论不明的记录归入待验证。此处没有重新执行测试。'}</p>
      <p>{en?'Edit the title, workspace or status in task details. You can also star or hide a task. Status is checked again on the next turn.'
        :'在详情中可纠正当前轮次的状态、重命名、收藏或隐藏工作。下轮对话将重新判断进度。'}</p>
      <h4>{t('数据留在本机')}</h4>
      <p>{en?'OhMyBoard reads local Codex sessions in read-only mode and skips subagents. Summaries stay in memory. Edits are stored locally and never written to Codex. Check summaries before sharing.'
        :'只读访问本机 Codex 会话库，跳过子任务。摘要仅在进程中处理。标题调整、收藏和隐藏等操作保存在本机，不会写入 Codex。摘要可能包含工作内容，分享前请检查。'}</p>
    </div>
  </>
}

function App() {
  const [mode,setMode] = usePreference('mode','light')
  const [theme,setTheme] = usePreference('theme','雾蓝')
  const [lang,setLang] = usePreference('lang','zh-CN')
  const [font,setFont] = usePreference('font','系统默认')
  const en = lang==='en'
  const t = text=>localLabel(text,lang)
  const count = (n,unit='项',noun='task') => n+' '+(en?noun+(n===1?'':'s'):unit)
  useEffect(()=>{document.documentElement.lang=lang},[lang])
  const [data,setData] = useState({cards:[],stats:{threads:0,turns:0}})
  const [stamp,setStamp] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [scope,setScope] = useState('today')
  const [status,setStatus] = useState('')
  const [ascending,setAscending] = useState(false)
  const [kind,setKind] = useState('')
  const [space,setSpace] = useState('')
  const [names,setNames] = useState(()=>JSON.parse(localStorage.getItem('spaces')) || defaults)
  const spaces = useMemo(()=>{
    const labels = en ? {work:'Work',learn:'Learning',side:'Side projects',inbox:'Inbox'} : defaults
    return Object.fromEntries(Object.entries(names).map(([id,n])=>[id,n===defaults[id]?labels[id]:n]))
  },[names,en])
  const [query,setQuery] = useState('')
  const [panel,setPanel] = useState('')
  const [sidebar,setSidebar] = useState(window.innerWidth>=1100)
  const [page,setPage] = useState('tasks')
  const [list,setList] = useState(()=>localStorage.getItem('view')!=='board')
  function changeView(value) {
    setStatus('')
    setList(value)
    localStorage.setItem('view',value?'list':'board')
  }
  const [edits,setEdits] = useState(()=>JSON.parse(localStorage.getItem('edits')||'{}'))
  const search = useRef(null)
  const syncing = useRef(false)

  async function sync(manual=false) {
    if (syncing.current) return
    syncing.current = true
    if (manual) setBusy(true)
    try {
      const result = await window.board.sync()
      if (result.error) setError(result.error)
      else {
        setData({cards:prepare(result.cards),stats:result.stats})
        setStamp(new Date())
        setError('')
      }
    } catch {setError('无法连接同步进程，请重试。')}
    finally {setBusy(false); syncing.current=false}
  }

  useEffect(()=>{
    const narrow=window.matchMedia('(max-width:1099px)')
    const resize = ()=>setSidebar(!narrow.matches)
    narrow.addEventListener('change',resize)
    sync()
    const timer = setInterval(sync,syncEvery)
    function keys(e) {
      if (e.key==='Escape' && !document.querySelector('select:open')) {setPanel('');setQuery('')}
      if (e.ctrlKey && e.key==='f') {e.preventDefault(); search.current?.focus()}
    }
    window.addEventListener('keydown',keys)
    return ()=>{narrow.removeEventListener('change',resize);clearInterval(timer);window.removeEventListener('keydown',keys)}
  },[])

  function update(id,patch) {
    const next = {...edits, [id]:{...edits[id],...patch}}
    setEdits(next)
    localStorage.setItem('edits',JSON.stringify(next))
  }
  function pickDay(day) {
    setPage('tasks')
    setKind('')
    pick(day===today?'today':day,'')
  }
  function pick(scope, filter=space) {
    setStatus('')
    setScope(scope);setSpace(filter);setQuery('');setPanel('')
    if (window.innerWidth<1100) setSidebar(false)
  }

  const today = dayKey(new Date())
  const first = monday(today)
  const custom = scope.startsWith('20')
  const day = custom ? scope : today
  const single = scope==='today'||custom
  const from = single?day:scope==='week'?first:''
  const to = single?day:today
  const cards = useMemo(()=>data.cards.map(c=>c.title==='未命名工作'?{...c,title:localLabel(c.title,lang)}:c),[data,lang])
  const all = useMemo(()=>snapshot(cards,'',today,edits),[cards,today,edits])
  const visible = all.filter(c=>!c.hidden).map(row=>({...row,spaceId:assign(row,spaces,edits)}))
  const days = activity(visible)
  const colors = Object.fromEntries(Object.keys(spaces).map((id,i)=>[id,palette[i%palette.length]]))
  const periods = [
    ['today','今天',CalendarDays,days[today]||0],
    ['week','本周',CalendarRange,visible.filter(r=>r.at>=new Date(first+'T00:00:00').valueOf()/1000).length],
    ['all','全部记录',All,visible.length],
    ['star','我的收藏',Star,visible.filter(r=>r.starred).length],
    ['hidden','已隐藏',Archive,all.length-visible.length]
  ]
  const title = periods.find(v=>v[0]===scope)?.[1] || day.replaceAll('-',' / ')
  const rows = useMemo(()=>snapshot(cards,from,to,edits).map(row=>({
    ...row, spaceId:assign(row,spaces,edits)
  })),[cards,from,to,edits,spaces])
  const filtered = rows.filter(r=>r.hidden===(scope==='hidden') && (scope!=='star'||r.starred))
  const matching = filtered.filter(r=>(!space || r.spaceId===space) && (!kind || kind===r.kind) &&
    (!query.trim() || [r.title,spaces[r.spaceId],r.kind,t(r.kind),...r.topics,...r.topics.map(t),r.pr?'PR #'+r.pr:'',...r.events.map(e=>e.note)].join(' ').toLowerCase().includes(query.trim().toLowerCase())))
  const shown = matching.filter(r=>!status || r.state===status)
  if (ascending && list) shown.reverse()
  const detail = rows.find(r=>r.id===panel)
  const card = row=><Card key={row.id} row={row} label={spaces[row.spaceId]} color={colors[row.spaceId]||'#959595'} list={list} showDate={!single}
    change={state=>update(row.id,{state:state===row.last.state?'':state,revision:row.last.id+row.last.state})}
    toggle={()=>update(row.id,{state:row.state==='done'?(row.last.state==='done'?'review':''):'done',revision:row.last.id+row.last.state})}
    open={()=>setPanel(row.id)} star={()=>update(row.id,{starred:!row.starred})}/>
  const loading = !stamp && !error
  const moveDay = delta => {const d=offset(day,delta);pick(d===today?'today':d)}

  const tasks = page==='tasks'
  return <Language.Provider value={{lang,en,t,count}}>
  <div data-mode={mode} data-neutral={theme==='无主题色'} className={'app '+(tasks&&sidebar?'expand':'')} style={{'--base':themes[theme],fontFamily:fonts[font]}}>
    <nav className="rail" aria-label={t('主菜单')}>
      <div className="logo"><img src={mark} alt="OhMyBoard"/></div>
      {Object.entries(pages).map(([id,[name,Icon]])=>
        <button key={id} className={'nav-'+id} aria-label={t(name)} aria-current={page===id?'page':undefined}
          onClick={()=>{setPage(id);setPanel('')}}><Icon size={21}/></button>)}
      <button aria-label={t('同步说明')} onClick={()=>setPanel('help')}><CircleHelp size={20}/></button>
    </nav>
    {tasks && sidebar && <aside>
      <div className="brand"><strong>OhMyBoard</strong></div>
      <div className="sideScroll">
      <div className="activity">
      <div className="stats">
        {[[visible.length,'工作记录'],[visible.filter(r=>r.state==='done').length,'已完成'],[Object.keys(days).length,'活跃天数']].map(([v,k])=>
          <div key={k}><strong>{loading?'–':v}</strong><span>{t(k)}</span></div>)}
      </div>
      <Heatmap days={days} today={today} selected={single?day:''} pick={d=>pick(d===today?'today':d)}/>
      <div className="legend">{t('近 16 周')}<span className="spacer"/>{t('少')}{[0,1,2,3,4].map(n=><i key={n} data-level={n}/>)}{t('多')}</div>
      </div>
      <div className="range">{periods.map(([id,n,Icon,num])=>
        <button key={id} aria-label={t(n)} className={scope===id?'chosen':''} onClick={()=>pick(id,id==='star'||id==='hidden'?'':space)}><Icon/>{t(n)}<em>{num}</em></button>)}</div>
      <div className="asideTitle">{t('任务分类')}</div>
      <div className="kinds">{['开发','修复','排查','设计','其他'].map(k=>
        <button key={k} className="kind" data-kind={k} aria-label={(en?'Filter by ':'筛选')+t(k)} aria-pressed={kind===k}
          onClick={()=>{setStatus('');setKind(kind===k?'':k);if(window.innerWidth<1100)setSidebar(false)}}>{t(k)}</button>)}</div>
      <div className="asideTitle">{en?'Workspaces':'工作区'} <span>{Object.keys(spaces).length}</span>
        <IconButton icon={Plus} size={16} label={t('管理工作区')} onClick={()=>setPanel('spaces')}/></div>
      <div className="spaces">{Object.entries(spaces).map(([id,n])=>{
        const Icon = workspaceIcons[id] || ListTree
        return <button key={id} className={space===id?'chosen':''} onClick={()=>pick(scope,space===id?'':id)}>
          <Icon style={{color:colors[id]}}/><span>{n}</span><em>{filtered.filter(r=>r.spaceId===id).length}</em></button>})}</div>
      </div>
      <div className="asideFoot">
        <button className={'sync '+(error?'bad':'')} onClick={()=>setPanel('help')} title={t('查看同步说明')}>
          <i/>Codex {t(error?'连接异常':loading?'同步中':'已连接')}<span>{stamp && clock(stamp)+(en?'':' 同步')}</span>
        </button>

      </div>
    </aside>}
    <main>
      <div className="toolbar">
        {tasks && <IconButton label={t(sidebar?'收起侧栏':'展开侧栏')} icon={sidebar?PanelLeftClose:PanelLeftOpen} onClick={()=>setSidebar(!sidebar)}/>}
        {!tasks ? <><h1>{t(pages[page][0])}</h1><span className="spacer"/></> : <>
        <h1>{t(title)}</h1>
        {kind && <button className="filterChip" title={t('取消分类筛选')} onClick={()=>setKind('')}>{t(kind)}<X size={13}/></button>}
        {space && <button className="filterChip" title={t('取消工作区筛选')} onClick={()=>setSpace('')}><span>{spaces[space]}</span><X size={13}/></button>}
        {single && <div className="dates">
          <IconButton icon={ChevronLeft} label={t('前一天')} size={16} onClick={()=>moveDay(-1)}/>
          <span>{custom?t('返回今天'):labelDate(day,en)}<button aria-label={t(custom?'回到今天':'日历')} title={t(custom?'回到今天':'日历')} onClick={()=>custom?pick('today',''):setPage('calendar')}/></span>
          <button title={t('后一天')} className="icon" disabled={day>=today} onClick={()=>moveDay(1)}><ChevronRight size={16}/></button>
        </div>}
        <span className="spacer"/>
        <IconButton icon={RefreshCw} size={16} className={busy||loading?'spin':''} label={t('立即同步')} onClick={()=>sync(true)}/>
        <label className="search"><Search size={16}/><input ref={search} value={query} onChange={e=>setQuery(e.target.value)}
          placeholder={t('搜索工作')} aria-label={t('搜索工作')}/>{query?<IconButton label={t('清空搜索')} icon={X} size={14} onClick={()=>setQuery('')}/>:<kbd>Ctrl F</kbd>}</label>
        <div className="switch">
          <IconButton icon={Columns3} label={t('看板视图')} selected={!list} onClick={()=>changeView(false)} size={16}/>
          <IconButton icon={List} label={t('列表视图')} selected={list} onClick={()=>changeView(true)} size={17}/>
        </div>
        </>}
        <WindowControls/>
      </div>
      {error && <div className="warning">{t(error)} {stamp && t('当前显示上次同步的数据。')}<button onClick={()=>sync(true)}>{t('重试')}</button></div>}
      {tasks && list && !loading && <Progress rows={matching} status={status} select={setStatus}/>}
      {page==='design'?<Design mode={mode} setMode={setMode} theme={theme} setTheme={setTheme} font={font} setFont={setFont} setLang={setLang}/>
      :page==='calendar'?<Calendar rows={visible} colors={colors} today={today} pickDay={pickDay}/>
      :page==='insights'?<Insights lang={lang} rows={visible} today={today} spaces={spaces} pickDay={pickDay}/>
      :loading?<div className="placeholder"><RefreshCw className="rotating" size={24} />{t('正在读取本机 Codex 会话…')}</div>
      :page==='brief'?<Brief cards={cards} edits={edits} spaces={spaces} today={today} lang={lang} initialDay={day} initialSpace={space} initialWeek={scope==='week'}/>
      :!shown.length?<div className="placeholder"><History size={30}/>{t(status?'该状态下暂无任务':query?'没有找到匹配的工作':scope==='star'?'点击卡片上的星标收藏工作':scope==='hidden'?'没有隐藏的记录':'这段时间没有工作记录')}
        {status?<button onClick={()=>setStatus('')}>{t('全部任务')}</button>:(scope!=='all'||space||kind||query) && <button onClick={()=>{setKind('');pick('all','')}}>{t('查看全部记录')}</button>}</div>
      :list?<div className="list" key={scope+space+kind+status}>
        <div className="headings">
          <span>{t('工作内容')} <small>{shown.length}</small></span>
          <span>{t('标签')}</span><span>{t('工作区')}</span><span>{t('状态')}</span>
          <button onClick={()=>setAscending(!ascending)} title={t(ascending?'按最新排序':'按最早排序')}>
            {t('更新时间')}{ascending?<ArrowUp size={13}/>:<ArrowDown size={13}/>}
          </button>
        </div>
        {shown.map(card)}
      </div>
      :<div className="board" key={scope+space}>{Object.keys(states).map(s=>{
        const group=shown.filter(r=>r.state===s)
        return <section key={s} className={'lane '+s}>
          <div className="laneTop"><State state={s}/><b>{group.length}</b></div>
          <div className="stack">{group.length?group.map(card):<div className="empty">{s==='done'?<CheckCheck/>:<CircleDashed/>}{en?{active:'No tasks in progress',review:'Nothing to verify',done:'No completed tasks'}[s]:'暂无'+states[s].name+'的工作'}</div>}</div>
        </section>
      })}</div>}
    </main>
    {(detail||panel==='help'||panel==='spaces') && <div className="veil" onClick={()=>setPanel('')}>
      <div className="drawer" role="dialog" aria-label={t(detail?'工作详情':panel==='spaces'?'管理工作区':'同步说明')} onClick={e=>e.stopPropagation()}>
        {panel==='spaces'?<SpaceManager spaces={spaces} close={()=>setPanel('')} save={next=>{
          const saved = Object.fromEntries(Object.entries(next).map(([id,n])=>[id,n===spaces[id]?names[id]:n]))
          setNames(saved)
          localStorage.setItem('spaces',JSON.stringify(saved))
          if (!next[space]) setSpace('')
        }}/>:detail?<Detail spaces={spaces} key={detail.id} row={detail} close={()=>setPanel('')} update={p=>update(detail.id,p)}/>:<Help stats={data.stats} close={()=>setPanel('')}/>}
      </div>
    </div>}
  </div>
  </Language.Provider>
}
createRoot(document.getElementById('root')).render(<App/>)
