"""只读同步本机 Codex 主会话。进程内只缓存卡片需要的摘要。"""

import json
import os
import re
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path


def compact(text, limit):
    text = re.sub(r'(?is)<oai-mem-citation>.*?</oai-mem-citation>|<environment_context>.*?</environment_context>', '', text)
    text = re.sub(r'(?s)~~~.*?~~~|```.*?```', ' ', text)
    text = re.sub(r'!\[[^]]*]\([^)]*\)|<image\b[^>]*>.*?</image>', '', text, flags=re.S)
    text = re.sub(r'(?m)^\s*\|.*\|\s*$', '', text)
    text = re.sub(r'\[([^]]+)]\([^)]*\)', r'\1', text)
    text = re.sub(r'(?i)\b(?:https?://|file:/+|[a-z]:[\\/])\S+', '〔链接〕', text)
    text = re.sub(r'(?i)(?:bearer\s+|(?:password|api[-_ ]?key|[\w-]*token|[\w-]*secret[\w-]*|(?:密钥|密码|口令))["\x27\s:=：]+)[^\s,，。;；]+|(?:sk-|ghp_|github_pat_)[\w-]{8,}|[\w-]{32,}', '〔已隐藏〕', text)
    text = re.sub(r'(?m)^\s*(?:#+|[-*>])\s+', '', text)
    text = re.sub(r'\s+', ' ', text.replace('**', '').replace('`', '')).strip()
    return text if len(text) <= limit else text[:limit - 1] + '…'


def request(raw):
    content = json.loads(raw or '{}').get('content', [])
    text = ' '.join(c['text'] for c in content if c.get('type') == 'text')
    return text.split('# My request:')[-1].strip()


def workspace(text, kind):
    if re.search('副业|独立开发|独立产品|小程序|小游戏|上架|变现|个人产品|创业|公众号', text):
        return 'side'
    if re.search('学习|教程|入门|从零|原理|教我|讲解|知识点|读书|笔记', text):
        return 'learn'
    if kind != '其他' or re.search(r'工作|审批|需求|导出|权限|客户|合同|提交|测试|接口|上线|代码|\b(?:PR|CRM)\b', text, re.I):
        return 'work'
    return 'inbox'


def category(text):
    for label, pattern in [('修复', r'\bbug\b|修复|修正|修一下|故障|异常|报错|不生效|缺陷'),
                           ('排查', r'排查|分析|核查|审查|调查|诊断|检查|评估|原因|为什么'),
                           ('设计', r'设计|方案|整理|规划|梳理|原型|文档'),
                           ('开发', r'实现|开发|新增|创建|添加|支持|改造|优化|修改|接入|同步|调整|配置|更新|构建')]:
        if re.search(pattern, text, re.I):
            return label
    return '其他'


TOPICS = {
    '审批流程': '审批|会签|驳回', '权限': '权限|越权|鉴权', '移动端': '移动端|手机端|安卓|iOS',
    '桌面端': r'桌面|Windows|Win端|电脑端|Electron', '交互设计': r'交互|界面|样式|\bUI\b|布局',
    '工作看板': '面板|看板', '自动同步': '自动同步|自动记录|增量同步', '小程序': '小程序',
    '搜索': '搜索|检索', '数据导出': '导出|Excel', '数据导入': '导入', '客户管理': '客户|公海',
    '合同': '合同|回款', '消息通知': '通知|消息提醒', '接口': r'\bAPI\b|接口', '数据库': r'SQL|数据库',
    '浏览器': '浏览器|Chrome', '前端': r'前端|React|Vue', '后端': '后端|Java|Spring',
    '自动化': '自动化|脚本', '测试': '测试|验收|联调|回归', '文档': '文档|说明书|材料',
    '发布': '发布|上架|部署', '代码评审': r'评审|审查|Review', 'AI 助手': r'Agent|Codex|智能体|大模型',
}


def tags(text):
    return [name for name, pattern in TOPICS.items() if re.search(pattern, text, re.I)][:5]


