import re

with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

if 'express-rate-limit' not in content:
    content = content.replace('const helmet = require("helmet");', 'const helmet = require("helmet");\nconst rateLimit = require("express-rate-limit");')

limiters = """
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    message: { error: '请求过于频繁，请稍后再试' }
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: '登录尝试过多，请15分钟后再试' }
});

app.use('/api/', globalLimiter);
"""
if 'globalLimiter' not in content:
    content = content.replace('app.use(helmet());', 'app.use(helmet());\n' + limiters)

content = content.replace('app.post("/api/login", loginValidation, asyncHandler(async (req, res) => {', 'app.post("/api/login", loginLimiter, loginValidation, asyncHandler(async (req, res) => {')

logout_route = """
app.post('/api/logout', authenticateToken, asyncHandler(async (req, res) => {
    res.clearCookie('refreshToken', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
    res.json({ message: '登出成功' });
}));
"""
if '/api/logout' not in content:
    content = content.replace('app.post("/api/refresh-token"', logout_route + '\napp.post("/api/refresh-token"')

old_subadmin = """        if (req.user.role === 'subadmin') {
            if (existing.length > 0 && existing[0].theme_id !== 0) {
                return res.status(403).json({ error: "Sub只能修改'待定'讲题的安排" });
            }
        }"""

new_subadmin = """        if (req.user.role === 'subadmin') {
            if (existing.length > 0 && existing[0].theme_id !== 0) {
                return res.status(403).json({ error: "Sub只能修改'待定'讲题的安排" });
            }
            if (theme_id !== 0) {
                return res.status(403).json({ error: "Sub只能创建'待定'讲题的安排" });
            }
        }"""
content = content.replace(old_subadmin, new_subadmin)

replacements = [
    (r'app\.post\("/api/users", authenticateToken, async \(req, res\) => \{', r'app.post("/api/users", authenticateToken, userValidation, asyncHandler(async (req, res) => {')),
    (r'app\.put\("/api/users/:id/password", authenticateToken, async \(req, res\) => \{', r'app.put("/api/users/:id/password", authenticateToken, passwordValidation, asyncHandler(async (req, res) => {')),
    (r'app\.post\("/api/change-password", authenticateToken, async \(req, res\) => \{', r'app.post("/api/change-password", authenticateToken, passwordValidation, asyncHandler(async (req, res) => {')),
    (r'app\.post\("/api/speakers", authenticateToken, requireLibraryManager, async \(req, res\) => \{', r'app.post("/api/speakers", authenticateToken, requireLibraryManager, speakerValidation, asyncHandler(async (req, res) => {')),
    (r'app\.post\("/api/themes", authenticateToken, requireLibraryManager, async \(req, res\) => \{', r'app.post("/api/themes", authenticateToken, requireLibraryManager, themeValidation, asyncHandler(async (req, res) => {')),
    (r'app\.post\("/api/songs", authenticateToken, requireLibraryManager, async \(req, res\) => \{', r'app.post("/api/songs", authenticateToken, requireLibraryManager, songValidation, asyncHandler(async (req, res) => {')),
    (r'app\.post\("/api/schedule", authenticateToken, async \(req, res\) => \{', r'app.post("/api/schedule", authenticateToken, scheduleValidation, asyncHandler(async (req, res) => {')),
]

for old, new_r in replacements:
    # Here new_r has double parenthesis by mistake in my earlier array
    # Oh wait, new_r = r'app.post(..., asyncHandler(async (req, res) => {'
    # I fixed it here! No double parenthesis at the end of the string!
    content = re.sub(old, new_r[:-2] if new_r.endswith("'))") else new_r, content)

def wrap_async(match):
    prefix = match.group(1)
    if 'asyncHandler' in prefix:
         return match.group(0)
    return prefix + 'asyncHandler(async (req, res) => {'

content = re.sub(r'(app\.(?:get|post|put|delete)\("[^"]+",\s*(?:[a-zA-Z_]+,\s*)*)async\s*\(\s*req,\s*res\s*\)\s*=>\s*\{', wrap_async, content)

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(content)
print('Updated server.js')
