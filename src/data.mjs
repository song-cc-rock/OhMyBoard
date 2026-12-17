import { localLabel } from './labels.mjs'

export const pad = n => String(n).padStart(2, '0')
export const dayKey = date => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
export const atDate = day => new Date(day + 'T12:00:00')
export function offset(day, days) {
  const d = atDate(day)
  d.setDate(d.getDate() + days)
  return dayKey(d)
}
export const monday = day => offset(day, -((atDate(day).getDay() + 6) % 7))
export const clock = date => pad(date.getHours()) + ':' + pad(date.getMinutes())

export function elapsed(seconds, lang='zh-CN') {
  const en = lang==='en'
  if (seconds < 60) return Math.max(1,seconds)+(en?'s':' 秒')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return minutes+(en?'m':' 分')
  const hours = Math.floor(minutes / 60)
  if (en) return hours+'h'+(minutes%60 ? ' '+minutes%60+'m' : '')
  return hours+' 时 '+minutes%60+' 分'
}

export function summary(row, lang='zh-CN') {
  if (row.last.state==='active') {
    if (lang==='en') return row.changes ? 'Codex is editing files. Results will sync automatically.' : 'Codex is working. Results will sync automatically.'
    return row.changes ? 'Codex 正在修改文件，完成后自动同步结果。' : 'Codex 正在处理，完成后自动同步结果。'
  }
  if (row.note===row.last.reason) return localLabel(row.note,lang)
  const sentences = row.note.replace(/^我已经/,'已').replace(/^我已/,'已').split(/(?<=[。！？])/)
  const first = sentences[0]
  return first.length>=15 || !sentences[1] || /^(提交号|提交及|仓库地址)/.test(sentences[1].trim()) ? first : first+sentences[1]
}

export function prepare(cards) {
  return cards.map(c => ({ ...c, events: c.events.map(e => {
    const date = new Date(e.at * 1000)
    return { ...e, day:dayKey(date), time:clock(date) }
  }) }))
}

// 日期筛选按当天最后一轮呈现，避免后续结论覆盖早先的进展。
export function snapshot(cards, from, to, edits) {
  const rows = []
  const since = from ? new Date(from+'T00:00:00').valueOf()/1000 : 0
  const now = Math.floor(Date.now()/1000)
  for (const c of cards) {
    const events = c.events.filter(e => e.day >= from && e.day <= to)
    if (!events.length) continue
    const last = events.at(-1)
    const edit = edits[c.id] || {}
    const manual = edit.revision === last.id + last.state ? edit.state : ''
    const latest = [...events].reverse()
    const topics = [...new Set([...(c.topics||[]), ...latest.flatMap(e=>e.topics||[])])]
    topics.sort((a,b)=>Number(a==='AI 助手')-Number(b==='AI 助手'))
    const pr = latest.find(e=>e.pr)?.pr
    const changes = events.reduce((n,e)=>n+(e.changes||0),0)
    // 跨午夜时，今天只计算本地零点以后经过的轮次时间。
    const seconds = events.reduce((n,e)=>{
      const active = e.state==='active'
      const span = active ? now-e.start : e.seconds||0
      return n+Math.max(0,Math.min(span,(active?now:e.at)-since))
    },0)
    rows.push({ ...c, ...last, id:c.id, title:edit.title || c.title,
      last, state:manual || last.state, manual, events, topics, pr, changes, seconds,
      hidden:!!edit.hidden, starred:!!edit.starred })
  }
  return rows.sort((a,b) => b.at - a.at)
}

export const defaults = {work:'工作', learn:'学习', side:'副业', inbox:'收件箱'}
export function assign(row, spaces, edits) {
  const saved = edits[row.id]?.space
  if (spaces[saved]) return saved
  return Object.keys(spaces).find(id => !defaults[id] && row.title.includes(spaces[id])) || row.space
}

export function activity(cards) {
  const days = {}
  for (const card of cards) {
    for (const day of new Set(card.events.map(e => e.day))) days[day] = (days[day] || 0) + 1
  }
  return days
}