def progress(status, answer, changes):
    if status == 'inProgress':
        return 'active', 'Codex 正在处理'
    if status != 'completed':
        return 'review', '本轮已中断' if status == 'interrupted' else '本轮执行失败'
    if re.search(r'未.{0,12}(?:验证|验收|测试|联调|回归|跑通)|(?:测试|验证|回归|验收|构建|编译|检查).{0,6}(?:未通过|失败|没过|未跑)|(?:仍需|待|还需|尚未|没有|无法|还没|暂未|没跑).{0,12}(?:验证|联调|回归|测试|解决|确认|修复|执行|完成|通过)|未解决|未修复|阻塞|尚需确认|没有跑|没跑测试|还没跑|无法继续|not (?:tested|verified)|tests? failed', answer, re.I):
        return 'review', '回复中有待确认或未验证的内容'
    if re.search(r'(?:(?:验证|验收|构建|编译|检查|测试|用例|回归|自测).{0,16}(?:通过|成功|全绿)|(?:已|全部)通过.{0,12}(?:测试|验证|验收)|已(?:经)?(?:验证|跑通|合并|上线|发布)|\b(?:passed|build success)\b)', answer, re.I):
        return 'done', 'Codex 报告验证通过或已交付'
    if changes or re.search(r'已(?:经)?(?:修改|改好|修复|实现|改完|调整|改成)', answer):
        return 'review', '已有改动，未识别到验证结果'
    if re.search(r'已(?:经)?(?:完成|提交|推送|生成|创建|整理|导出|交付|处理|回退)|(?:结果|结论)[：:]|根因[是为在]|原因是', answer):
        return 'done', 'Codex 已给出结果'
    return 'review', '未识别到明确的完成结论'


def open_source(home, prefix):
    files = [p for p in home.glob(prefix + '_*.sqlite') if p.stem.split('_')[-1].isdigit()]
    if not files:
        raise FileNotFoundError
    file = max(files, key=lambda p: int(p.stem.split('_')[-1]))
    db = sqlite3.connect(file.resolve().as_uri() + '?mode=ro', uri=True, timeout=2)
    db.execute('PRAGMA query_only=ON')
    return db


# 只取用户输入和最终回复，不读取推理、命令内容、工具输出以及代码差异。
ITEMS = """
SELECT (SELECT json_group_array(u.item_json) FROM thread_items u
        WHERE u.thread_id=t.thread_id AND u.turn_id=t.turn_id AND u.item_type='userMessage'), a.item_json,
       (SELECT COUNT(*) FROM thread_items c
        WHERE c.thread_id=t.thread_id AND c.turn_id=t.turn_id AND c.item_type='fileChange')
FROM thread_turns t
LEFT JOIN thread_items a ON a.thread_id=t.thread_id AND a.turn_id=t.turn_id
                         AND a.item_id=t.final_agent_item_id AND a.item_type='agentMessage'
WHERE t.thread_id=? AND t.turn_id=?
"""


def read_event(db, row):
    thread, key, status, start, end, duration, *_ = row
    user, agent, changes = db.execute(ITEMS, (thread, key)).fetchone()
    prompts = [request(raw) for raw in json.loads(user)]
    question = ' '.join(p for p in prompts if not p.startswith('<send_user_message'))
    answer = (json.loads(agent or '{}').get('text') or '') if status == 'completed' else ''
    state, reason = progress(status, answer, changes)
    note = compact(answer, 320) or reason
    topics = tags(question[:400] + ' ' + note)
    pr = re.search(r'(?:\bPR\s*#\s*|/pull/)(\d+)', answer, re.I)
    event = dict(id=key, start=start, at=end or start, state=state, reason=reason,
                 note=note, changes=changes, topics=topics, pr=pr[1] if pr else '',
                 seconds=round(duration / 1000) if duration is not None else max(0, (end or start) - start))
    return compact(question, 160), event


