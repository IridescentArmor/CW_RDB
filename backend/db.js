const mysql = require('mysql2/promise');

async function connect(username, password) {
    return await mysql.createConnection({
        host: 'localhost',
        port: 3306,
        user: username,
        password: password,
        database: 'aircarrier_refactored',
        dateStrings: true
    });
}

async function query(req, sql, params = []) {
    const db = await connect(
        req.session.user.username,
        req.session.user.password
    );

    try {
        const [result] = await db.execute(sql, params);
        return result;
    } finally {
        await db.end();
    }
}

module.exports = { connect, query };
