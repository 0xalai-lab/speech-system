const sqlite3 = require('sqlite3').verbose();

const DBSOURCE = "./speech.db";

// 连接数据库
let db = new sqlite3.Database(DBSOURCE, (err) => {
    if (err) {
        console.error('❌ 数据库连接失败:', err.message);
        process.exit(1);
    }
    console.log('✅ 已连接到数据库');
});

// 初始化待定记录
const initializePendingRecords = async () => {
    try {
        // 获取所有用户
        const users = await new Promise((resolve, reject) => {
            db.all("SELECT id FROM users", [], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });

        console.log(`找到 ${users.length} 个用户`);

        for (const user of users) {
            // 插入待定讲者 (ID=0)
            await new Promise((resolve, reject) => {
                db.run(`INSERT OR REPLACE INTO speakers (id, name, title, user_id) VALUES (0, '待定', '', ?)`,
                    [user.id],
                    (err) => {
                        if (err) reject(err);
                        else {
                            console.log(`✅ 已为用户 ${user.id} 创建/更新待定讲者记录`);
                            resolve();
                        }
                    }
                );
            });

            // 插入待定主题 (ID=0)
            await new Promise((resolve, reject) => {
                db.run(`INSERT OR REPLACE INTO themes (id, title, description, user_id) VALUES (0, '待定', '', ?)`,
                    [user.id],
                    (err) => {
                        if (err) reject(err);
                        else {
                            console.log(`✅ 已为用户 ${user.id} 创建/更新待定主题记录`);
                            resolve();
                        }
                    }
                );
            });

            // 插入待定歌曲 (ID=0)
            await new Promise((resolve, reject) => {
                db.run(`INSERT OR REPLACE INTO songs (id, title, key, lyrics, user_id) VALUES (0, '待定', '', '', ?)`,
                    [user.id],
                    (err) => {
                        if (err) reject(err);
                        else {
                            console.log(`✅ 已为用户 ${user.id} 创建/更新待定歌曲记录`);
                            resolve();
                        }
                    }
                );
            });
        }

        console.log('✅ 所有待定记录初始化完成');

        // 关闭数据库
        db.close((err) => {
            if (err) {
                console.error('❌ 关闭数据库失败:', err.message);
            } else {
                console.log('✅ 数据库已关闭');
            }
        });
    } catch (error) {
        console.error('❌ 错误:', error);
        process.exit(1);
    }
};

initializePendingRecords();