def group(thread, name, turns):
    card = None
    ticket = ''
    for question, event in turns:
        match = re.search(r'(?:\b[A-Z]{2,9}-\d+|\b(?:bug|issue|需求|缺陷)\s*#\d+)', question, re.I)
        ref = match[0].lower().replace(' ', '') if match else ''
        new_goal = re.match(r'^(?:另一个(?:问题|需求|bug)|换个(?:问题|话题)|新(?:的)?(?:需求|任务|问题|bug)[，：:、\s]|接下来(?:再)?(?:做|处理)另)', question, re.I)
        # 同一会话中连续修补、跟进及提交沿用原卡。完成后明确发起另一项开发时再拆分。
        independent = (card and not ref and card['events'][-1]['state'] == 'done' and
                       re.match(r'^(?:请|帮我|现在|再)*(?:新增|增加|实现|开发|添加|设计|修复|解决|加一个).{5,}', question)
                       and not re.search('这个|刚才|之前|上面|继续|一下|单测|测试', question[:18]))
        if not card or new_goal or independent or (ref and ticket and ref != ticket):
            title = compact(name if not card and name else question, 64) or '未命名工作'
            subject = title + ' ' + question[:100]
            kind = category(subject)
            card = dict(id=event['id'], thread=thread, title=title, kind=kind, topics=tags(title),
                        space=workspace(subject, kind), events=[])
            ticket = ref
            yield card
        if ref:
            ticket = ref
        if re.match(r'^(?:请|帮我|那就|直接|你)?(?:修复|修一下|修正)', question) or re.search('已(?:经)?修复', event['note'][:40]):
            card['kind'] = '修复'
        elif card['kind'] != '修复' and event['changes'] and re.search(r'开发|代码|实现|新增|优化|接入|同步|自动记录', question + event['note'][:40]):
            card['kind'] = '开发'
        if card['space'] == 'inbox' and event['changes']:
            card['space'] = 'work'
        card['events'].append(event)


class Reader:
    def __init__(self, home):
        self.home = home
        self.cache = {}

    def scan(self):
        now = time.time()
        with closing(open_source(self.home, 'state')) as state:
            threads = dict(state.execute("""
                SELECT id,name FROM threads WHERE source IN ('vscode','cli','appServer')
                AND (thread_source='user' OR thread_source IS NULL)
                AND (originator IS NULL OR originator LIKE '%codex%')
            """))
        grouped, current = {}, {}
        with closing(open_source(self.home, 'thread_history')) as db:
            for row in db.execute("""
                SELECT thread_id,turn_id,status,started_at,completed_at,duration_ms,first_user_item_id,final_agent_item_id
                FROM thread_turns t WHERE started_at IS NOT NULL AND first_user_item_id IS NOT NULL
                ORDER BY thread_id,rollout_ordinal
            """):
                tid, _, status, start, *_ = row
                if tid not in threads or (status == 'inProgress' and start < now - 86400):
                    continue
                values = self.cache.get(row) if status != 'inProgress' else None
                values = values or read_event(db, row)
                current[row] = values
                grouped.setdefault(tid, []).append(values)
        self.cache = current
        cards = [card for tid, turns in grouped.items() for card in group(tid, threads[tid], turns)]
        return dict(cards=cards, stats=dict(threads=len(grouped), turns=len(current)))


if __name__ == '__main__':
    reader = Reader(Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex'))
    for line in sys.stdin:
        try:
            result = reader.scan()
        except FileNotFoundError:
            result = {'error': '未找到 Codex 本地会话库，请先在此电脑上使用 Codex 桌面版。'}
        except sqlite3.Error as exc:
            result = {'error': 'Codex 数据库忙，请稍后重试。' if 'locked' in str(exc) else '无法读取 Codex 会话库，请检查访问权限或数据库版本。'}
        except (ValueError, KeyError, TypeError, OSError):
            result = {'error': '无法解析本地会话，请检查 Codex 数据格式。'}
        print(json.dumps(result, ensure_ascii=False, separators=(',', ':')), flush=True)
