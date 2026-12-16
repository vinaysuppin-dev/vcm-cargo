-- EasyCargo / E-Gov Transport ERP — MySQL 8.0+ Schema
-- Run this file first in MySQL Workbench or mysql CLI on both Office & Home PCs.
-- Every table includes: created_at, created_by, updated_log (JSON), and is_deleted.

CREATE DATABASE IF NOT EXISTS easycargo_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE easycargo_db;

-- 1. Organisations (White-Label Multi-Company Master)
CREATE TABLE IF NOT EXISTS organisations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_name VARCHAR(150) NOT NULL,
  short_code VARCHAR(16) NOT NULL,
  logo_data_url MEDIUMTEXT NULL,
  address VARCHAR(300) NOT NULL,
  gstin VARCHAR(15) NULL,
  pan_no VARCHAR(10) NULL,
  mobile VARCHAR(30) NOT NULL,
  email VARCHAR(150) NULL,
  jurisdiction VARCHAR(100) NOT NULL DEFAULT 'Local',
  account_name VARCHAR(150) NULL,
  bank_name VARCHAR(120) NULL,
  bank_address VARCHAR(250) NULL,
  ifsc_code VARCHAR(15) NULL,
  account_no VARCHAR(40) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_org_short_code (short_code),
  KEY idx_org_deleted (is_deleted)
) ENGINE=InnoDB;

-- 2. Application Settings (Per Organisation)
CREATE TABLE IF NOT EXISTS app_settings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  app_code VARCHAR(32) NOT NULL DEFAULT 'EC-ERP',
  lr_prefix VARCHAR(32) NOT NULL DEFAULT 'LR-2026-',
  next_lr_number INT UNSIGNED NOT NULL DEFAULT 1001,
  bill_prefix VARCHAR(32) NOT NULL DEFAULT 'EC/',
  next_bill_number INT UNSIGNED NOT NULL DEFAULT 3911,
  voucher_prefix VARCHAR(32) NOT NULL DEFAULT 'VCH/',
  next_voucher_number INT UNSIGNED NOT NULL DEFAULT 101,
  default_billing VARCHAR(40) NOT NULL DEFAULT 'Paid',
  gst_rate DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
  enable_qr TINYINT(1) NOT NULL DEFAULT 1,
  enable_whatsapp TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_app_settings_org (org_id),
  CONSTRAINT fk_app_settings_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2b. Application Codes / Lookup Master (Drives all dropdowns & options dynamically)
CREATE TABLE IF NOT EXISTS app_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  category VARCHAR(50) NOT NULL,
  code VARCHAR(60) NOT NULL,
  label VARCHAR(150) NOT NULL,
  extra_value VARCHAR(150) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_app_code_org_cat_code (org_id, category, code),
  KEY idx_app_codes_lookup (org_id, category, is_deleted),
  CONSTRAINT fk_app_codes_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2c. Application Module Registry (Per Organisation)
