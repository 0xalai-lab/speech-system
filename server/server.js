// 加载环境变量
require('dotenv').config();

const express = require("express");
const app = express();
app.set('trust proxy', 1);
const cors = require("cors");
const bodyParser = require("body-parser");
const cookieParser = require('cookie-parser');
const db = require("./database.js");
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const helmet = require("helmet");
const dayjs = require('dayjs');

// 导入中间件
const { errorHandler, notFoundHandler, asyncHandler } = require('./middleware/errorHandler');
const {
    loginValidation,
    userValidation,
    passwordValidation,
    speakerValidation,
    themeValidation,
    songValidation,
    scheduleValidation,
    batchScheduleValidation,
    idValidation,
    dateValidation,
    yearMonthValidation
} = require('./middleware/validation');

// 环境变量配置
const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.SECRET_KEY || "your_secret_key_here";
const REFRESH_SECRET_KEY = process.env.REFRESH_SECRET_KEY || "your_refresh_secret_key_here";
const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || 7200; // 2小时
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || 604800; // 7天

// 生产环境安全检查
if (!process.env.SECRET_KEY || !process.env.REFRESH_SECRET_KEY) {
    console.warn("⚠️  WARNING: Using default SECRET_KEY. Set SECRET_KEY and REFRESH_SECRET_KEY env var in production!");
}

app.use(helmet());
const rateLimit = require("express-rate-limit");

const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 500, // Limit each IP to 500 requests per windowMs
    message: { error: '请求过于频繁，请稍后再试' }
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: '登录尝试过多，请15分钟后再试' }
});

app.use('/api/', globalLimiter);

// CORS Configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
    : ['http://localhost:5173'];

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        console.error('🚫 CORS Blocked Origin:', origin);
        var msg = 'The CORS policy for this site does not allow access from the specified Origin.';
        return callback(new Error(msg), false);
    },
    credentials: true // 允许发送Cookie
}));

app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(cookieParser());

// --- 认证中间件 ---
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: '未提供认证令牌' });
    }

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({ error: '认证令牌已过期' });
            }
            return res.status(403).json({ error: '无效的认证令牌' });
        }
        req.user = user;
        next();
    });
};

// --- 用户API ---

