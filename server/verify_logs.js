const db = require("./database.js");

const runQuery = (sql) => {
    return new Promise((resolve, reject) => {
        db.all(sql, [], (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

const checkLogs = async () => {
    try {
        console.log("Checking logs table...");
        const logs = await runQuery("SELECT * FROM logs");
        console.log(`Found ${logs.length} logs.`);
        console.log(JSON.stringify(logs, null, 2));
    } catch (e) {
        console.error("Error:", e);
    }
};

checkLogs();
