const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

const DBSOURCE = "speech.db";

let db = new sqlite3.Database(DBSOURCE, (err) => {
    if (err) {
        console.error(err.message);
        throw err;
    } else {
        console.log('Connected to the SQLite database.');

        db.serialize(() => {
            db.run("PRAGMA foreign_keys = ON");
            db.run("PRAGMA journal_mode = WAL");

            const ensureColumn = (table, column, definition) => {
                db.all(`PRAGMA table_info(${table})`, (err, rows) => {
                    if (!err && rows && !rows.some(r => r.name === column)) {
                        console.log(`Migrating ${table}: Adding ${column} column`);
                        db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
                    }
                });
            };

            // Create Tables
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username text UNIQUE,
                password text,
                failed_attempts INTEGER DEFAULT 0,
                lock_until DATETIME,
                role text DEFAULT 'user',
                parent_id INTEGER,
                FOREIGN KEY(parent_id) REFERENCES users(id)
            )`, (err) => {
                if (!err) {
                    ensureColumn('users', 'role', "text DEFAULT 'user'");
                    ensureColumn('users', 'parent_id', 'INTEGER');

                    // Insert default user if not exists
                    const insert = 'INSERT INTO users (username, password, role) VALUES (?,?,?)';
                    const hash = bcrypt.hashSync('123456', 10);
                    db.run(insert, ["admin", hash, 'admin'], (err) => {
                        // Update admin role if exists
                        if (err && err.message.includes('UNIQUE constraint failed')) {
                            db.run("UPDATE users SET role = 'admin' WHERE username = 'admin'");
                        }
                    });
                }
            });

            const createTable = (name, schema) => {
                db.run(`CREATE TABLE IF NOT EXISTS ${name} (${schema})`, (err) => {
                    if (!err) {
                        ensureColumn(name, 'user_id', 'INTEGER REFERENCES users(id)');
                    }
                });
            };

            createTable('speakers', `
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name text,
                title text,
                category text,
                nickname text,
                theme_ids text,
                user_id INTEGER,
                FOREIGN KEY(user_id) REFERENCES users(id)
            `);
            ensureColumn('speakers', 'category', 'text');
            ensureColumn('speakers', 'nickname', 'text');
            ensureColumn('speakers', 'theme_ids', 'text');

            createTable('themes', `
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title text,
                description text,
                is_disabled INTEGER DEFAULT 0,
                user_id INTEGER,
                FOREIGN KEY(user_id) REFERENCES users(id)
            `);
            ensureColumn('themes', 'is_disabled', 'INTEGER DEFAULT 0');

            createTable('songs', `
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title text,
                key text,
                lyrics text,
                user_id INTEGER,
                FOREIGN KEY(user_id) REFERENCES users(id)
            `);

            createTable('logs', `
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                action text,
                details text,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            `);

            createTable('schedule', `
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date text,
                speaker_id INTEGER,
                theme_id INTEGER,
                song_id INTEGER,
                is_custom_speaker INTEGER DEFAULT 0,
                is_onsite INTEGER DEFAULT 1,
                user_id INTEGER,
                FOREIGN KEY(speaker_id) REFERENCES speakers(id),
                FOREIGN KEY(theme_id) REFERENCES themes(id),
                FOREIGN KEY(song_id) REFERENCES songs(id),
                FOREIGN KEY(user_id) REFERENCES users(id)
            `);
            ensureColumn('schedule', 'is_onsite', 'INTEGER DEFAULT 1');

            // 初始化全局共享的"待定"记录 (ID=0)
            db.get("SELECT id FROM users ORDER BY id ASC LIMIT 1", [], (err, row) => {
                if (err) {
                    console.error('Error fetching default user:', err);
                    return;
                }
                const defaultUserId = row ? row.id : 1;
                db.run(`INSERT OR IGNORE INTO speakers (id, name, title, category, nickname, user_id) VALUES (0, '待定', '', '', '', ?)`, [defaultUserId]);
                db.run(`INSERT OR IGNORE INTO themes (id, title, description, user_id) VALUES (0, '待定', '', ?)`, [defaultUserId]);
                db.run(`INSERT OR IGNORE INTO songs (id, title, key, lyrics, user_id) VALUES (0, '待定', '', '', ?)`, [defaultUserId]);
                console.log('✅ 待定记录已初始化');
            });
        });
    }
});

module.exports = db;
