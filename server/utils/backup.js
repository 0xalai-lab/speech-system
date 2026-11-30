const fs = require('fs');
const path = require('path');

const BACKUP_DIR = process.env.BACKUP_DIR || './backups';
const DB_PATH = process.env.DB_PATH || './speech.db';

/**
 * 确保备份目录存在
 */
const ensureBackupDir = () => {
    if (!fs.existsSync(BACKUP_DIR)) {
        fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
};

/**
 * 创建数据库备份
 */
const createBackup = () => {
    return new Promise((resolve, reject) => {
        try {
            ensureBackupDir();

            // 生成备份文件名: speech_backup_YYYYMMDD_HHMMSS.db
            const timestamp = new Date().toISOString()
                .replace(/:/g, '-')
                .replace(/\..+/, '')
                .replace('T', '_');
            const backupFilename = `speech_backup_${timestamp}.db`;
            const backupPath = path.join(BACKUP_DIR, backupFilename);

            // 复制数据库文件
            fs.copyFileSync(DB_PATH, backupPath);

            // 自动清理超过 7 天的旧备份，只保留最新一周的备份
            cleanupOldBackups(7).catch(err => console.error('清理旧备份失败:', err));

            resolve({
                filename: backupFilename,
                path: backupPath,
                size: fs.statSync(backupPath).size,
                createdAt: new Date().toISOString()
            });
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 获取所有备份文件列表
 */
const listBackups = () => {
    return new Promise((resolve, reject) => {
        try {
            ensureBackupDir();

            const files = fs.readdirSync(BACKUP_DIR);
            const backups = files
                .filter(file => file.startsWith('speech_backup_') && file.endsWith('.db'))
                .map(file => {
                    const filePath = path.join(BACKUP_DIR, file);
                    const stats = fs.statSync(filePath);
                    return {
                        filename: file,
                        size: stats.size,
                        createdAt: stats.mtime.toISOString()
                    };
                })
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            resolve(backups);
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 恢复数据库备份
 */
const restoreBackup = (filename) => {
    return new Promise((resolve, reject) => {
        try {
            const backupPath = path.join(BACKUP_DIR, filename);

            // 安全检查:确保文件在备份目录内，防止路径穿越攻击
            const resolvedPath = path.resolve(backupPath);
            const resolvedBackupDir = path.resolve(BACKUP_DIR);
            if (!resolvedPath.startsWith(resolvedBackupDir)) {
                return reject(new Error('非法的备份文件路径'));
            }

            // 检查备份文件是否存在
            if (!fs.existsSync(backupPath)) {
                return reject(new Error('备份文件不存在'));
            }

            // 创建当前数据库的临时备份
            const tempBackup = `${DB_PATH}.temp_${Date.now()}`;
            fs.copyFileSync(DB_PATH, tempBackup);

            try {
                // 恢复备份
                fs.copyFileSync(backupPath, DB_PATH);

                // 删除临时备份
                fs.unlinkSync(tempBackup);

                resolve({
                    message: '数据库恢复成功',
                    restoredFrom: filename
                });
            } catch (error) {
                // 恢复失败,还原原数据库
                fs.copyFileSync(tempBackup, DB_PATH);
                fs.unlinkSync(tempBackup);
                reject(error);
            }
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 删除备份文件
 */
const deleteBackup = (filename) => {
    return new Promise((resolve, reject) => {
        try {
            const backupPath = path.join(BACKUP_DIR, filename);

            // 检查文件是否存在
            if (!fs.existsSync(backupPath)) {
                return reject(new Error('备份文件不存在'));
            }

            // 安全检查:确保文件在备份目录内
            const resolvedPath = path.resolve(backupPath);
            const resolvedBackupDir = path.resolve(BACKUP_DIR);
            if (!resolvedPath.startsWith(resolvedBackupDir)) {
                return reject(new Error('非法的文件路径'));
            }

            fs.unlinkSync(backupPath);
            resolve({ message: '备份文件已删除' });
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * 清理超过指定天数的旧备份（默认只保留最新 7 天）
 */
const cleanupOldBackups = (retentionDays = parseInt(process.env.BACKUP_RETENTION_DAYS || '7', 10)) => {
    return new Promise((resolve, reject) => {
        try {
            ensureBackupDir();
            const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
            const files = fs.readdirSync(BACKUP_DIR);
            const deletedFiles = [];

            for (const file of files) {
                if (file.startsWith('speech_backup_') && file.endsWith('.db')) {
                    const filePath = path.join(BACKUP_DIR, file);
                    const stats = fs.statSync(filePath);
                    if (stats.mtimeMs < cutoffMs) {
                        fs.unlinkSync(filePath);
                        deletedFiles.push(file);
                    }
                }
            }

            if (deletedFiles.length > 0) {
                console.log(`🧹 自动清理过期备份: 已删除 ${deletedFiles.length} 个超过 ${retentionDays} 天的备份`);
            }

            resolve({ deletedCount: deletedFiles.length, deletedFiles });
        } catch (error) {
            reject(error);
        }
    });
};

module.exports = {
    createBackup,
    listBackups,
    restoreBackup,
    deleteBackup,
    cleanupOldBackups
};
