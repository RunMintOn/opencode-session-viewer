# 改进探索：OpenCode 会话存储机制讨论

## 项目目的

读取并可视化 OpenCode 的会话历史数据。

具体来说：
- 解析 OpenCode 的本地存储目录
- 以树形结构展示项目 → 会话 → 消息
- 显示聊天内容（用户/助手的消息文本）
- 提供实时更新（当 OpenCode 写入新数据时自动刷新界面）

本质上是一个**只读的浏览工具**，让你能回顾之前在 OpenCode 中的对话历史。

---

## 问题一：如何了解 OpenCode 的会话存储机制？

### 方法探索

面对"如何搞清楚 OpenCode 的存储机制"这个问题，可以从以下方法入手：

#### 方法一：直接查看存储目录结构
- 浏览 `~/.local/share/opencode/` 目录
- 查看文件组织方式、命名规律

#### 方法二：阅读源码（如果有开源）
- 在 GitHub 上查找 OpenCode 源码
- 搜索存储相关的代码

#### 方法三：官方文档
- 查找 OpenCode 官方文档
- 查找 API 说明或架构说明

#### 方法四：搜索引擎
- 搜索 "OpenCode storage format"
- 搜索 "OpenCode chat history storage"
- 在社区/论坛提问

#### 方法五：实际数据样本分析
- 读取具体的 JSON 文件内容
- 分析字段含义、数据类型、层级关系
- 使用 SQLite 工具查看数据库

---

## 讨论过程

### 讨论一：存储机制的初步了解

**重要发现**：OpenCode 存储包含两部分：

1. **数据库 (opencode.db)** - 主存储
   - SQLite 数据库，包含核心数据
   - 表：session, message, part

2. **文件系统 (storage/)** - 辅助/缓存
   - message/ - 按会话分组的消息目录
   - part/ - part 文件
   - session/ - 按项目分组的会话 JSON
   - session_diff/ - 会话差异

**结论**：之前我们只关注了 `storage/` 目录，忽略了 `opencode.db` 数据库！

---

### 讨论二：更全面的存储位置探索

经过更彻底的探索，发现 OpenCode 的数据分散在多个位置：

#### 1. ~/.local/share/opencode/ (主数据目录)

| 文件/目录 | 说明 |
|----------|------|
| `opencode.db` | **主数据库** - session, message, part 表 |
| `storage/` | 文件系统缓存 |
| ├─ `message/` | 消息头 JSON |
| ├─ `part/` | 消息内容块 JSON |
| ├─ `session/` | 会话 JSON |
| ├─ `session_diff/` | 代码差异 JSON |
| ├─ `project/` | 项目 JSON |
| ├─ `todo/` | 待办事项 JSON |
| ├─ `agent-usage-reminder/` | 代理使用提醒 |
| ├─ `directory-agents/` | 目录代理数据 |
| └─ `directory-readme/` | 目录自述 |
| `snapshot/` | 项目快照 |
| `tool-output/` | 工具输出文件 |
| `log/` | 日志文件 |
| `auth.json` | 认证信息 |

#### 2. ~/.config/opencode/ (配置目录)

| 文件 | 说明 |
|------|------|
| `opencode.json` | 主配置文件 |
| `modelsAvailable.md` | 可用模型列表 |
| `antigravity-accounts.json` | 账户配置 |
| `oh-my-opencode.json` | oh-my-opencode 扩展配置 |
| `env.json` | 环境变量 |
| `antigravity-logs/` | 扩展日志 |

#### 3. ~/.cache/opencode/ (缓存目录)

| 文件 | 说明 |
|------|------|
| `models.json` | 模型缓存 |
| `version` | 版本号 |

#### 4. 关键问题：数据库 vs 文件系统

**问题**：数据库 (opencode.db) 和文件系统 (storage/) 是什么关系？

**答案**：根据源码分析，**对话数据完全存储在文件系统中**，不使用 SQLite！

- `opencode.db` 可能是其他组件（如 antigravity 扩展）使用的
- 对话数据全部在 `storage/` 目录的 JSON 文件中

---

### 讨论三：官方源码确认的存储机制

**重要参考文档**: `对话记录` (来自 OpenCode 源码分析)

#### 核心发现

OpenCode 使用**纯文件系统**存储对话数据，不是数据库！

#### 存储目录结构

```
~/.local/share/opencode/storage/
├── session/
│   └── {projectID}/
│       └── {sessionID}.json          # 会话元数据
├── message/
│   └── {sessionID}/
│       └── {messageID}.json          # 消息元数据
├── part/
│   └── {messageID}/
│       └── {partID}.json             # 消息内容块
├── session_diff/
│   └── {sessionID}.json              # 代码差异
└── project/
    └── {projectID}.json              # 项目元数据
```

#### 核心 Storage API (来自源码)