CREATE TABLE IF NOT EXISTS app_modules (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'Master',
  route VARCHAR(120) NOT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_app_module_org_code (org_id, code),
  KEY idx_app_modules_deleted (org_id, is_deleted),
  CONSTRAINT fk_app_modules_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. RBAC: Roles, Permissions & Role-Permission Mappings
CREATE TABLE IF NOT EXISTS roles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(250) NULL,
  is_system TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_role_org_code (org_id, code),
  CONSTRAINT fk_roles_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS permissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(60) NOT NULL,
  module VARCHAR(50) NOT NULL,
  description VARCHAR(200) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permission_code (code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id BIGINT UNSIGNED NOT NULL,
  permission_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Users & Profiles (Linked to Organisation & RBAC Role)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  staff_id VARCHAR(100) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  branch VARCHAR(120) NOT NULL DEFAULT 'Main Hub',
  password_hash VARCHAR(255) NOT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_staff_id (staff_id),
  KEY idx_users_org (org_id, is_deleted),
  KEY idx_users_role (role_id),
  CONSTRAINT fk_users_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 5. Agent Master
CREATE TABLE IF NOT EXISTS agents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  agent_name VARCHAR(150) NOT NULL,
  contact_person VARCHAR(120) NULL,
  mobile VARCHAR(15) NOT NULL,
  city VARCHAR(100) NULL,
  vehicle_number VARCHAR(30) NULL,
  address VARCHAR(250) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_agent_org_name (org_id, agent_name),
  KEY idx_agents_deleted (org_id, is_deleted),
  CONSTRAINT fk_agents_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Vehicle Master
CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  vehicle_number VARCHAR(30) NOT NULL,
  agent_id BIGINT UNSIGNED NULL,
  agent_name VARCHAR(150) NULL,
  ownership VARCHAR(60) NOT NULL DEFAULT 'Own Fleet',
  capacity VARCHAR(50) NULL,
  driver_name VARCHAR(120) NULL,
  driver_phone VARCHAR(15) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicle_org_number (org_id, vehicle_number),
  KEY idx_vehicles_agent (agent_id),
  KEY idx_vehicles_deleted (org_id, is_deleted),
  CONSTRAINT fk_vehicles_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_vehicles_agent FOREIGN KEY (agent_id) REFERENCES agents (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. Consigner Master (Senders / Parties)
CREATE TABLE IF NOT EXISTS consigners (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  billing_type VARCHAR(40) NOT NULL DEFAULT 'Paid',
  gstin VARCHAR(15) NULL,
  city VARCHAR(100) NULL,
  address VARCHAR(250) NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_consigner_org_mobile (org_id, mobile),
  KEY idx_consigners_deleted (org_id, is_deleted),
  CONSTRAINT fk_consigners_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. LR Booking & Register
CREATE TABLE IF NOT EXISTS lrs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  lr_number VARCHAR(50) NOT NULL,
  lr_date DATE NOT NULL,
  consigner_id BIGINT UNSIGNED NULL,
  consigner_name VARCHAR(150) NOT NULL,
  consigner_mobile VARCHAR(15) NOT NULL,
  from_city VARCHAR(100) NOT NULL,
  consignee_name VARCHAR(150) NOT NULL,
  consignee_mobile VARCHAR(15) NOT NULL,
  to_city VARCHAR(100) NOT NULL,
  package_type VARCHAR(40) NOT NULL DEFAULT 'Box',
  packages INT UNSIGNED NOT NULL DEFAULT 1,
  weight_kg DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  description VARCHAR(250) NULL,
  eway_bill_no VARCHAR(20) NULL,
  eway_bill_valid_upto DATE NULL,
  billing_type VARCHAR(40) NOT NULL DEFAULT 'Paid',
  freight DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  hamali DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  gst_rate DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
  gst_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  vehicle_number VARCHAR(30) NULL,
  agent_name VARCHAR(150) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Booked',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lr_org_number (org_id, lr_number),
  KEY idx_lrs_status (org_id, status, is_deleted),
  KEY idx_lrs_consigner (consigner_id),
  CONSTRAINT fk_lrs_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_lrs_consigner FOREIGN KEY (consigner_id) REFERENCES consigners (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. Lorry Hire Challans (1 Challan -> Many LRs)
CREATE TABLE IF NOT EXISTS challans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  challan_number VARCHAR(50) NOT NULL,
  challan_date DATE NOT NULL,
  vehicle_number VARCHAR(30) NOT NULL,
  driver_name VARCHAR(120) NULL,
  owner_agent_name VARCHAR(150) NULL,
  from_city VARCHAR(100) NOT NULL,
  to_city VARCHAR(100) NOT NULL,
  via_cities VARCHAR(200) NULL,
  remark VARCHAR(250) NULL,
  hire DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  advance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  balance_status ENUM('Pending', 'Settled') NOT NULL DEFAULT 'Pending',
  payable_at VARCHAR(100) NULL,
  status ENUM('In Transit', 'Partial Unload', 'Completed') NOT NULL DEFAULT 'In Transit',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_challan_org_number (org_id, challan_number),
  KEY idx_challans_deleted (org_id, is_deleted),
  CONSTRAINT fk_challans_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS challan_lrs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  challan_id BIGINT UNSIGNED NOT NULL,
  lr_id BIGINT UNSIGNED NOT NULL,
  unload_status ENUM('In Transit', 'Unloaded') NOT NULL DEFAULT 'In Transit',
  unloaded_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_challan_lr (challan_id, lr_id),
  KEY idx_challan_lrs_deleted (challan_id, is_deleted),
  CONSTRAINT fk_challan_lrs_challan FOREIGN KEY (challan_id) REFERENCES challans (id) ON DELETE CASCADE,
  CONSTRAINT fk_challan_lrs_lr FOREIGN KEY (lr_id) REFERENCES lrs (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Freight Bills (Party Invoices)
CREATE TABLE IF NOT EXISTS freight_bills (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  bill_number VARCHAR(50) NOT NULL,
  bill_date DATE NOT NULL,
  consigner_id BIGINT UNSIGNED NULL,
  party_name VARCHAR(150) NOT NULL,
  party_address VARCHAR(250) NULL,
  party_gstin VARCHAR(15) NULL,
  remarks VARCHAR(250) NULL,
  payment_status ENUM('Pending', 'Settled') NOT NULL DEFAULT 'Pending',
  settled_at DATETIME NULL,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bill_org_number (org_id, bill_number),
  KEY idx_bills_deleted (org_id, is_deleted),
  CONSTRAINT fk_bills_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_bills_consigner FOREIGN KEY (consigner_id) REFERENCES consigners (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS freight_bill_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  bill_id BIGINT UNSIGNED NOT NULL,
  lr_id BIGINT UNSIGNED NOT NULL,
  rfq_number VARCHAR(60) NULL,
  halting DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  hamali DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  freight DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  row_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_bill_items_deleted (bill_id, is_deleted),
  CONSTRAINT fk_bill_items_bill FOREIGN KEY (bill_id) REFERENCES freight_bills (id) ON DELETE CASCADE,
  CONSTRAINT fk_bill_items_lr FOREIGN KEY (lr_id) REFERENCES lrs (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 11. Vouchers & Daily Cashbook (Payments & Receipts linked to Challans, Bills, LRs)
CREATE TABLE IF NOT EXISTS vouchers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id BIGINT UNSIGNED NOT NULL,
  voucher_number VARCHAR(50) NOT NULL,
  voucher_date DATE NOT NULL,
  voucher_type ENUM('Payment', 'Receipt') NOT NULL DEFAULT 'Payment',
  category VARCHAR(80) NOT NULL,
  payment_mode VARCHAR(40) NOT NULL DEFAULT 'Cash',
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  party_name VARCHAR(150) NOT NULL,
  vehicle_number VARCHAR(30) NULL,
  lr_id BIGINT UNSIGNED NULL,
  challan_id BIGINT UNSIGNED NULL,
  bill_id BIGINT UNSIGNED NULL,
  narration VARCHAR(300) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(120) NULL DEFAULT 'SYSTEM',
  updated_log JSON NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_voucher_org_number (org_id, voucher_number),
  KEY idx_vouchers_org_date (org_id, voucher_date, is_deleted),
  CONSTRAINT fk_vouchers_org FOREIGN KEY (org_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_vouchers_lr FOREIGN KEY (lr_id) REFERENCES lrs (id) ON DELETE SET NULL,
  CONSTRAINT fk_vouchers_challan FOREIGN KEY (challan_id) REFERENCES challans (id) ON DELETE SET NULL,
  CONSTRAINT fk_vouchers_bill FOREIGN KEY (bill_id) REFERENCES freight_bills (id) ON DELETE SET NULL
) ENGINE=InnoDB;
