import test from 'node:test'
import assert from 'node:assert/strict'
import { prepare, assign, defaults, activity, snapshot, monday, offset, elapsed, summary } from '../src/data.mjs'

const events = ['2026-12-16T22:30', '2026-12-16T23:45', '2026-12-17T00:05']
  .map((time, i) => ({id:String(i), state:i===2?'done':'review', at:new Date(time).valueOf()/1000}))
const cards = prepare([{id:'a',title:'修复导出',events}])
test('按本地日期去重，同一工作跨天只保留每天最后进展', () => {
  assert.deepEqual(activity(cards), {'2026-12-16':1, '2026-12-17':1})
  const [row] = snapshot(cards,'2026-12-16','2026-12-16',{})
  assert.equal(row.state,'review')
  assert.equal(row.events.length,2)
  assert.equal(row.time,'23:45')
  assert.equal(snapshot(cards,'','2026-12-17',{})[0].state,'done')
})
test('状态纠正仅对指定轮次生效，标题和收藏跨轮次保留', () => {
  const edits = {a:{state:'active', revision:'1review',title:'新标题',starred:true}}
  assert.equal(snapshot(cards,'','2026-12-16',edits)[0].state,'active')
  const [row] = snapshot(cards,'','2026-12-17',edits)
  assert.equal(row.state,'done')
  assert.equal(row.title,'新标题')
  assert.ok(row.starred)
})
test('本周从周一开始，可跨年翻日', () => {
  assert.equal(monday('2027-01-03'),'2026-12-28')
  assert.equal(offset('2026-12-31',1),'2027-01-01')
})
test('跨夜轮次按当天零点截取时间', () => {
  const data = prepare([{id:'x',events:[{...events[2],seconds:36000}]}])
  assert.equal(snapshot(data,'2026-12-17','2026-12-17',{})[0].seconds,300)
  assert.equal(snapshot(data,'','2026-12-17',{})[0].seconds,36000)
})
test('卡片只汇总选中日期的对话时长、标签和 PR', () => {
  const data = prepare([{id:'x',topics:['权限'],events:events.map((e,i)=>({...e,seconds:60,changes:i,
    topics:[['移动端','前端','后端'][i]],pr:String(i),note:'已提交 PR #1234。 提交号 abc'}))}])
  const [r] = snapshot(data,'','2026-12-16',{})
  assert.deepEqual(r.topics,['权限','前端','移动端'])
  assert.equal(r.changes,1)
  assert.equal(r.pr,'1')
  assert.equal(elapsed(r.seconds),'2 分')
  assert.equal(summary(r),'已提交 PR #1234。')
})
test('自建工作区按标题匹配，手动归类优先，移除工作区保留记录', () => {
  const spaces={...defaults,a:'导出'}
  const row={...cards[0],space:'work'}
  assert.equal(assign(row,spaces,{}),'a')
  assert.equal(assign(row,spaces,{a:{space:'side'}}),'side')
  assert.equal(assign(row,defaults,{a:{space:'a'}}),'work')
})
