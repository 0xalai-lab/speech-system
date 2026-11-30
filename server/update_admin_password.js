const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

const DBSOURCE = "./speech.db";

// 连接数据库
let db = new sqlite3.Database(DBSOURCE, (err) => {
    if (err) {
        console.error('❌ 数据库连接失败:', err.message);
        process.exit(1);
    }
    console.log('✅ 已连接到数据库');
});

// 生成密码哈希并更新
const updateAdminPassword = async () => {
    const password = '123456';
    const saltRounds = 10;

    try {
        // 生成哈希
        const hash = await bcrypt.hash(password, saltRounds);
        console.log('🔐 生成的密码哈希:', hash);

        // 更新数据库
        db.run(
            "UPDATE users SET password = ?, failed_attempts = 0, lock_until = NULL WHERE username = 'admin'",
            [hash],
            function (err) {
                if (err) {
                    console.error('❌ 更新失败:', err.message);
                    process.exit(1);
                }

                if (this.changes > 0) {
                    console.log('✅ Admin密码已更新为: 123456');
                    console.log('✅ 失败次数已重置');
                    console.log('✅ 账户锁定已解除');
                } else {
                    console.log('⚠️  未找到admin用户');
                }

                db.close((err) => {
                    if (err) {
                        console.error('❌ 关闭数据库失败:', err.message);
                    } else {
                        console.log('✅ 数据库已关闭');
                    }
                });
            }
        );
    } catch (error) {
        console.error('❌ 错误:', error);
        process.exit(1);
    }
};

updateAdminPassword();
