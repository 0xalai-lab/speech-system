# 演讲排期系统 (Speech Scheduling System)

一个前后端分离的演讲排期与资源库管理系统，支持日历视图排班、自定义批量生成排期、排期改期、半年内讲题冲突检测、三级多租户权限控制、CSV 导入导出以及数据备份与自动清理。

---

## ✨ 核心功能

- **多视图日历排班**
  - 支持 **月视图 / 列表视图 / 年视图** 切换，直观查看排期分布与每月讲题编号汇总。
  - 支持 **排期更换日期**（改期时自动排除自身进行冲突校验，避免误报）。
  - 支持 **自定义一键批量生成排期**：可按日期范围 + 星期多选或间隔天数规则批量生成，提供实时日期预览与跳过/覆盖策略。
  - **讲题冲突检测**：自动检测所选讲题在目标日期前 **6 个月**内是否已被使用（“待定” `id=0` 不受限制）。
- **资源库管理**
  - **演讲者库**：支持姓名、头衔、类别、昵称、关联可选讲题（`theme_ids`），排期时优先分组展示该演讲者可选讲题。
  - **讲题库 & 歌曲库**：支持重复标题检测、讲题禁用状态（`is_disabled`）及“待定”占位记录（`id=0`）。
- **三级权限体系**
  - `admin`（顶层管理员）：维护全局共享的讲题库与歌曲库，管理自身演讲者/排班、下级账号、系统日志与数据库备份恢复。
  - `user`（主账号）：共享根管理员讲题/歌曲库（只读），独立管理自己的演讲者、排班与下级 `subadmin`。
  - `subadmin`（子账号）：协助管理上级账号的演讲者与排班，仅可创建或编辑/删除“待定”讲题的排班，禁止导入导出与修改资源库。
- **安全与运维**
  - JWT 双令牌机制（Access Token + `HttpOnly` Refresh Token Cookie），登录连续失败 3 次自动锁定 10 分钟，接口限流与 `express-validator` 参数校验。
  - **自动维护**：每日定时清理 **6 个月前**的过期排期与超过 **7 天**的旧备份文件（仅保留最新一周备份），支持管理员手动创建/恢复/删除数据库备份。
  - **国际化**：内置简体中文 / English 切换。

---

## 🛠️ 技术栈

- **前端 (`client/`)**：Vue 3 + TypeScript + Vite + Element Plus + Vue Router + Pinia + vue-i18n + Day.js + PapaParse
- **后端 (`server/`)**：Node.js + Express + SQLite3（WAL 模式 + 外键约束）+ JWT + Bcrypt + Helmet + Express Rate Limit

---

## 📁 目录结构

```text
SpeechSchedulingSystem/
├── client/                 # 前端项目 (Vue 3 + Vite)
│   ├── src/
│   │   ├── components/     # 排班弹窗 (ScheduleDialog)、批量生成弹窗 (BatchScheduleDialog)
│   │   ├── composables/    # API 请求、数据库封装、排班逻辑、CSV 导入导出
│   │   ├── i18n/           # 中英文语言包
│   │   ├── router/         # 路由与登录守卫
│   │   └── views/          # 日历、演讲者、讲题、歌曲、导出、设置、登录页
│   ├── .env.example        # 前端环境变量示例
│   └── package.json
├── server/                 # 后端项目 (Express + SQLite3)
│   ├── middleware/         # 参数校验 (validation.js) 与全局错误处理 (errorHandler.js)
│   ├── utils/              # 备份与 7 天保留策略 (backup.js)
│   ├── database.js         # SQLite 建表、串行迁移与初始数据
│   ├── server.js           # Express 服务入口、API 路由与每日清理任务
│   ├── .env.example        # 后端环境变量示例
│   └── package.json
├── CODE_ANALYSIS.md        # 架构与权限设计说明
└── DEPLOY.md               # 远端服务器部署指南 (Nginx + PM2 + HTTPS)
```

---

## 🚀 本地快速开始

### 1. 环境准备
- Node.js `v18+`

### 2. 启动后端
```bash
cd server
npm install
cp .env.example .env
```
编辑 `server/.env`，修改 `SECRET_KEY`、`REFRESH_SECRET_KEY`，开发环境下可设置 `NODE_ENV=development`、`ALLOWED_ORIGINS=http://localhost:5173`，然后启动：
```bash
npm start
```
后端默认运行在 `http://127.0.0.1:3000`。

### 3. 启动前端
```bash
cd client
npm install
npm run dev
```
打开浏览器访问 `http://localhost:5173`。

> **默认管理员账号**：首次启动会自动创建默认管理员 `admin` / `123456`，登录后请第一时间在 **设置** 中修改密码。

---

## 📦 生产部署与架构文档

- 远端服务器完整部署步骤（Ubuntu + Nginx + PM2 + Certbot HTTPS）：请查看 [DEPLOY.md](DEPLOY.md)
- 系统架构与权限模型详细说明：请查看 [CODE_ANALYSIS.md](CODE_ANALYSIS.md)
