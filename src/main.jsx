import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Archive, ArchiveRestore, ArrowUpRight, CalendarDays, CalendarRange, Check, CheckCheck,
  ChevronLeft, ChevronRight, CircleCheck, CircleDashed, CircleHelp, CirclePause, Columns3, Clock3, GitPullRequest, FilePenLine,
  ListTree, Plus, Trash2, History, Layers as All, List, MessageSquare, Minus, PanelLeft, Pencil,
  RefreshCw, Search, Maximize2, Star, X
} from 'lucide-react'
import { activity, assign, defaults, elapsed, summary, atDate, clock, dayKey, monday, offset, prepare, snapshot } from './data.mjs'
import './style.css'
import mark from './mark.svg'

const states = {
  active:{ name:'进行中', icon:CircleDashed },
  review:{ name:'待验证', icon:CirclePause },
  done:{ name:'已完成', icon:CircleCheck }
}
const palette = ['#caabfe','#73c8b4','#7eb4f7','#ed9e7a','#e38aa9','#abc77d','#e6bf67']
const themes = {雾蓝:'#88baff',紫藤:'#b6a2ff',蔷薇:'#f697bc',珊瑚:'#ff9878',暖金:'#f8c459',薄荷:'#70d8b2'}
const weekday = '星期日 星期一 星期二 星期三 星期四 星期五 星期六'.split(' ')
const labelDate = day => {
  const d = atDate(day)
  return (d.getMonth()+1) + ' 月 ' + d.getDate() + ' 日 · ' + weekday[d.getDay()]
}
const syncEvery = 10000

function IconButton({label,icon:Icon,selected,onClick,className='',size=18}) {
  return <button title={label} aria-label={label} className={'icon '+className+(selected?' selected':'')} onClick={onClick}><Icon size={size}/></button>
}

function WindowControls() {
  return <div className="traffic">
    {[[X,'close','关闭'],[Minus,'minimize','最小化'],[Maximize2,'maximize','最大化或还原']].map(([Icon,a,label])=>
      <IconButton key={a} icon={Icon} size={9} label={label} onClick={()=>window.board.windowAction(a)}/>)}
  </div>
}

function Heatmap({days,today,selected,pick}) {
  const start = offset(monday(today), -15*7)
  return <div className="heatmap">
    {Array.from({length:112}, (_,i) => {
      const day = offset(start,i)
      const n = days[day] || 0
      return <button key={day} disabled={day>today} className={selected===day?'marked':''}
        data-level={!n?0:n<2?1:n<4?2:n<7?3:4} title={day+' · '+n+' 项工作'} onClick={()=>pick(day)}/>
    })}
  </div>
}

function State({state}) {
  const {icon:Icon,name} = states[state]
  return <span className={'state '+state}><Icon size={17}/>{name}</span>
}

function Topics({row, full=false}) {
  return <div className="topics">
    <span className="kind" data-kind={row.kind}>{row.kind}</span>
    {row.topics.slice(0,full?7:2).map(tag=><span key={tag} className="tag" data-tag={tag}>{tag}</span>)}
  </div>
}

function Card({row, label, color, showDate, list, open, star, toggle}) {
  const done = row.state==='done'
  const mark = done?'取消完成':'标记完成'
  return <article className={'card '+row.state} onClick={open} tabIndex="0" role="button"
    onKeyDown={e=>{if(e.target===e.currentTarget && e.key==='Enter') open()}}>
    <div className="cardTop">
      <button className="tick" aria-label={mark} title={mark} onClick={e=>{e.stopPropagation();toggle()}}><Check size={12}/></button>
      <h3>{row.title}</h3>
      <IconButton label={row.starred?'取消收藏':'收藏'} size={15} icon={Star} className={'star '+(row.starred?'on':'')}
        onClick={e=>{e.stopPropagation();star()}}/>
    </div>
    <div className="copy"><p>{summary(row)}</p></div>
    <div className="meta">
      <span className="spaceTag"><i style={{background:color}}/>{label}</span>
      <span title="Codex 轮次累计时长，包含等待"><Clock3 size={13}/>Codex {elapsed(row.seconds)}</span>
      <span title="所选日期内的对话轮次"><MessageSquare size={13}/>{row.events.length} 轮</span>
    </div>
    <div className="evidence">
      {list && <State state={row.state}/>}
      <time>{showDate && row.day.slice(5).replace('-','/')+' '}{row.time} {row.last.state==='active'?'开始':'更新'}</time>
      {row.pr?<span><GitPullRequest size={13}/>PR #{row.pr}</span>
        :row.changes>0?<span><FilePenLine size={13}/>{row.changes} 次变更</span>:null}
    </div>
    <Topics row={row}/>
  </article>
}

