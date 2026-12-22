USE sunbeam_course_management;

CREATE TABLE IF NOT EXISTS users (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(15) NULL,
  designation VARCHAR(100) NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS courses (
  course_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  course_name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  total_planned_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
  status ENUM('planned', 'active', 'completed', 'archived') NOT NULL DEFAULT 'planned',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS modules (
  module_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  course_id INT UNSIGNED NOT NULL,
  module_name VARCHAR(150) NOT NULL,
  description TEXT NULL,
  planned_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
  status ENUM('planned', 'active', 'completed') NOT NULL DEFAULT 'planned',
  CONSTRAINT fk_modules_course FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS schedules (
  schedule_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  course_id INT UNSIGNED NOT NULL,
  module_id INT UNSIGNED NULL,
  staff_id INT UNSIGNED NOT NULL,
  schedule_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  session_type ENUM('lecture', 'practical', 'workshop', 'other') NOT NULL DEFAULT 'lecture',
  topic VARCHAR(255) NULL,
  status ENUM('scheduled', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_schedules_course FOREIGN KEY (course_id) REFERENCES courses(course_id),
  CONSTRAINT fk_schedules_module FOREIGN KEY (module_id) REFERENCES modules(module_id) ON DELETE SET NULL,
  CONSTRAINT fk_schedules_staff FOREIGN KEY (staff_id) REFERENCES users(user_id),
  CONSTRAINT fk_schedules_creator FOREIGN KEY (created_by) REFERENCES users(user_id),
  INDEX idx_schedules_date (schedule_date),
  INDEX idx_schedules_staff_date (staff_id, schedule_date)
);

CREATE TABLE IF NOT EXISTS teaching_logs (
  log_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  schedule_id INT UNSIGNED NOT NULL,
  staff_id INT UNSIGNED NOT NULL,
  topics_covered TEXT NOT NULL,
  actual_start_time TIME NULL,
  actual_end_time TIME NULL,
  hours_completed DECIMAL(5,2) NOT NULL DEFAULT 0,
  remarks TEXT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  reviewed_by INT UNSIGNED NULL,
  rejection_reason TEXT NULL,
  reviewed_at TIMESTAMP NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_schedule FOREIGN KEY (schedule_id) REFERENCES schedules(schedule_id),
  CONSTRAINT fk_logs_staff FOREIGN KEY (staff_id) REFERENCES users(user_id),
  CONSTRAINT fk_logs_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL,
  UNIQUE KEY uq_teaching_log_schedule_staff (schedule_id, staff_id),
  INDEX idx_logs_status (status)
);
