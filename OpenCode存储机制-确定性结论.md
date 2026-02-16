# OpenCode 会话存储机制 - 最终结论

> 经过多次讨论、源码分析、数据库探索后的确定性结论

---

## 一、存储位置

OpenCode 的会话数据存储在两个位置：

### 1. SQLite 数据库（主存储）
- **路径**: `~/.local/share/opencode/opencode.db`
- **大小**: 约 39MB
- **启用版本**: v1.2.0+

### 2. JSON 文件（备份/缓存）
- **路径**: `~/.local/share/opencode/storage/`
- **包含**: session/, message/, part/, session_diff/, project/
- **说明**: v1.2.0 迁移后原始 JSON 文件仍保留（作为备份）

---

## 二、版本历史

| 版本 | 存储方式 | 说明 |
|------|----------|------|
| < v1.2.0 | 纯 JSON 文件 | 全部存储在 `storage/` 目录 |
| >= v1.2.0 | SQLite 数据库 | 自动迁移 JSON → DB，原始文件保留 |

---

## 三、数据库表结构

### 表统计
| 表名 | 行数 | 说明 |
|------|------|------|
| session | 122 | 会话元数据 |
| message | 2888 | 消息头 |
| part | 11151 | 消息内容块 |

### session 表结构
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 会话 ID (ses_xxx) |
| project_id | TEXT | 项目 ID |
| parent_id | TEXT | 父会话 ID（树形结构） |
| title | TEXT | 会话标题 |
| directory | TEXT | 项目目录 |
| summary_additions | INTEGER | 代码增加行数 |
| summary_deletions | INTEGER | 代码删除行数 |
| summary_files | INTEGER | 修改文件数 |
| time_created | INTEGER | 创建时间戳 |
| time_updated | INTEGER | 更新时间戳 |

### message 表结构
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | 消息 ID (msg_xxx) |
| session_id | TEXT | 所属会话 ID |
| time_created | INTEGER | 创建时间戳 |
| time_updated | INTEGER | 更新时间戳 |
| data | TEXT | JSON 格式，包含 role, time, summary 等 |

### part 表结构
| 字段 | 类型 | 说明 |
|------|------|------|
| id | TEXT | Part ID (prt_xxx) |
| message_id | TEXT | 所属消息 ID |
| session_id | TEXT | 所属会话 ID |
| time_created | INTEGER | 创建时间戳 |
| time_updated | INTEGER | 更新时间戳 |
| data | TEXT | JSON 格式，包含 type, text, tool, state 等 |

---

## 四、Part 类型分布

| 类型 | 数量 | 说明 |
|------|------|------|
| tool | 3214 | 工具调用记录 |
| step-start | 2334 | 步骤开始标记 |
| step-finish | 2319 | 步骤结束标记（含 token 统计） |
| reasoning | 1841 | AI 思考过程 |
| text | 1129 | 文本内容 |
| patch | 292 | 代码补丁 |
| file | 17 | 文件附件 |
| compaction | 3 | 压缩标记 |
| agent | 2 | 代理切换 |

---

## 五、关键字段说明

### message.data (JSON)
```json
{
  "role": "user",           // 或 "assistant"
  "time": { "created": 1768858758979 },
  "summary": { "title": "消息摘要" },
  "agent": "Sisyphus",
  "model": { "providerID": "google", "modelID": "gemini-2-flash" }
}
```

### part.data - text 类型 (JSON)
```json
{
  "type": "text",
  "text": "用户的问题或 AI 的回答内容",
  "time": { "start": 1234567890, "end": 1234567900 }
}
```

### part.data - tool 类型 (JSON)
```json
{
  "type": "tool",
  "tool": "bash",
  "callID": "xxx",
  "state": {
    "status": "completed",   // pending, running, completed, error
    "input": { ... },
    "output": "命令输出"
  }
}
```

---

## 六、当前目标

**只恢复文本消息**（用户问题 + AI 回答）

### 需要读取的数据

| 步骤 | 表 | 字段 | 用途 |
|------|-----|------|------|
| 1 | session | id, title | 显示会话列表 |
| 2 | message | id, session_id, data.role | 获取消息列表，区分用户/助手 |
| 3 | part | message_id, data.type="text", data.text | 获取文本内容 |

### 不需要处理的数据
- tool (工具调用)
- reasoning (AI 思考)
- patch (代码补丁)
- step-start/step-finish (步骤标记)
- file (文件附件)

---

## 七、读取示例

### SQL 查询示例

```sql
-- 获取所有会话
SELECT id, title, time_updated FROM session ORDER BY time_updated DESC;

-- 获取某个会话的所有消息（按时间排序）
SELECT id, json_extract(data, '$.role') as role, time_created
FROM message 
WHERE session_id = 'ses_xxx'
ORDER BY time_created ASC;

-- 获取某条消息的文本内容
SELECT json_extract(data, '$.text') as text
FROM part 
WHERE message_id = 'msg_xxx' 
  AND json_extract(data, '$.type') = 'text';
```

### Node.js 读取示例

```javascript
import initSqlJs from 'sql.js';

const SQL = await initSqlJs();
const db = new SQL.Database(fs.readFileSync('opencode.db'));

// 读取会话
const sessions = db.exec('SELECT id, title FROM session');

// 读取消息
const messages = db.exec(
  "SELECT id, json_extract(data, '$.role') FROM message WHERE session_id = ?",
  ['ses_xxx']
);

// 读取文本
const texts = db.exec(
  "SELECT json_extract(data, '$.text') FROM part WHERE message_id = ? AND json_extract(data, '$.type') = 'text'",
  ['msg_xxx']
);
```

---

## 八、注意事项

1. **数据库路径**: `~/.local/share/opencode/opencode.db`
2. **需要依赖**: sql.js 或 better-sqlite3
3. **JSON 字段**: message.data 和 part.data 都是 JSON 字符串，需要用 `json_extract()` 解析
4. **排序**: 消息需要按 time_created 排序才能得到正确的对话顺序

---

## 九、参考文档

- `对话记录` - OpenCode 源码分析文档
- `opencode会话存储机制` - 早期分析（JSON 时代）
- `opencode加载对话策略--ai回答` - 加载逻辑分析
- GitHub: https://github.com/anomalyco/opencode/
- Changelog: v1.2.0 提及 SQLite 迁移
