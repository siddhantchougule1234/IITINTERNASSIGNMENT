
const mysql = require("mysql2/promise");

async function main() {

    // DATABASE CONNECTION
  const db = await mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "siddhant@123",
    port: 3306,
    database: "mysql",
    ssl: undefined,
    allowPublicKeyRetrieval: true
});

    console.log("MySQL Connected Successfully!");

    // CREATE DATABASE
    await db.query("CREATE DATABASE IF NOT EXISTS course_management");
    await db.query("USE course_management");

    // CREATE TABLES
    await db.query(`
        CREATE TABLE IF NOT EXISTS users (
            userId INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100),
            email VARCHAR(100) UNIQUE,
            password VARCHAR(100),
            phone VARCHAR(15),
            designation VARCHAR(100),
            role VARCHAR(50),
            status VARCHAR(20) DEFAULT 'active'
        )
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS courses (
            courseId INT AUTO_INCREMENT PRIMARY KEY,
            courseName VARCHAR(100),
            description TEXT,
            startDate DATE,
            endDate DATE,
            totalPlannedHours INT,
            status VARCHAR(20) DEFAULT 'active'
        )
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS modules (
            moduleId INT AUTO_INCREMENT PRIMARY KEY,
            courseId INT,
            moduleName VARCHAR(100),
            description TEXT,
            plannedHours INT,
            status VARCHAR(20) DEFAULT 'active',
            FOREIGN KEY (courseId) REFERENCES courses(courseId)
        )
    `);

    // ================= USERS MANAGEMENT =================

    async function getAllUsers() {
        const [rows] = await db.query("SELECT * FROM users");
        return rows;
    }

    async function getUserById(id) {
        const [rows] = await db.query(
            "SELECT * FROM users WHERE userId=?", [id]
        );
        return rows[0] || null;
    }

    async function getUserByEmail(email) {
        const [rows] = await db.query(
            "SELECT * FROM users WHERE email=?", [email]
        );
        return rows[0] || null;
    }

    async function createUser(name, email, password, phone, designation, role) {
        const [result] = await db.query(
            `INSERT INTO users
            (name,email,password,phone,designation,role)
            VALUES (?,?,?,?,?,?)`,
            [name,email,password,phone,designation,role]
        );
        return result.insertId;
    }

    async function updateUser(id, name, phone, designation) {
        const [result] = await db.query(
            "UPDATE users SET name=?,phone=?,designation=? WHERE userId=?",
            [name,phone,designation,id]
        );
        return result.affectedRows;
    }

    async function updateUserStatus(id, status) {
        const [result] = await db.query(
            "UPDATE users SET status=? WHERE userId=?",
            [status,id]
        );
        return result.affectedRows;
    }

    async function deleteUser(id) {
        const [result] = await db.query(
            "DELETE FROM users WHERE userId=?", [id]
        );
        return result.affectedRows;
    }


    // ================= COURSES MANAGEMENT =================

    async function getAllCourses() {
        const [rows] = await db.query("SELECT * FROM courses");
        return rows;
    }

    async function getCourseById(id) {
        const [rows] = await db.query(
            "SELECT * FROM courses WHERE courseId=?", [id]
        );
        return rows[0] || null;
    }

    async function createCourse(name, description, start, end, hours) {
        const [result] = await db.query(
            `INSERT INTO courses
            (courseName,description,startDate,endDate,totalPlannedHours)
            VALUES (?,?,?,?,?)`,
            [name,description,start,end,hours]
        );
        return result.insertId;
    }

    async function updateCourse(id, name, description, start, end, hours) {
        const [result] = await db.query(
            `UPDATE courses SET courseName=?,description=?,
            startDate=?,endDate=?,totalPlannedHours=?
            WHERE courseId=?`,
            [name,description,start,end,hours,id]
        );
        return result.affectedRows;
    }

    async function updateCourseStatus(id, status) {
        const [result] = await db.query(
            "UPDATE courses SET status=? WHERE courseId=?",
            [status,id]
        );
        return result.affectedRows;
    }

    async function deleteCourse(id) {
        const [result] = await db.query(
            "DELETE FROM courses WHERE courseId=?", [id]
        );
        return result.affectedRows;
    }

    async function getCoursesByStatus(status) {
        const [rows] = await db.query(
            "SELECT * FROM courses WHERE status=?", [status]
        );
        return rows;
    }


    // ================= MODULES MANAGEMENT =================

    async function getAllModules() {
        const [rows] = await db.query("SELECT * FROM modules");
        return rows;
    }

    async function getModuleById(id) {
        const [rows] = await db.query(
            "SELECT * FROM modules WHERE moduleId=?", [id]
        );
        return rows[0] || null;
    }

    async function getModulesByCourse(id) {
        const [rows] = await db.query(
            "SELECT * FROM modules WHERE courseId=?", [id]
        );
        return rows;
    }

    async function createModule(courseId, name, description, hours) {
        const [result] = await db.query(
            `INSERT INTO modules
            (courseId,moduleName,description,plannedHours)
            VALUES (?,?,?,?)`,
            [courseId,name,description,hours]
        );
        return result.insertId;
    }

    async function updateModule(id, name, description, hours) {
        const [result] = await db.query(
            `UPDATE modules SET moduleName=?,
            description=?,plannedHours=? WHERE moduleId=?`,
            [name,description,hours,id]
        );
        return result.affectedRows;
    }

    async function updateModuleStatus(id, status) {
        const [result] = await db.query(
            "UPDATE modules SET status=? WHERE moduleId=?",
            [status,id]
        );
        return result.affectedRows;
    }

    async function deleteModule(id) {
        const [result] = await db.query(
            "DELETE FROM modules WHERE moduleId=?", [id]
        );
        return result.affectedRows;
    }


    // ================= TEST ALL FUNCTIONS =================

    try {

        console.log("\n===== USERS =====");

        const userId = await createUser(
            "Rahul Patil",
            "rahul" + Date.now() + "@gmail.com",
            "rahul123",
            "9876543210",
            "Student",
            "User"
        );

        console.log("Created User ID:", userId);
        console.log("All Users:", await getAllUsers());
        console.log("User By ID:", await getUserById(userId));
        console.log("User By Email:", await getUserByEmail(
            (await getUserById(userId)).email
        ));

        console.log("Updated Users:", await updateUser(
            userId, "Rahul Updated", "9999999999", "Developer"
        ));

        console.log("User Status:", await updateUserStatus(userId, "inactive"));


        console.log("\n===== COURSES =====");

        const courseId = await createCourse(
            "MERN Stack",
            "Full Stack Development",
            "2026-12-23",
            "2027-03-23",
            120
        );

        console.log("Created Course ID:", courseId);
        console.log("All Courses:", await getAllCourses());
        console.log("Course By ID:", await getCourseById(courseId));

        console.log("Updated Courses:", await updateCourse(
            courseId,
            "Advanced MERN",
            "Advanced Web Development",
            "2026-12-23",
            "2027-03-23",
            150
        ));

        console.log("Course Status:", await updateCourseStatus(courseId, "inactive"));
        console.log("Courses By Status:", await getCoursesByStatus("inactive"));


        console.log("\n===== MODULES =====");

        const moduleId = await createModule(
            courseId,
            "JavaScript",
            "JavaScript Basics",
            30
        );

        console.log("Created Module ID:", moduleId);
        console.log("All Modules:", await getAllModules());
        console.log("Module By ID:", await getModuleById(moduleId));
        console.log("Modules By Course:", await getModulesByCourse(courseId));

        console.log("Updated Modules:", await updateModule(
            moduleId,
            "Advanced JavaScript",
            "Advanced JS Concepts",
            40
        ));

        console.log("Module Status:", await updateModuleStatus(moduleId, "inactive"));


        // DELETE RECORDS
        console.log("\n===== DELETE =====");

        console.log("Deleted Module:", await deleteModule(moduleId));
        console.log("Deleted Course:", await deleteCourse(courseId));
        console.log("Deleted User:", await deleteUser(userId));

        console.log("\nALL OPERATIONS COMPLETED SUCCESSFULLY!");

    } catch (error) {
        console.log("Error:", error.message);
    }

    await db.end();
}

main().catch(error => console.log("Connection Error:", error.message));