app.post("/api/logout", authenticateToken, asyncHandler(async (req, res) => {
    res.clearCookie('refreshToken', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
    res.json({ message: '登出成功' });
}));

// 生成Access Token
const generateAccessToken = (user) => {
    return jwt.sign(
        { id: user.id, username: user.username, role: user.role, parent_id: user.parent_id },
        SECRET_KEY,
        { expiresIn: `${ACCESS_TOKEN_EXPIRY}s` }
    );
};

// 生成Refresh Token
const generateRefreshToken = (user) => {
    return jwt.sign(
        { id: user.id, username: user.username, role: user.role, parent_id: user.parent_id },
        REFRESH_SECRET_KEY,
        { expiresIn: `${REFRESH_TOKEN_EXPIRY}s` }
    );
};

// 登录
app.post("/api/login", loginLimiter, loginValidation, asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    const sql = "SELECT * FROM users WHERE username = ?";
    const user = await new Promise((resolve, reject) => {
        db.get(sql, [username], (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });

    // 用户不存在
    if (!user) {
        return res.status(401).json({ error: "用户名或密码错误" });
    }

    // 检查账户锁定
    if (user.lock_until && new Date(user.lock_until) > new Date()) {
        const minutesLeft = Math.ceil((new Date(user.lock_until) - new Date()) / 60000);
        return res.status(403).json({
            error: `账户已锁定,请在 ${minutesLeft} 分钟后重试`
        });
    }

    // 验证密码
    const passwordValid = await bcrypt.compare(password, user.password);

    if (passwordValid) {
        // 密码正确,重置失败次数
        await new Promise((resolve, reject) => {
            db.run(
                "UPDATE users SET failed_attempts = 0, lock_until = NULL WHERE id = ?",
                [user.id],
                (err) => err ? reject(err) : resolve()
            );
        });

        // 生成token
        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        // 设置Refresh Token到HttpOnly Cookie (Session Cookie: No maxAge)
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        // Log Login
        await logActivity(user.id, 'LOGIN', { ip: req.ip, userAgent: req.headers['user-agent'] });

        res.json({
            message: "登录成功",
            token: accessToken,
            expiresIn: ACCESS_TOKEN_EXPIRY,
            role: user.role,
            username: user.username
        });
    } else {
        // ... (省略部分 unchanged)
        // 密码错误,增加失败次数
        const attempts = user.failed_attempts + 1;
        let lockUntil = null;

        if (attempts >= 3) {
            lockUntil = new Date(Date.now() + 10 * 60000).toISOString(); // 锁定10分钟
        }

        await new Promise((resolve, reject) => {
            db.run(
                "UPDATE users SET failed_attempts = ?, lock_until = ? WHERE id = ?",
                [attempts, lockUntil, user.id],
                (err) => err ? reject(err) : resolve()
            );
        });

        if (lockUntil) {
            return res.status(403).json({
                error: "账户已锁定,失败次数过多,请10分钟后重试"
            });
        } else {
            return res.status(401).json({
                error: `用户名或密码错误 (剩余尝试次数: ${3 - attempts})`
            });
        }
    }
}));

// Token刷新
app.post("/api/refresh-token", asyncHandler(async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
        return res.status(401).json({ error: '未提供Refresh Token' });
    }

    try {
        const decoded = jwt.verify(refreshToken, REFRESH_SECRET_KEY);

        // 获取最新的角色信息
        const user = await new Promise((resolve, reject) => {
            db.get("SELECT * FROM users WHERE id = ?", [decoded.id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        if (!user) return res.status(401).json({ error: '用户不存在' });

        // 生成新的Access Token
        const accessToken = generateAccessToken(user);

        res.json({
            token: accessToken,
            expiresIn: ACCESS_TOKEN_EXPIRY,
            role: user.role
        });
    } catch (err) {
        // Refresh Token无效或过期
        res.clearCookie('refreshToken');
        return res.status(403).json({ error: 'Refresh Token无效或已过期' });
    }
}));

// --- Data APIs ---

// Generic query helper
const run = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
};

const get = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

// Logging Helper
const logActivity = async (userId, action, details) => {
    try {
        const detailsStr = typeof details === 'string' ? details : JSON.stringify(details);
        await run("INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)", [userId, action, detailsStr]);
    } catch (e) {
        console.error("Failed to log activity:", e);
    }
};

// --- Hierarchical ID Helpers ---

// Get the user ID for schedules: sub-accounts manage parent's schedule, else own.
const getScheduleUserId = (user) => {
    return user.role === 'subadmin' ? user.parent_id : user.id;
};

// Get the user ID for speakers: sub-accounts manage parent's speakers, else own.
const getSpeakerUserId = (user) => {
    return user.role === 'subadmin' ? user.parent_id : user.id;
};

// Get the root admin ID for sharing themes/songs (recursive search for Root).
const getLibraryUserId = async (user) => {
    let currentId = user.id;
    let parentId = user.parent_id;

    // Simple 3-tier check: if I have a parent, it might be the Root or a User.
    // If that parent has a parent, that one is the Root.
    // For simplicity with sqlite, we can just fetch the hierarchy.
    if (!parentId) return currentId; // I am Root

    const parent = await get("SELECT parent_id FROM users WHERE id = ?", [parentId]);
    if (parent && parent.length > 0 && parent[0].parent_id) {
        return parent[0].parent_id; // Grandparent is Root
    }
    return parentId; // Parent is Root
};

// --- Admin / User Management APIs ---

// Helper to check if user is admin
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: '需要管理员权限' });
    next();
};

// Helper to check if user can manage library (Admin only)
const requireLibraryManager = (req, res, next) => {
    // Admin can manage everything. 
    // User can manage their own speakers (they are Root for their speakers).
    // Sub Admin can manage nothing in the library.
    if (req.user.role === 'admin') return next();
    if (req.user.role === 'user') {
        // We'll allow 'user' to pass here, but individual endpoints must check if they are trying to edit themes/songs.
        return next();
    }
    return res.status(403).json({ error: '权限不足' });
};

// --- Log APIs ---

