# 🏰 魔法都市规划师 - Magic City Planner

多人在线魔法世界的城市设计师与魔法都市规划大赛系统。

## ✨ 功能特性

### 🏙️ 城市规划系统
- **三种建筑风格**：古典、精灵、元素，各具属性加成
- **五类建筑**：住宅区、商业区、魔法塔、公园、道路
- **智能评分引擎**：自动计算繁荣度、魔力效率、市民满意度
- **实时事件**：布局不合理触发交通堵塞、魔力枯竭，布局优美触发建筑灵感

### 🏆 规划设计大赛
- **每日匹配对战**：系统自动匹配实力相当的对手
- **实时评分**：比赛期间实时更新市民情绪、魔力波动和建筑状态
- **技能系统**：瞬移建筑、美化环境等技能影响比赛评分
- **奖励机制**：赛后发放积分和稀有建筑图纸

### 🏪 交易市场
- **蓝图/图纸交易**：玩家间自由买卖城市蓝图和建筑图纸
- **智能定价**：系统按近7天成交均价自动建议价格区间
- **全服公告**：成交全服广播并触发建筑灵感事件

### ⚔️ 公会系统
- **联合规划中心**：升级提升全体成员规划速度
- **魔法建材库**：升级提升全体建筑加成
- **全员贡献**：升级需全员捐献金币和材料

### 📊 数据与排行
- **全服排行榜**：按城市评分、大赛积分、公会贡献排名
- **每周产业报告**：风格热力图、大赛评分曲线、交易价格走势
- **PDF/文本导出**：导出能量雷达图和趋势图报告

## 🏗️ 技术架构

```
magic-city-planner/
├── frontend/         # React 18 + Vite + TypeScript
│   ├── Zustand       # 轻量状态管理
│   ├── Recharts      # 数据可视化图表
│   └── Canvas API    # 城市规划编辑器
├── backend/          # Node.js + Express + TypeScript
│   ├── PostgreSQL    # 主数据库
│   ├── Redis         # 缓存 + 发布订阅
│   └── WebSocket     # 实时通信
└── shared/           # 前后端共享模块
    ├── types.ts      # 类型定义
    ├── constants.ts  # 游戏常量
    └── city-score.ts # 评分算法
```

## 🚀 快速开始

### 前置要求
- Node.js 18+
- Docker Desktop（运行 PostgreSQL 和 Redis）

### Windows 一键启动
```batch
start.bat
```

### macOS/Linux 一键启动
```bash
chmod +x start.sh && ./start.sh
```

### 手动启动步骤

#### 1. 启动数据库
```bash
docker compose up -d
```

#### 2. 安装依赖
```bash
npm install
```

#### 3. 构建共享模块
```bash
npm --prefix shared run build
```

#### 4. 启动后端服务（端口 3001）
```bash
npm --prefix backend run dev
```

#### 5. 启动前端服务（端口 3000）
```bash
npm --prefix frontend run dev
```

访问 http://localhost:3000 开始游戏。

## 📡 API 接口

| 模块 | 方法 | 路径 | 说明 |
|------|------|------|------|
| 认证 | POST | `/api/auth/register` | 用户注册 |
| 认证 | POST | `/api/auth/login` | 用户登录 |
| 认证 | GET | `/api/auth/me` | 获取当前用户 |
| 城市 | GET | `/api/cities` | 获取用户城市列表 |
| 城市 | POST | `/api/cities` | 创建新城市 |
| 城市 | GET | `/api/cities/:id` | 获取城市详情 |
| 城市 | POST | `/api/cities/:id/buildings` | 添加建筑 |
| 城市 | DELETE | `/api/cities/:id/buildings/:bid` | 拆除建筑 |
| 城市 | POST | `/api/cities/:id/buildings/:bid/teleport` | 瞬移建筑 |
| 大赛 | POST | `/api/competitions/matchmaking` | 加入匹配队列 |
| 大赛 | GET | `/api/competitions/active` | 获取进行中比赛 |
| 大赛 | POST | `/api/competitions/:id/submit` | 提交城市蓝图 |
| 大赛 | POST | `/api/competitions/skill/beautify` | 使用美化技能 |
| 交易 | GET | `/api/trade` | 获取商品列表 |
| 交易 | POST | `/api/trade` | 上架商品 |
| 交易 | POST | `/api/trade/:id/buy` | 购买商品 |
| 公会 | GET | `/api/guilds` | 获取公会列表 |
| 公会 | POST | `/api/guilds` | 创建公会 |
| 公会 | POST | `/api/guilds/:id/join` | 加入公会 |
| 公会 | POST | `/api/guilds/:id/contribute` | 贡献资源 |
| 公会 | POST | `/api/guilds/:id/upgrade` | 升级公会建筑 |
| 排行 | GET | `/api/leaderboard` | 获取全服排行榜 |
| 排行 | GET | `/api/leaderboard/report` | 获取周报数据 |

## 🔌 WebSocket 实时消息

连接地址：`ws://localhost:3001/ws?token=<JWT_TOKEN>`

| 消息类型 | 说明 |
|----------|------|
| `competition_started` | 比赛开始 |
| `competition_finished` | 比赛结束（含比赛结果） |
| `competition_announcement` | 新比赛全服公告 |
| `competition_result` | 比赛冠军全服广播 |

## 🧮 城市评分算法

综合评分 = 繁荣度 × 35% + 魔力效率 × 35% + 市民满意度 × 30%

影响因素：
- **道路连通性**：建筑附近有道路加成繁荣度与满意度
- **绿化覆盖率**：建筑附近有公园提升满意度与魔力效率
- **风格一致性**：建筑风格与城市风格一致获得全面加成
- **风格特色加成**：古典(+繁荣/满意)、精灵(+魔力/满意)、元素(+繁荣/魔力)

## 📝 License

MIT
