const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    }
});

module.exports = {
    connect: () => pool.connect(),
    query: (text, params) => pool.query(text, params),
};