app.get("/api/logs", authenticateToken, requireAdmin, async (req, res) => {
    try {
        // Auto-cleanup: Delete logs older than 30 days
        await run("DELETE FROM logs WHERE timestamp < datetime('now', '-30 days')");

        const rows = await get("SELECT l.*, u.username FROM logs l LEFT JOIN users u ON l.user_id = u.id ORDER BY l.timestamp DESC");
        res.json({ data: rows });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Clear Database (Admin Only)
app.post("/api/admin/clear-database", authenticateToken, requireAdmin, async (req, res) => {
    try {
        const userId = req.user.id;
        await run("DELETE FROM schedule WHERE user_id = ?", [userId]);
        await run("DELETE FROM speakers WHERE user_id = ? AND id != 0", [userId]);
        await run("DELETE FROM themes WHERE user_id = ? AND id != 0", [userId]);
        await run("DELETE FROM songs WHERE user_id = ? AND id != 0", [userId]);
        res.json({ message: "Database Cleared" });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// List Users (Admin or User can list their own children)
app.get("/api/users", authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'user') {
            return res.status(403).json({ error: "无权访问用户列表" });
        }
        // Users can only see themselves and their children. Admin can see everyone.
        let sql = "SELECT id, username, role, parent_id, failed_attempts, lock_until FROM users";
        let params = [];
        if (req.user.role !== 'admin') {
            sql += " WHERE parent_id = ? OR id = ?";
            params = [req.user.id, req.user.id];
        }
        const rows = await get(sql, params);
        res.json({ data: rows });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Create User (Admin or User can create sub-accounts)
app.post("/api/users", authenticateToken, userValidation, async (req, res) => {
    try {
        // Only Admin or User can create sub-accounts
        if (req.user.role !== 'admin' && req.user.role !== 'user') {
            return res.status(403).json({ error: "无权创建用户" });
        }

        const { username, password, role } = req.body;
        if (!username || !password) return res.status(400).json({ error: "Username and password required" });

        // Regular users can ONLY create subadmins
        const actualRole = req.user.role === 'user' ? 'subadmin' : (role || 'subadmin');
        const parentId = req.user.id;

        const hash = bcrypt.hashSync(password, 10);
        const result = await run("INSERT INTO users (username, password, role, parent_id) VALUES (?, ?, ?, ?)", [username, hash, actualRole, parentId]);
        const userId = result.lastID;

        await logActivity(req.user.id, 'CREATE_USER', { userId, username, role: actualRole });
        res.json({ id: userId });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

// Delete User (Admin can delete anyone, User can delete their own children)
app.delete("/api/users/:id", authenticateToken, idValidation, async (req, res) => {
    try {
        const targetId = req.params.id;
        if (targetId == req.user.id) return res.status(400).json({ error: "Cannot delete yourself" });

        // Admin can delete anyone, User can only delete their own children
        let checkSql = "SELECT * FROM users WHERE id = ?";
        let params = [targetId];
        if (req.user.role !== 'admin') {
            checkSql += " AND parent_id = ?";
            params.push(req.user.id);
        }

        const targetUser = await get(checkSql, params);
        if (!targetUser || targetUser.length === 0) {
            return res.status(404).json({ error: "User not found or no permission" });
        }

        // Delete dependencies
        await run("DELETE FROM logs WHERE user_id = ?", [targetId]);
        await run("DELETE FROM schedule WHERE user_id = ?", [targetId]);
        await run("DELETE FROM speakers WHERE user_id = ? AND id > 0", [targetId]);
        await run("DELETE FROM themes WHERE user_id = ? AND id > 0", [targetId]);
        await run("DELETE FROM songs WHERE user_id = ? AND id > 0", [targetId]);

        await run("DELETE FROM users WHERE id = ?", [targetId]);
        await logActivity(req.user.id, 'DELETE_USER', { target_id: targetId, username: targetUser[0].username });
        res.json({ message: "Deleted" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

// Reset Password (Admin or User for their children)
app.put("/api/users/:id/password", authenticateToken, idValidation, passwordValidation, async (req, res) => {
    try {
        const { password } = req.body;
        if (!password) return res.status(400).json({ error: "Password required" });

        let checkSql = "SELECT * FROM users WHERE id = ?";
        let params = [req.params.id];
        if (req.user.role !== 'admin') {
            checkSql += " AND parent_id = ?";
            params.push(req.user.id);
        }
        const targetUser = await get(checkSql, params);
        if (!targetUser || targetUser.length === 0) {
            return res.status(404).json({ error: "User not found or no permission" });
        }

        const hash = bcrypt.hashSync(password, 10);
        await run("UPDATE users SET password = ? WHERE id = ?", [hash, req.params.id]);
        res.json({ message: "Password updated" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

// Change Own Password
app.post("/api/change-password", authenticateToken, passwordValidation, async (req, res) => {
    try {
        const { password } = req.body;
        if (!password) return res.status(400).json({ error: "Password required" });

        const hash = bcrypt.hashSync(password, 10);
        await run("UPDATE users SET password = ? WHERE id = ?", [hash, req.user.id]);
        res.json({ message: "Password updated" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/speakers", authenticateToken, async (req, res) => {
    try {
        const effectiveId = getSpeakerUserId(req.user);
        const rows = await get("SELECT * FROM speakers WHERE user_id = ? OR id = 0 ORDER BY id ASC", [effectiveId]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.post("/api/speakers", authenticateToken, requireLibraryManager, speakerValidation, async (req, res) => {
    try {
        const { id, name, title, category, nickname, theme_ids } = req.body;
        if (!name) return res.status(400).json({ error: "Name is required" });

        const effectiveId = getSpeakerUserId(req.user);
        let themeIdsStr = '';
        if (Array.isArray(theme_ids)) {
            themeIdsStr = JSON.stringify(theme_ids);
        } else if (typeof theme_ids === 'string') {
            themeIdsStr = theme_ids;
        }

        let result;
        if (id) {
            if (Number(id) === 0) {
                return res.status(400).json({ error: "不能修改待定记录" });
            }
            const updateRes = await run(
                "UPDATE speakers SET name = ?, title = ?, category = ?, nickname = ?, theme_ids = ? WHERE id = ? AND user_id = ?",
                [name, title, category || '', nickname || '', themeIdsStr, id, effectiveId]
            );
            if (updateRes.changes === 0) {
                return res.status(404).json({ error: "演讲者不存在或无权修改" });
            }
            result = { lastID: Number(id) };
            await logActivity(req.user.id, 'UPDATE_SPEAKER', { id, name, title, category, nickname, theme_ids: themeIdsStr });
        } else {
            result = await run("INSERT INTO speakers (name, title, category, nickname, theme_ids, user_id) VALUES (?,?,?,?,?,?)", [name, title, category || '', nickname || '', themeIdsStr, effectiveId]);
            await logActivity(req.user.id, 'CREATE_SPEAKER', { id: result.lastID, name, title, category, nickname, theme_ids: themeIdsStr });
        }
        res.json({ id: result.lastID });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete("/api/speakers/:id", authenticateToken, requireLibraryManager, async (req, res) => {
    try {
        const effectiveId = getSpeakerUserId(req.user);
        // 保护待定记录,不允许删除
        if (req.params.id == 0) {
            return res.status(400).json({ error: "不能删除待定记录" });
        }
        await run("DELETE FROM speakers WHERE id = ? AND user_id = ?", [req.params.id, effectiveId]);
        await logActivity(req.user.id, 'DELETE_SPEAKER', { id: req.params.id });
        res.json({ message: "Deleted" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/themes", authenticateToken, async (req, res) => {
    try {
        const effectiveId = await getLibraryUserId(req.user);
        const rows = await get("SELECT * FROM themes WHERE user_id = ? OR id = 0 ORDER BY id ASC", [effectiveId]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.post("/api/themes", authenticateToken, requireLibraryManager, themeValidation, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: '只有顶层管理员可修改讲题库' });
        const { id, title, description, is_disabled } = req.body;
        const disabledVal = is_disabled ? 1 : 0;
        if (!title) return res.status(400).json({ error: "Title is required" });

        const effectiveId = await getLibraryUserId(req.user);
        // check for duplicate title
        let duplicateSql = "SELECT id FROM themes WHERE title = ? AND user_id = ?";
        let params = [title, effectiveId];
        if (id) {
            duplicateSql += " AND id != ?";
            params.push(id);
        }
        const existing = await get(duplicateSql, params);
        if (existing.length > 0) {
            return res.json({ skipped: true, message: "Duplicate title skipped" });
        }

        let result;
        if (id) {
            if (Number(id) === 0) {
                return res.status(400).json({ error: "不能修改待定记录" });
            }
            const updateRes = await run(
                "UPDATE themes SET title = ?, description = ?, is_disabled = ? WHERE id = ? AND user_id = ?",
                [title, description, disabledVal, id, effectiveId]
            );
            if (updateRes.changes === 0) {
                return res.status(404).json({ error: "讲题不存在或无权修改" });
            }
            result = { lastID: Number(id) };
            await logActivity(req.user.id, 'UPDATE_THEME', { id, title, description, is_disabled: disabledVal });
        } else {
            result = await run("INSERT INTO themes (title, description, is_disabled, user_id) VALUES (?,?,?,?)", [title, description, disabledVal, effectiveId]);
            await logActivity(req.user.id, 'CREATE_THEME', { id: result.lastID, title, description, is_disabled: disabledVal });
        }
        res.json({ id: result.lastID });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete("/api/themes/:id", authenticateToken, requireLibraryManager, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: '只有顶层管理员可删除讲题' });
        const effectiveId = await getLibraryUserId(req.user);
        // 保护待定记录,不允许删除
        if (req.params.id == 0) {
            return res.status(400).json({ error: "不能删除待定记录" });
        }
        await run("DELETE FROM themes WHERE id = ? AND user_id = ?", [req.params.id, effectiveId]);
        await logActivity(req.user.id, 'DELETE_THEME', { id: req.params.id });
        res.json({ message: "Deleted" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/songs", authenticateToken, async (req, res) => {
    try {
        const effectiveId = await getLibraryUserId(req.user);
        const rows = await get("SELECT * FROM songs WHERE user_id = ? OR id = 0 ORDER BY id ASC", [effectiveId]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.post("/api/songs", authenticateToken, requireLibraryManager, songValidation, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: '只有顶层管理员可修改歌曲库' });
        const { id, title, key, lyrics } = req.body;
        if (!title) return res.status(400).json({ error: "Title is required" });

        const effectiveId = await getLibraryUserId(req.user);
        // check for duplicate title
        let duplicateSql = "SELECT id FROM songs WHERE title = ? AND user_id = ?";
        let params = [title, effectiveId];
        if (id) {
            duplicateSql += " AND id != ?";
            params.push(id);
        }
        const existing = await get(duplicateSql, params);
        if (existing.length > 0) {
            return res.json({ skipped: true, message: "Duplicate title skipped" });
        }

        let result;
        if (id) {
            if (Number(id) === 0) {
                return res.status(400).json({ error: "不能修改待定记录" });
            }
            const updateRes = await run(
                "UPDATE songs SET title = ?, key = ?, lyrics = ? WHERE id = ? AND user_id = ?",
                [title, key, lyrics, id, effectiveId]
            );
            if (updateRes.changes === 0) {
                return res.status(404).json({ error: "歌曲不存在或无权修改" });
            }
            result = { lastID: Number(id) };
            await logActivity(req.user.id, 'UPDATE_SONG', { id, title, key });
        } else {
            result = await run("INSERT INTO songs (title, key, lyrics, user_id) VALUES (?,?,?,?)", [title, key, lyrics, effectiveId]);
            await logActivity(req.user.id, 'CREATE_SONG', { id: result.lastID, title, key });
        }
        res.json({ id: result.lastID });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete("/api/songs/:id", authenticateToken, requireLibraryManager, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: '只有顶层管理员可删除歌曲' });
        const effectiveId = await getLibraryUserId(req.user);
        // 保护待定记录,不允许删除
        if (req.params.id == 0) {
            return res.status(400).json({ error: "不能删除待定记录" });
        }
        await run("DELETE FROM songs WHERE id = ? AND user_id = ?", [req.params.id, effectiveId]);
        await logActivity(req.user.id, 'DELETE_SONG', { id: req.params.id });
        res.json({ message: "Deleted" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

// Schedule
app.get("/api/schedule", authenticateToken, async (req, res) => {
    try {
        const effectiveId = getScheduleUserId(req.user);
        const sql = `
            SELECT s.*, sp.name as speaker_name, sp.category as speaker_category, sp.nickname as speaker_nickname, t.title as theme_title, so.title as song_title
            FROM schedule s
            LEFT JOIN speakers sp ON s.speaker_id = sp.id
            LEFT JOIN themes t ON s.theme_id = t.id
            LEFT JOIN songs so ON s.song_id = so.id
            WHERE s.user_id = ?
        `;
        const rows = await get(sql, [effectiveId]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.post("/api/schedule", authenticateToken, scheduleValidation, async (req, res) => {
    try {
        const { date, original_date, speaker_id, theme_id, song_id, is_custom_speaker, is_onsite } = req.body;
        const effectiveId = getScheduleUserId(req.user);

        if (!date) return res.status(400).json({ error: "Date is required" });

        // 更换日期流程
        if (original_date && original_date !== date) {
            const existingOriginal = await get("SELECT * FROM schedule WHERE date = ? AND user_id = ?", [original_date, effectiveId]);
            if (existingOriginal.length === 0) {
                return res.status(404).json({ error: "原日期的排期不存在" });
            }

            if (req.user.role === 'subadmin') {
                if (existingOriginal[0].theme_id !== 0) {
                    return res.status(403).json({ error: "Sub只能修改'待定'讲题的安排" });
                }
                if (theme_id !== 0) {
                    return res.status(403).json({ error: "Sub只能创建'待定'讲题的安排" });
                }
            }

            const targetExisting = await get("SELECT * FROM schedule WHERE date = ? AND user_id = ?", [date, effectiveId]);
            if (targetExisting.length > 0) {
                return res.status(400).json({ error: "目标日期已有排期，请先删除或选择其他日期" });
            }

            await run(`
                UPDATE schedule SET date=?, speaker_id=?, theme_id=?, song_id=?, is_custom_speaker=?, is_onsite=?
                WHERE date=? AND user_id=?
            `, [date, speaker_id, theme_id, song_id, is_custom_speaker, is_onsite ?? 1, original_date, effectiveId]);
            await logActivity(req.user.id, 'UPDATE_SCHEDULE', { original_date, date, speaker_id, theme_id, song_id, is_onsite });
            return res.json({ message: "Updated" });
        }

        // Check if exists
        const existing = await get("SELECT * FROM schedule WHERE date = ? AND user_id = ?", [date, effectiveId]);

        // Sub权限检查
        if (req.user.role === 'subadmin') {
            if (existing.length > 0 && existing[0].theme_id !== 0) {
                return res.status(403).json({ error: "Sub只能修改'待定'讲题的安排" });
            }
            if (theme_id !== 0) {
                return res.status(403).json({ error: "Sub只能创建'待定'讲题的安排" });
            }
        }

        if (existing.length > 0) {
            await run(`
                UPDATE schedule SET speaker_id=?, theme_id=?, song_id=?, is_custom_speaker=?, is_onsite=?
                WHERE date=? AND user_id=?
            `, [speaker_id, theme_id, song_id, is_custom_speaker, is_onsite ?? 1, date, effectiveId]);
            await logActivity(req.user.id, 'UPDATE_SCHEDULE', { date, speaker_id, theme_id, song_id, is_onsite });
            res.json({ message: "Updated" });
        } else {
            const result = await run(`
                INSERT INTO schedule (date, speaker_id, theme_id, song_id, is_custom_speaker, is_onsite, user_id)
                VALUES (?,?,?,?,?,?,?)
            `, [date, speaker_id, theme_id, song_id, is_custom_speaker, is_onsite ?? 1, effectiveId]);
            await logActivity(req.user.id, 'CREATE_SCHEDULE', { date, speaker_id, theme_id, song_id, is_onsite });
            res.json({ id: result.lastID });
        }
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.post("/api/schedules/batch-generate", authenticateToken, batchScheduleValidation, async (req, res) => {
    try {
        const {
            dates,
            speaker_id = 0,
            theme_id = 0,
            song_id = 0,
            is_onsite = 1,
            overwrite = false
        } = req.body;

        const effectiveId = getScheduleUserId(req.user);

        if (req.user.role === 'subadmin' && Number(theme_id) !== 0) {
            return res.status(403).json({ error: "Sub只能创建'待定'讲题的安排" });
        }

        const uniqueDates = [...new Set(dates)];
        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;

        for (const date of uniqueDates) {
            const existing = await get("SELECT * FROM schedule WHERE date = ? AND user_id = ?", [date, effectiveId]);
            if (existing.length > 0) {
                if (!overwrite) {
                    skippedCount++;
                    continue;
                }
                if (req.user.role === 'subadmin' && existing[0].theme_id !== 0) {
                    skippedCount++;
                    continue;
                }
                await run(`
                    UPDATE schedule SET speaker_id=?, theme_id=?, song_id=?, is_custom_speaker=0, is_onsite=?
                    WHERE date=? AND user_id=?
                `, [speaker_id, theme_id, song_id, is_onsite ?? 1, date, effectiveId]);
                updatedCount++;
            } else {
                await run(`
                    INSERT INTO schedule (date, speaker_id, theme_id, song_id, is_custom_speaker, is_onsite, user_id)
                    VALUES (?, ?, ?, ?, 0, ?, ?)
                `, [date, speaker_id, theme_id, song_id, is_onsite ?? 1, effectiveId]);
                createdCount++;
            }
        }

        await logActivity(req.user.id, 'BATCH_CREATE_SCHEDULE', {
            total: uniqueDates.length,
            created: createdCount,
            updated: updatedCount,
            skipped: skippedCount,
            speaker_id,
            theme_id,
            song_id,
            is_onsite
        });

        res.json({
            created: createdCount,
            updated: updatedCount,
            skipped: skippedCount,
            message: `成功生成 ${createdCount} 个排期` +
                (updatedCount > 0 ? `，更新 ${updatedCount} 个` : '') +
                (skippedCount > 0 ? `，跳过 ${skippedCount} 个` : '')
        });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.delete("/api/schedule/:date", authenticateToken, dateValidation, async (req, res) => {
    try {
        const effectiveId = getScheduleUserId(req.user);

        // Sub权限检查
        if (req.user.role === 'subadmin') {
            const existing = await get("SELECT * FROM schedule WHERE date = ? AND user_id = ?", [req.params.date, effectiveId]);
            if (existing.length > 0 && existing[0].theme_id !== 0) {
                return res.status(403).json({ error: "Sub不能删除已有讲题的安排" });
            }
        }

        await run("DELETE FROM schedule WHERE date = ? AND user_id = ?", [req.params.date, effectiveId]);
        await logActivity(req.user.id, 'DELETE_SCHEDULE', { date: req.params.date });
        res.json({ message: "Deleted" });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

// --- Logic Endpoints (replacing raw SQL) ---

app.get("/api/schedules/check-conflict", authenticateToken, async (req, res) => {
    try {
        const { theme_id, date, exclude_date } = req.query;
        if (!theme_id || !date) return res.status(400).json({ error: "Missing theme_id or date" });

        const effectiveId = getScheduleUserId(req.user);

        // 待定主题(ID=0)不参与冲突检测
        if (theme_id == 0) {
            return res.json({ conflict: false, conflicts: [] });
        }

        const sixMonthsAgo = dayjs(date).subtract(6, 'months').format('YYYY-MM-DD');
        let sql = `
            SELECT id, date FROM schedule 
            WHERE theme_id = ? AND date >= ? AND date < ? AND user_id = ?
        `;
        const params = [theme_id, sixMonthsAgo, date, effectiveId];
        if (exclude_date) {
            sql += ` AND date != ?`;
            params.push(exclude_date);
        }
        const rows = await get(sql, params);
        res.json({ conflict: rows.length > 0, conflicts: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/schedules/next-theme", authenticateToken, async (req, res) => {
    try {
        const { date } = req.query;
        if (!date) return res.status(400).json({ error: "Missing date" });

        const effectiveId = getScheduleUserId(req.user);
        const sql = `
            SELECT s.date, t.title as theme_title
            FROM schedule s
            LEFT JOIN themes t ON s.theme_id = t.id
            WHERE s.date > ? AND s.user_id = ?
            ORDER BY s.date ASC
            LIMIT 1
        `;
        const rows = await get(sql, [date, effectiveId]);
        res.json({ data: rows[0] || null });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

// --- New Endpoints to replace raw SQL ---

app.get("/api/schedules/month", authenticateToken, yearMonthValidation, async (req, res) => {
    try {
        const { year, month } = req.query; // month is 0-indexed
        const start = `${year}-${String(parseInt(month) + 1).padStart(2, '0')}-01`;
        const end = `${year}-${String(parseInt(month) + 1).padStart(2, '0')}-31`;

        const effectiveId = getScheduleUserId(req.user);

        const sql = `
            SELECT s.*, 
                   sp.name as speaker_name, 
                   sp.category as speaker_category, 
                   sp.nickname as speaker_nickname, 
                   t.title as theme_title, 
                   so.title as song_title,
                   (SELECT group_concat(name, ', ') FROM speakers WHERE id = s.speaker_id) as speaker_name_joined
            FROM schedule s
            LEFT JOIN speakers sp ON s.speaker_id = sp.id
            LEFT JOIN themes t ON s.theme_id = t.id
            LEFT JOIN songs so ON s.song_id = so.id
            WHERE s.user_id = ? AND s.date >= ? AND s.date <= ?
            ORDER BY s.date ASC
        `;
        const rows = await get(sql, [effectiveId, start, end]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/schedules/week", authenticateToken, async (req, res) => {
    try {
        const { start, end } = req.query;
        const effectiveId = getScheduleUserId(req.user);
        const sql = `
            SELECT s.date, sp.name as speaker, sp.category as speaker_category, sp.nickname as speaker_nickname, t.title as theme, so.title as song, s.is_custom_speaker
            FROM schedule s
            LEFT JOIN speakers sp ON s.speaker_id = sp.id
            LEFT JOIN themes t ON s.theme_id = t.id
            LEFT JOIN songs so ON s.song_id = so.id
            WHERE s.user_id = ? AND s.date >= ? AND s.date <= ?
            ORDER BY s.date
        `;
        const rows = await get(sql, [effectiveId, start, end]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/schedules/upcoming", authenticateToken, async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const effectiveId = getScheduleUserId(req.user);
        const sql = `
            SELECT s.*, 
                   sp.name as speaker_name, 
                   sp.category as speaker_category, 
                   sp.nickname as speaker_nickname, 
                   t.title as theme_title, 
                   so.title as song_title,
                   (SELECT group_concat(name, ', ') FROM speakers WHERE id = s.speaker_id) as speaker_name_joined
            FROM schedule s
            LEFT JOIN speakers sp ON s.speaker_id = sp.id
            LEFT JOIN themes t ON s.theme_id = t.id
            LEFT JOIN songs so ON s.song_id = so.id
            WHERE s.user_id = ? AND s.date >= ?
            ORDER BY s.date ASC
        `;
        const rows = await get(sql, [effectiveId, today]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/schedules/export", authenticateToken, async (req, res) => {
    try {
        if (req.user.role === 'subadmin') {
            return res.status(403).json({ error: "Sub禁用的导出功能" });
        }
        const effectiveId = getScheduleUserId(req.user);
        const sql = `
            SELECT s.date, sp.name as speaker, sp.category as speaker_category, sp.nickname as speaker_nickname, t.title as theme, so.title as song, s.is_custom_speaker, s.is_onsite
            FROM schedule s
            LEFT JOIN speakers sp ON s.speaker_id = sp.id
            LEFT JOIN themes t ON s.theme_id = t.id
            LEFT JOIN songs so ON s.song_id = so.id
            WHERE s.user_id = ?
            ORDER BY s.date DESC
        `;
        const rows = await get(sql, [effectiveId]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});

app.get("/api/stats/year", authenticateToken, async (req, res) => {
    try {
        const { year } = req.query;
        const start = `${year}-01-01`;
        const end = `${year}-12-31`;
        const effectiveId = getScheduleUserId(req.user);

        const sql = `SELECT date, theme_id FROM schedule WHERE user_id = ? AND date >= ? AND date <= ?`;
        const rows = await get(sql, [effectiveId, start, end]);
        res.json({ data: rows });
    } catch (e) { res.status(400).json({ error: e.message }); }
});


app.post("/api/schedules/import", authenticateToken, async (req, res) => {
    try {
        const schedules = req.body;
        if (!Array.isArray(schedules)) return res.status(400).json({ error: "Array expected" });

        // Sub禁止导入
        if (req.user.role === 'subadmin') {
            return res.status(403).json({ error: "Sub禁用的导入功能" });
        }

        const effectiveId = getScheduleUserId(req.user);
        const libraryId = await getLibraryUserId(req.user);
        const speakerIdForImport = getSpeakerUserId(req.user);

        let importedCount = 0;
        let errors = [];

        // Helper to find or create speaker
        const resolveSpeaker = async (name) => {
            if (!name) return 0;
            const existing = await get("SELECT id FROM speakers WHERE name = ? AND user_id = ?", [name, speakerIdForImport]);
            if (existing.length > 0) return existing[0].id;
            const res = await run("INSERT INTO speakers (name, title, category, nickname, user_id) VALUES (?, ?, '', '', ?)", [name, '', speakerIdForImport]);
            return res.lastID;
        };

        // Helper to find or create theme (Shared from root)
        const resolveTheme = async (title) => {
            if (!title) return 0;
            const existing = await get("SELECT id FROM themes WHERE title = ? AND user_id = ?", [title, libraryId]);
            if (existing.length > 0) return existing[0].id;
            // Only admin can create themes in the root library
            if (req.user.role !== 'admin') return 0;
            const res = await run("INSERT INTO themes (title, description, user_id) VALUES (?, ?, ?)", [title, '', libraryId]);
            return res.lastID;
        };

        // Helper to find or create song (Shared from root)
        const resolveSong = async (title) => {
            if (!title) return 0;
            const existing = await get("SELECT id FROM songs WHERE title = ? AND user_id = ?", [title, libraryId]);
            if (existing.length > 0) return existing[0].id;
            // Only admin can create songs in the root library
            if (req.user.role !== 'admin') return 0;
            const res = await run("INSERT INTO songs (title, key, lyrics, user_id) VALUES (?, ?, ?, ?)", [title, '', '', libraryId]);
            return res.lastID;
        };

        for (const item of schedules) {
            if (!item.date) {
                errors.push({ item, error: "Missing date" });
                continue;
            }

            try {
                const speakerId = await resolveSpeaker(item.Speaker || item.speaker);
                const themeId = await resolveTheme(item.Theme || item.theme);
                const songId = await resolveSong(item.Song || item.song);

                const existing = await get("SELECT id FROM schedule WHERE date = ? AND user_id = ?", [item.date, effectiveId]);
                if (existing.length > 0) {
                    await run(`
                        UPDATE schedule SET speaker_id=?, theme_id=?, song_id=?, is_custom_speaker=0
                        WHERE date=? AND user_id=?
                    `, [speakerId, themeId, songId, item.date, effectiveId]);
                } else {
                    await run(`
                        INSERT INTO schedule (date, speaker_id, theme_id, song_id, is_custom_speaker, user_id)
                        VALUES (?, ?, ?, ?, 0, ?)
                    `, [item.date, speakerId, themeId, songId, effectiveId]);
                }
                importedCount++;
            } catch (err) {
                errors.push({ item, error: err.message });
            }
        }

        res.json({ message: `Imported ${importedCount} items`, errors });
        await logActivity(req.user.id, 'IMPORT_SCHEDULE', { count: importedCount, errors });

    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Raw Query - DISABLED FOR SECURITY
app.post("/api/query", authenticateToken, async (req, res) => {
    res.status(403).json({ error: "Raw SQL queries are disabled for security." });
});

// --- 备份管理API (仅管理员) ---
const { createBackup, listBackups, restoreBackup, deleteBackup, cleanupOldBackups } = require('./utils/backup');

// 创建备份
app.post("/api/admin/backup", authenticateToken, requireAdmin, asyncHandler(async (req, res) => {
    const result = await createBackup();
    res.json(result);
}));

// 获取备份列表
app.get("/api/admin/backups", authenticateToken, requireAdmin, asyncHandler(async (req, res) => {
    const backups = await listBackups();
    res.json({ data: backups });
}));

// 恢复备份
app.post("/api/admin/restore/:filename", authenticateToken, requireAdmin, asyncHandler(async (req, res) => {
    const result = await restoreBackup(req.params.filename);
    res.json(result);
}));

// 删除备份
app.delete("/api/admin/backup/:filename", authenticateToken, requireAdmin, asyncHandler(async (req, res) => {
    const result = await deleteBackup(req.params.filename);
    res.json(result);
}));

// --- 404处理 ---
app.use(notFoundHandler);

// --- 全局错误处理 ---
app.use(errorHandler);

// --- 自动清理 6 个月前的演讲排期 ---
const cleanupOldSchedules = async () => {
    try {
        const cutoffDate = dayjs().subtract(6, 'months').format('YYYY-MM-DD');
        const result = await run("DELETE FROM schedule WHERE date < ?", [cutoffDate]);
        if (result.changes > 0) {
            console.log(`🧹 自动清理过期排期: 已删除 ${result.changes} 条 (${cutoffDate} 之前)`);
            await logActivity(null, 'AUTO_CLEANUP_SCHEDULE', {
                cutoffDate,
                deletedCount: result.changes
            });
        } else {
            console.log(`🧹 自动清理检查完成: 无 ${cutoffDate} 之前的过期排期`);
        }
    } catch (e) {
        console.error('自动清理过期排期失败:', e);
    }
};

const setupAutoCleanup = () => {
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const runDailyCleanup = async () => {
        await cleanupOldSchedules();
        try {
            await cleanupOldBackups(7);
        } catch (e) {
            console.error('清理过期备份失败:', e);
        }
    };
    // 启动后延迟 5 秒执行首次检查，之后每 24 小时检查一次
    setTimeout(() => {
        runDailyCleanup();
        setInterval(runDailyCleanup, ONE_DAY_MS);
    }, 5000);
};

// 启动服务器 (只监听 localhost，增强安全性)
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
    console.log(`🚀 Server running on ${HOST}:${PORT}`);
    console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);

    // 启动每日自动清理过期排期与超过一周的备份
    setupAutoCleanup();
});