```typescript
Storage.write(key, content)  // 写JSON (带文件锁)
Storage.read(key)            // 读JSON  
Storage.update(key, fn)      // 原子更新
Storage.list(prefix)         // 列出文件
```

#### Part 类型 (完整列表)

| 类型 | 说明 |
|------|------|
| `text` | 普通文本 |
| `reasoning` | AI 思考过程 |
| `tool` | 工具调用 (pending/running/completed/error) |
| `file` | 文件附件 |
| `step-start` | 步骤开始 |
| `step-finish` | 步骤结束 (含 token/cost 统计) |
| `patch` | 代码补丁 |
| `subtask` | 子任务 |
| `snapshot` | 快照 |
| `retry` | 重试 |
| `compaction` | 压缩 |

#### Message 结构

**User Message**:
- role: "user"
- time: { created }
- summary: { title, body, diffs }
- agent, model, system, tools, variant

**Assistant Message**:
- role: "assistant"
- time: { created, completed }
- parentID, modelID, providerID
- agent, path (cwd/root)
- cost, tokens, finish

#### 消息写入流程

1. 用户发送消息 → `Session.updateMessage()` → 写入 `message/{sessionID}/{messageID}.json`
2. AI 响应时 → `Session.updatePart()` → 实时写入 `part/{messageID}/{partID}.json`
3. 步骤完成 → `step-finish` part 包含 usage/cost/tokens
4. 会话结束 → 计算 summary → 写入 `session_diff/{sessionID}.json`

#### 额外存储位置

| 位置 | 内容 |
|------|------|
| `~/.local/share/opencode/storage/todo/` | 待办事项 |
| `~/.local/share/opencode/storage/agent-usage-reminder/` | 代理使用提醒 |
| `~/.local/share/opencode/storage/directory-agents/` | 目录代理 |
| `~/.local/share/opencode/snapshot/` | 项目快照 |
| `~/.local/share/opencode/tool-output/` | 工具输出 |
| `~/.config/opencode/` | 配置目录 |
| `~/.cache/opencode/` | 缓存目录 |

---

### 讨论四：重要发现！SQLite 数据库的真正角色

**关键证据来自 GitHub Changelog**：

#### 版本历史
- **v1.2.0** (关键版本！): 
  > "This release includes a data migration that will execute on first run. It will migrate all flat files in data directory to a **single sqlite database**."
  
- **v1.2.4**: "Add **db command** for database inspection and querying"

#### 结论

| 版本 | 存储方式 |
|------|---------|
| **< v1.2.0** | 纯文件系统 JSON |
| **>= v1.2.0** | **SQLite 数据库** (自动迁移 JSON → DB) |

所以用户是对的！`opencode.db` **是主存储**！

#### 为什么我们之前能读取 JSON？

因为 v1.2.0 迁移后**原始 JSON 文件还在**（作为备份）：
> "If you have any issues with the migration the original data is not yet deleted and downgrading should work."

#### 接下来的问题

1. 数据库里的表结构是什么？
2. 如何读取 SQLite 数据库？
3. 我们应该改用数据库读取还是继续用 JSON？

**下一步**：分析 `opencode.db` 的表结构

---

### 讨论五：数据库表结构完全解析

成功读取 `opencode.db` SQLite 数据库！表结构如下：

#### 数据库统计
| 表名 | 行数 |
|------|------|
| session | 122 |
| message | 2888 |
| part | 11151 |

#### 表结构详情

**session 表**:
- id, project_id, parent_id, slug, directory, title
- summary_additions, summary_deletions, summary_files
- time_created, time_updated, time_compacting, time_archived

**message 表**:
- id, session_id
- time_created, time_updated
- **data (JSON)** - 包含 role, time, summary 等

**part 表**:
- id, message_id, session_id
- time_created, time_updated
- **data (JSON)** - 包含 type, text, tool, state 等

#### Part 类型分布
| 类型 | 数量 |
|------|------|
| tool | 3214 |
| step-start | 2334 |
| step-finish | 2319 |
| reasoning | 1841 |
| text | 1129 |
| patch | 292 |
| file | 17 |
| compaction | 3 |
| agent | 2 |

#### 结论

✅ **确认**：数据库是主存储，包含完整对话内容
- message.data 包含消息元数据 (role, time, summary)
- part.data 包含实际内容 (text, reasoning, tool, patch 等)

#### 当前问题

我们当前只读取了 `storage/` 目录的 JSON 文件，可能：
1. 数据不完整（只读取了部分数据）
2. 性能较差（需要遍历大量文件）

#### 改进方案

**选项 A**: 继续使用 JSON 文件（当前方案）
- 优点：简单，不需要额外依赖
- 缺点：可能遗漏数据，性能差

**选项 B**: 改用 SQLite 数据库读取
- 优点：完整数据，性能更好
- 缺点：需要引入 sql.js 或 better-sqlite3

**选项 C**: 同时支持两者（优先数据库，回退到 JSON）
- 最稳健的方案