function SpaceManager({spaces,save,close}) {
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
    <div className="drawerHeader">管理工作区<span className="spacer"/><IconButton icon={X} label="关闭管理" onClick={close}/></div>
    <form className="manager" onSubmit={submit}>
      <p>可以修改默认名称。自建工作区会自动收录标题包含该名称的工作，也可以在卡片详情中调整归属。</p>
      {Object.entries(names).map(([id,name])=><div key={id}>
        <ListTree size={17}/><input aria-label={'工作区名称 '+name} value={name} maxLength="20" onChange={e=>setNames({...names,[id]:e.target.value})}/>
        {!defaults[id] && <button type="button" title="移除工作区，保留记录" onClick={()=>{const rest={...names};delete rest[id];setNames(rest)}}><Trash2 size={15}/></button>}
      </div>)}
      <div><Plus size={17}/><input autoFocus placeholder="新增工作区" maxLength="20" value={extra} onChange={e=>setExtra(e.target.value)}/></div>
      <p>{valid?'移除自建工作区后，原记录按默认规则归类。':'名称不能为空或重复。'}</p>
      <button className="primary" disabled={!valid}>保存工作区</button>
    </form>
  </>
}

function Detail({row,spaces,update,close}) {
  const [editing, setEditing] = useState(false)
  const [failed, setFailed] = useState(false)
  const {last} = row
  return <>
    <div className="drawerHeader"><span>工作详情</span><span className="spacer"/>
      <IconButton icon={Star} label={row.starred?'取消收藏':'收藏'} className={row.starred?'on':''} onClick={()=>update({starred:!row.starred})}/>
      <IconButton icon={row.hidden?ArchiveRestore:Archive} label={row.hidden?'恢复记录':'隐藏记录'} onClick={()=>{update({hidden:!row.hidden}); close()}}/>
      <IconButton icon={X} label="关闭详情" onClick={close}/>
    </div>
    <div className="detail">
      <div className="sub"><span className="kind" data-kind={row.kind}>{row.kind}</span><label>工作区 <select aria-label="选择工作区" value={row.spaceId} onChange={e=>update({space:e.target.value})}>
        {Object.entries(spaces).map(([id,n])=><option key={id} value={id}>{n}</option>)}
      </select></label></div>
      {editing?<form onSubmit={e=>{
        e.preventDefault()
        const title = e.target.elements.title.value.trim()
        if (title) update({title})
        setEditing(false)
      }}>
        <input name="title" aria-label="工作标题" autoFocus maxLength="80" defaultValue={row.title}/>
        <button title="保存"><Check size={17}/></button>
      </form>:<h2>{row.title}<IconButton label="编辑标题" icon={Pencil} size={15} onClick={()=>setEditing(true)}/></h2>}
      <div className="choices">{Object.keys(states).map(s=><button key={s}
        className={row.state===s?'chosen':''}
        onClick={()=>update({state:s===last.state?'':s,revision:last.id+last.state})}><State state={s}/></button>)}</div>
      <p className="why">{row.manual?'已手动调整本轮状态 · ':''}{last.reason}
        {row.manual && <button onClick={()=>update({state:''})}>恢复自动</button>}
      </p>
      <Topics row={row} full/>
      <p className="duration"><Clock3 size={14}/> Codex 累计 {elapsed(row.seconds)}，含等待时间</p>
      <h4>对话进展 <b>{row.events.length}</b></h4>
      {[...row.events].reverse().map(e=><section key={e.id} className={'event '+e.state}>
        <div>{e.day}　{e.time} {e.changes>0 && <span>·　{e.changes} 次文件变更</span>}</div>
        <p>{e.note}</p>
      </section>)}
    </div>
    <div className="drawerFooter">
      {failed && <span>请检查 Codex 桌面版是否已安装</span>}
      <button className="primary" onClick={async()=>setFailed(!await window.board.openThread(row.thread))}>在 Codex 中打开 <ArrowUpRight size={16}/></button>
    </div>
  </>
}

function Help({stats,close}) {
  return <>
    <div className="drawerHeader"><span>同步说明</span><span className="spacer"/><IconButton icon={X} label="关闭说明" onClick={close}/></div>
    <div className="detail help">
      <h2>Codex 本地同步</h2>
      <p>已读取 {stats.threads} 个主会话，共 {stats.turns} 轮对话。运行期间每 {syncEvery/1000} 秒同步一次，关闭后下次启动自动补录。</p>
      <h4>一项工作，一张卡片</h4>
      <p>同一会话的追问默认归入原卡。切换工单号或明确提出新需求时尝试拆分。已结束轮次按结束日显示，进行中的按开始日显示。卡片时长包含 Codex 等待时间，跨夜轮次只计算筛选起点后的时间。</p>
      <h4>工作区</h4>
      <p>根据标题和需求中的关键词自动分到工作、学习或副业，无法判断的留在收件箱。手动调整后，同一卡片以你的选择为准。</p>
      <h4>如何判断进度</h4>
      <p>进行中的对话实时更新。根据最终回复里的交付和测试描述推断完成状态。中断、验证不足或结论不明的记录归入待验证。此处没有重新执行测试。</p>
      <p>在详情中可纠正当前轮次的状态、重命名、收藏或隐藏工作。下轮对话将重新判断进度。</p>
      <h4>数据留在本机</h4>
      <p>只读访问本机 Codex 会话库，跳过子任务。摘要仅在进程中处理。标题调整、收藏和隐藏等操作保存在本机，不会写入 Codex。摘要可能包含工作内容，分享前请检查。</p>
    </div>
  </>
}

