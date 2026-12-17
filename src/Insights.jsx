import React from 'react'
import { ChartColumn, Layers, CircleCheck } from 'lucide-react'
import { activity, atDate, offset } from './data.mjs'
import './insights.css'

const shortDate = day => day.slice(5).replace('-', '/')

export default function Insights({rows, today, spaces, pickDay, lang}) {
  const en = lang==='en'
  const states = [
    ['active',en?'In progress':'进行中','var(--blue)'],
    ['review',en?'To verify':'待验证','var(--orange)'],
    ['done',en?'Done':'已完成','var(--green)']
  ]
  const unit = n => en ? (n===1?'task':'tasks') : '项工作'
  const weekdays = en ? ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] : ['周日','周一','周二','周三','周四','周五','周六']
  const days = Array.from({length:7}, (_,i)=>offset(today,i-6))
  // 汇总按卡片计数，柱状图按日去重，同一项工作可以出现在不同日期。
  const recent = rows.filter(r=>r.events.some(e=>e.day>=days[0] && e.day<=today))
  const counts = activity(recent)
  const peak = Math.max(1, ...days.map(d=>counts[d] || 0))
  const total = recent.length
  const share = (n,base=total) => (base ? n / base * 100 : 0) + '%'
  const groups = Object.entries(spaces).map(([id,name])=>({
    id, name, count:recent.filter(r=>r.spaceId===id).length
  })).filter(g=>g.count).sort((a,b)=>b.count-a.count)
  const status = states.map(([id,label,color])=>({
    id, label, color, count:recent.filter(r=>r.state===id).length
  }))
  const [active,review,done] = status

  return <div className="insights">
    <section className="insightsOverview">
      <h2><ChartColumn size={18}/>{en?'Last 7 days':'近 7 天'}<small>{shortDate(days[0])} – {shortDate(today)}</small></h2>
      <div className="insightsTotal"><strong>{total}</strong> {unit(total)}
        <small>{total
          ? (en?'Each task counts once. Select a day to see its tasks.':'跨天工作只计一次，点击日期查看当天记录')
          : (en?'No tasks in the last 7 days.':'最近 7 天暂无工作记录')}</small>
      </div>
      <div className="insightsChart">
        {days.map(day=>{
          const n = counts[day] || 0
          return <button key={day} aria-current={day===today?'date':undefined}
            title={day+' · '+n+' '+unit(n)} onClick={()=>pickDay(day)}>
            <strong>{n}</strong>
            <span className="insightsColumn"><i style={{height:share(n,peak)}}/></span>
            {day===today?(en?'Today':'今天'):weekdays[atDate(day).getDay()]}
            <small>{shortDate(day)}</small>
          </button>
        })}
      </div>
    </section>
    <section>
      <h2><Layers size={18}/>{en?'Tasks by workspace':'工作区分布'}</h2>
      {groups.map(g=><div key={g.id} className="insightsSpace">
        <span title={g.name}>{g.name}</span>
        <div className="insightsTrack"><i style={{width:share(g.count)}}/></div>
        <strong>{g.count}{en?'':' 项'}</strong>
      </div>)}
      {!total && <small>{en?'Workspaces appear after tasks sync.':'同步到工作后，将在这里显示所属工作区。'}</small>}
    </section>
    <section>
      <h2><CircleCheck size={18}/>{en?'Current status':'当前进度'}</h2>
      <div className="insightsProgress">
        <div className="insightsRing" style={total ? {
          '--active-end':share(active.count), '--review-end':share(active.count+review.count)
        } : {background:'var(--soft)'}}>
          <div>
            <strong>{total ? Math.round(done.count/total*100)+'%' : '–'}</strong>
            <small>{en?'Done':'已完成'}</small>
          </div>
        </div>
        <div className="insightsLegend">
          {status.map(s=><div key={s.id} className="insightsState">
            <i style={{background:s.color}}/>{s.label}<strong>{s.count}{en?'':' 项'}</strong>
          </div>)}
        </div>
      </div>
    </section>
  </div>
}
