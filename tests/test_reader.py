"""在合成会话库上验证看板同步。"""

import json
import sqlite3
import tempfile
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from sync import reader


class ReaderTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.reader = reader.Reader(self.home)
        with closing(sqlite3.connect(self.home / 'state_1.sqlite')) as state:
            state.executescript("""
                CREATE TABLE threads (id, name, source, thread_source, originator);
                INSERT INTO threads VALUES ('main', '排查导出异常', 'vscode', 'user', 'codex');
                INSERT INTO threads VALUES ('child', '子任务', 'vscode', 'subagent', 'codex');
            """)
        self.db = sqlite3.connect(self.home / 'thread_history_1.sqlite', isolation_level=None)
        self.addCleanup(self.db.close)
        self.db.executescript("""
            CREATE TABLE thread_turns (thread_id, turn_id, status, started_at, completed_at,
                first_user_item_id, final_agent_item_id, rollout_ordinal, duration_ms);
            CREATE TABLE thread_items (thread_id, turn_id, item_type, item_id, item_json, rollout_ordinal);
        """)

    def turn(self, n, question, answer='测试通过', thread='main', start=None):
        key, at = str(n), start or int(time.time()) - 60 + n
        self.db.execute('INSERT INTO thread_turns VALUES (?,?,?,?,?,?,?,?,?)',
                        (thread, key, 'completed' if answer else 'inProgress', at,
                         at + 1 if answer else None, 'u' + key, 'a' + key if answer else None, n, 1000 if answer else None))
        user = {'content': [{'type': 'text', 'text': question}]}
        self.db.execute('INSERT INTO thread_items VALUES (?,?,?,?,?,?)',
                        (thread, key, 'userMessage', 'u' + key, json.dumps(user), 2 * n))
        if answer:
            self.db.execute('INSERT INTO thread_items VALUES (?,?,?,?,?,?)',
                            (thread, key, 'agentMessage', 'a' + key, json.dumps({'text': answer}), 2 * n + 1))

    def test_跨天追问归并且忽略子会话(self):
        self.turn(1, '排查导出异常', '已定位，未验证', start=int(time.time()) - 172800)
        self.turn(2, '修复并补测试')
        self.turn(3, '检查文件', thread='child')
        result = self.reader.scan()
        self.assertEqual(result['stats'], {'threads': 1, 'turns': 2})
        card, = result['cards']
        self.assertNotIn('project', card)
        self.assertEqual(card['space'], 'work')
        self.assertEqual(card['kind'], '修复')
        self.assertEqual([e['state'] for e in card['events']], ['review', 'done'])
        self.assertGreater(card['events'][1]['at'] - card['events'][0]['at'], 86400)

    def test_根据工作内容分类(self):
        self.assertEqual(reader.workspace('入门教程', '其他'), 'learn')
        self.assertEqual(reader.workspace('小程序上架', '开发'), 'side')
        self.assertEqual(reader.workspace('其他话题', '其他'), 'inbox')

    def test_提取业务标签与交付信息(self):
        self.turn(1, '修复移动端审批权限', '已提交 PR #1234，测试通过。')
        event = self.reader.scan()['cards'][0]['events'][0]
        self.assertEqual(event['topics'], ['审批流程', '权限', '移动端', '测试'])
        self.assertEqual(event['pr'], '1234')
        self.assertEqual(event['seconds'], 1)

    def test_同线程切换任务或工单时分卡(self):
        self.turn(1, '修复 DEMO-11')
        self.turn(2, '验证 DEMO-11')
        self.turn(3, '修复 DEMO-12')
        self.turn(4, '新需求：新增导入')
        cards = self.reader.scan()['cards']
        self.assertEqual([[e['id'] for e in c['events']] for c in cards], [['1', '2'], ['3'], ['4']])

    def test_重复扫描复用已完成轮次并更新进行中轮次(self):
        self.turn(1, '排查导出异常')
        self.turn(2, '修复', answer=None)
        before = self.reader.scan()
        self.assertEqual(before['cards'][0]['events'][-1]['state'], 'active')
        self.assertEqual(self.reader.scan(), before)
        with patch.object(reader, 'read_event', wraps=reader.read_event) as read:
            self.db.execute("""INSERT INTO thread_items VALUES
                ('main','2','agentMessage','a2','{"text":"测试通过"}',5)""")
            self.db.execute("""UPDATE thread_turns SET status='completed', completed_at=started_at+1,
                final_agent_item_id='a2' WHERE turn_id='2'""")
            after = self.reader.scan()
            self.assertEqual(self.reader.scan(), after)
            read.assert_called_once()
        card, = after['cards']
        self.assertEqual(card['id'], before['cards'][0]['id'])
        self.assertEqual([e['state'] for e in card['events']], ['done', 'done'])

    def test_回复脱敏且不收录命令内容(self):
        self.turn(1, '排查导出', '测试通过，password=示例口令，Bearer example-secret https://example.invalid')
        self.db.execute("""INSERT INTO thread_items VALUES
            ('main','1','commandExecution','cmd','{"text":"命令私密内容"}',0)""")
        output = json.dumps(self.reader.scan(), ensure_ascii=False)
        self.assertIn('测试通过', output)
        for private in ['示例口令', 'example-secret', 'example.invalid', '命令私密内容']:
            self.assertNotIn(private, output)

    def test_源库只读且缺库不创建(self):
        for prefix in ['state', 'thread_history']:
            with closing(reader.open_source(self.home, prefix)) as db:
                with self.assertRaises(sqlite3.OperationalError):
                    db.execute('CREATE TABLE forbidden (id)')
        empty = self.home / 'empty'
        empty.mkdir()
        with self.assertRaises(FileNotFoundError):
            reader.Reader(empty).scan()
        self.assertEqual(list(empty.iterdir()), [])
