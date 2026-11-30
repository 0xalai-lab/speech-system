# 演讲排班系统 - 代码架构分析报告

## 📋 项目概述

**演讲排班系统（Speech Scheduling System）** 是一个前后端分离的排期管理应用，用于管理演讲者、讲题、歌曲、日程排班、多级账号权限及系统备份与审计日志。

### 技术栈

**前端 (`client/`)**
- Vue 3 + TypeScript + Vite
- Element Plus + `@element-plus/icons-vue`
- Vue Router + Pinia
- `vue-i18n`（中/英文国际化）
- `dayjs`（日期处理）
- `papaparse`（CSV 导入导出）

**后端 (`server/`)**
- Node.js + Express
- SQLite3（开启 `PRAGMA foreign_keys = ON` 与 `WAL` 模式）
- `jsonwebtoken`（Access Token + HttpOnly Refresh Token Cookie）
- `bcrypt`（密码哈希）
- `helmet`、`cors`、`express-rate-limit`、`express-validator`

---

## 🏗️ 系统架构

### 前端结构 (`client/src/`)
- `views/`：`Login.vue`、`Dashboard.vue`、`CalendarView.vue`、`SpeakersView.vue`、`ThemesView.vue`、`SongsView.vue`、`ExportView.vue`、`SettingsView.vue`
- `components/`：`ScheduleDialog.vue`（排班弹窗，含演讲者关联讲题分组、6 个月讲题冲突检测、现场/远程标记）
- `composables/`：`useApi.ts`（统一请求封装与 401 自动刷新 Token）、`useDatabase.ts`（业务 API 封装）、`useScheduleLogic.ts`、`useCSV.ts`
- `router/index.ts`、`i18n/`

### 后端结构 (`server/`)
- `server.js`：Express 入口、认证授权、业务路由与限流配置（默认监听 `127.0.0.1`）
- `database.js`：SQLite 建表、串行化列迁移与“待定”（`id = 0`）占位记录初始化
- `middleware/validation.js`：`express-validator` 参数校验规则
- `middleware/errorHandler.js`：统一错误处理与 `asyncHandler`
- `utils/backup.js`：数据库备份、列表、路径安全校验恢复、删除与定时自动备份

---

## 🔐 权限与数据模型

- **三级角色体系**：
  - `admin`（顶层管理员）：管理全局讲题库、歌曲库、自身演讲者与排班、用户管理、查看系统日志与备份恢复。
  - `user`（普通主账号）：共享根管理员的讲题库与歌曲库（只读），独立管理自己的演讲者、排班与下级 `subadmin`。
  - `subadmin`（子账号）：读写上级 `parent_id` 的演讲者与排班；受限于仅能创建或修改/删除“待定”（`theme_id = 0`）排班，且禁止导入/导出与管理资源库。
- **核心数据表**：`users`、`speakers`、`themes`、`songs`、`schedule`、`logs`。
