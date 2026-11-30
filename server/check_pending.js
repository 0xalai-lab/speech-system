const db = require("./database.js");

const checkPending = async () => {
    const list = ['speakers', 'themes', 'songs'];
    for (const table of list) {
        db.all(`SELECT * FROM ${table} WHERE id = 0`, [], (err, rows) => {
            if (err) console.error(err);
            else console.log(`${table} pending count: ${rows.length}`, rows);
        });
    }
    // Also check if any schedule uses 0
    db.all(`SELECT * FROM schedule WHERE speaker_id=0 OR theme_id=0 OR song_id=0 LIMIT 5`, [], (err, rows) => {
        if (err) console.error(err);
        else console.log("Schedules using 0:", rows);
    });
};

setTimeout(checkPending, 1000); // wait for db init