function App() {
  const [theme,setTheme] = useState(()=>localStorage.getItem('theme') || '雾蓝')
  const [data,setData] = useState({cards:[],stats:{threads:0,turns:0}})
  const [stamp,setStamp] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [scope,setScope] = useState('today')
  const [space,setSpace] = useState('')
  const [spaces,setSpaces] = useState(()=>JSON.parse(localStorage.getItem('spaces')) || defaults)
  const [query,setQuery] = useState('')
  const [panel,setPanel] = useState('')
  const [sidebar,setSidebar] = useState(window.innerWidth>=1100)
  const [list,setList] = useState(false)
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
      if (e.key==='Escape') {setPanel('');setQuery('')}
      if (e.ctrlKey && e.key==='f') {e.preventDefault(); search.current.focus()}
    }
    window.addEventListener('keydown',keys)
    return ()=>{narrow.removeEventListener('change',resize);clearInterval(timer);window.removeEventListener('keydown',keys)}
  },[])

  function update(id,patch) {
    const next = {...edits, [id]:{...edits[id],...patch}}
    setEdits(next)
    localStorage.setItem('edits',JSON.stringify(next))
  }
  function pick(scope, filter=space) {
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
  const all = useMemo(()=>snapshot(data.cards,'',today,edits),[data,today,edits])
  const visible = all.filter(c=>!c.hidden)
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
  const rows = useMemo(()=>snapshot(data.cards,from,to,edits).map(row=>({
    ...row, spaceId:assign(row,spaces,edits)
  })),[data,from,to,edits,spaces])
  const filtered = rows.filter(r=>r.hidden===(scope==='hidden') && (scope!=='star'||r.starred))
  const shown = filtered.filter(r=>(!space || r.spaceId===space) &&
    (!query.trim() || [r.title,spaces[r.spaceId],r.kind,...r.topics,r.pr?'PR #'+r.pr:'',...r.events.map(e=>e.note)].join(' ').toLowerCase().includes(query.trim().toLowerCase())))
  const detail = rows.find(r=>r.id===panel)
  const card = row=><Card key={row.id} row={row} label={spaces[row.spaceId]} color={colors[row.spaceId]||'#959595'} list={list} showDate={!single}
    toggle={()=>update(row.id,{state:row.state==='done'?(row.last.state==='done'?'review':''):'done',revision:row.last.id+row.last.state})}
    open={()=>setPanel(row.id)} star={()=>update(row.id,{starred:!row.starred})}/>
  const loading = !stamp && !error
  const moveDay = delta => {const d=offset(day,delta);pick(d===today?'today':d)}

  return <div className={'app '+(sidebar?'expand':'')} style={{'--accent':themes[theme]}}>
    {sidebar && <aside>
      <div className="brand"><WindowControls/><strong><img src={mark} alt=""/>OhMyBoard</strong>
        <IconButton label="收起侧栏" icon={PanelLeft} onClick={()=>setSidebar(false)}/>
      </div>
      <div className="sideScroll">
      <div className="activity">
      <div className="stats">
        {[[visible.length,'工作记录'],[visible.filter(r=>r.state==='done').length,'已完成'],[Object.keys(days).length,'活跃天数']].map(([v,k])=>
          <div key={k}><strong>{loading?'–':v}</strong><span>{k}</span></div>)}
      </div>
      <Heatmap days={days} today={today} selected={single?day:''} pick={d=>pick(d===today?'today':d)}/>
      <div className="legend">近 16 周<span className="spacer"/>少{[0,1,2,3,4].map(n=><i key={n} data-level={n}/>)}多</div>
      </div>
      <div className="range">{periods.map(([id,n,Icon,count])=>
        <button key={id} aria-label={n} className={scope===id?'chosen':''} onClick={()=>pick(id,id==='star'||id==='hidden'?'':space)}><Icon/>{n}<em>{count}</em></button>)}</div>
      <div className="asideTitle">工作区 <span>{Object.keys(spaces).length}</span>
        <IconButton icon={Plus} size={16} label="管理工作区" onClick={()=>setPanel('spaces')}/></div>
      <div className="spaces">{Object.entries(spaces).map(([id,n])=>
        <button key={id} className={space===id?'chosen':''} onClick={()=>pick(scope,space===id?'':id)}>
          <ListTree style={{color:colors[id]}}/><span>{n}</span><em>{filtered.filter(r=>r.spaceId===id).length}</em></button>)}</div>
      </div>
      <div className="themes" role="group" aria-label="主题色">
        主题色<span className="spacer"/>
        {Object.entries(themes).map(([name,color])=><button key={name} title={name} aria-label={name}
          aria-pressed={theme===name} style={{'--swatch':color}}
          onClick={()=>{setTheme(name);localStorage.setItem('theme',name)}}>
          {theme===name && <Check size={11}/>}</button>)}
      </div>
      <div className="asideFoot">
        <button className={'sync '+(error?'bad':'')} onClick={()=>setPanel('help')} title="查看同步说明">
          <i/>Codex {error?'连接异常':loading?'同步中':'已连接'}<span>{stamp && clock(stamp)+' 同步'}</span>
        </button>
        <IconButton icon={CircleHelp} size={16} label="同步说明" onClick={()=>setPanel('help')}/>
      </div>
    </aside>}
    <main>
      <div className="toolbar">
        {!sidebar && <><WindowControls/><IconButton label="展开侧栏" icon={PanelLeft} onClick={()=>setSidebar(true)}/></>}
        <h1>{title}</h1><span className="total">{shown.length} 项</span>
        {space && <button className="filterChip" title="取消工作区筛选" onClick={()=>setSpace('')}><span>{spaces[space]}</span><X size={13}/></button>}
        {single && <div className="dates">
          <IconButton icon={ChevronLeft} label="前一天" size={16} onClick={()=>moveDay(-1)}/>
          <span>{custom?'返回今天':labelDate(day)}<button aria-label="回到今天" onClick={()=>pick('today','')}/></span>
          <button title="后一天" className="icon" disabled={day>=today} onClick={()=>moveDay(1)}><ChevronRight size={16}/></button>
        </div>}
        <span className="spacer"/>
        <IconButton icon={RefreshCw} size={16} className={busy||loading?'spin':''} label="立即同步" onClick={()=>sync(true)}/>
        <label className="search"><Search size={16}/><input ref={search} value={query} onChange={e=>setQuery(e.target.value)}
          placeholder="搜索工作" aria-label="搜索工作"/>{query?<IconButton label="清空搜索" icon={X} size={14} onClick={()=>setQuery('')}/>:<kbd>Ctrl F</kbd>}</label>
        <div className="switch">
          <IconButton icon={Columns3} label="看板视图" selected={!list} onClick={()=>setList(false)} size={16}/>
          <IconButton icon={List} label="列表视图" selected={list} onClick={()=>setList(true)} size={17}/>
        </div>
      </div>
      {error && <div className="warning">{error} {stamp && '当前显示上次同步的数据。'}<button onClick={()=>sync(true)}>重试</button></div>}
      {loading?<div className="placeholder"><RefreshCw className="rotating" size={24}/>正在读取本机 Codex 会话…</div>
      :!shown.length?<div className="placeholder"><History size={30}/>{query?'没有找到匹配的工作':scope==='star'?'点击卡片上的星标收藏工作':scope==='hidden'?'没有隐藏的记录':'这段时间没有工作记录'}
        {(scope!=='all'||space||query) && <button onClick={()=>pick('all','')}>查看全部记录</button>}</div>
      :list?<div className="list" key={scope+space}>{shown.map(card)}</div>
      :<div className="board" key={scope+space}>{Object.keys(states).map(s=>{
        const group=shown.filter(r=>r.state===s)
        return <section key={s} className={'lane '+s}>
          <div className="laneTop"><State state={s}/><b>{group.length}</b></div>
          <div className="stack">{group.length?group.map(card):<div className="empty">{s==='done'?<CheckCheck/>:<CircleDashed/>}暂无{states[s].name}的工作</div>}</div>
        </section>
      })}</div>}
    </main>
    {(detail||panel==='help'||panel==='spaces') && <div className="veil" onClick={()=>setPanel('')}>
      <div className="drawer" role="dialog" aria-label={detail?'工作详情':'同步说明'} onClick={e=>e.stopPropagation()}>
        {panel==='spaces'?<SpaceManager spaces={spaces} close={()=>setPanel('')} save={next=>{
          setSpaces(next)
          localStorage.setItem('spaces',JSON.stringify(next))
          if (!next[space]) setSpace('')
        }}/>:detail?<Detail spaces={spaces} key={detail.id} row={detail} close={()=>setPanel('')} update={p=>update(detail.id,p)}/>:<Help stats={data.stats} close={()=>setPanel('')}/>}
      </div>
    </div>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
