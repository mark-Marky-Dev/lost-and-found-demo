CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at DATETIME(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  INDEX idx_sessions_expires (expires_at)
);

CREATE TABLE IF NOT EXISTS settings (
  id TINYINT PRIMARY KEY,
  auto_approve TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS items (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NULL,
  type ENUM('lost', 'found') NOT NULL,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL,
  location VARCHAR(80) NOT NULL,
  item_date DATE NOT NULL,
  description TEXT NOT NULL,
  photo VARCHAR(255) NULL,
  contact_name VARCHAR(120) NOT NULL,
  contact_email VARCHAR(190) NOT NULL,
  contact_phone VARCHAR(40) NULL,
  owner_name VARCHAR(120) NOT NULL,
  status ENUM('open', 'claimed', 'resolved') NOT NULL DEFAULT 'open',
  approved TINYINT(1) NOT NULL DEFAULT 1,
  claimed_by VARCHAR(120) NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_items_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  INDEX idx_items_visibility (approved, user_id),
  INDEX idx_items_created (created_at)
);

CREATE TABLE IF NOT EXISTS claims (
  id VARCHAR(32) PRIMARY KEY,
  item_id VARCHAR(32) NOT NULL,
  user_id VARCHAR(32) NULL,
  user_name VARCHAR(120) NOT NULL,
  user_email VARCHAR(190) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('pending', 'approved', 'declined') NOT NULL DEFAULT 'pending',
  created_at DATETIME(3) NOT NULL,
  responded_at DATETIME(3) NULL,
  CONSTRAINT fk_claims_item FOREIGN KEY (item_id) REFERENCES items (id) ON DELETE CASCADE,
  CONSTRAINT fk_claims_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  UNIQUE KEY uniq_claim_user (item_id, user_id),
  INDEX idx_claims_item (item_id)
);
