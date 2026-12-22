const mysql = require('mysql2/promise');

const localHost = ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST || 'localhost');
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'sunbeam_course_management',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
  dateStrings: true,
  allowPublicKeyRetrieval: localHost,
});

module.exports = pool;
