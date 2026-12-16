-- EasyCargo / E-Gov Transport ERP — Seed Data
-- Run after 001_schema.sql (or via `npm run db:setup` which also hashes passwords).

USE easycargo_db;

-- Organisations
INSERT IGNORE INTO organisations (
  id, org_name, short_code, address, gstin, pan_no, mobile, email, jurisdiction,
  account_name, bank_name, bank_address, ifsc_code, account_no
) VALUES
(
  1, 'Karnataka Transport Co.', 'KTC',
  '#13/301, 3rd Floor, K.S.V. Nilaya Bldg., Kalasipalyam New Extn., Bangalore-560002',
  '29AAMPU2379N1ZM', 'AAMPU2379N', '080-26708318', 'karnatakatransportco@gmail.com', 'Bangalore',
  'KARNATAKA TRANSPORT CO.', 'BANK OF BARODA', 'No. 6, H. Siddaiah Road, Bangalore - 2',
  'BARB0SIDDAI', '12510400000145'
),
(
  2, 'EasyCargo Logistics', 'EC',
  'Peenya Industrial Area, Phase 2, Bengaluru - 560058',
  '29AABCE5678G1Z9', 'AABCE5678G', '9800012345', 'info@easycargo.in', 'Bengaluru',
  'EASYCARGO LOGISTICS', 'HDFC BANK', 'Peenya Branch, Bengaluru - 560058',
  'HDFC0000123', '50200012345678'
);

-- Application Settings per Organisation
INSERT IGNORE INTO app_settings (org_id, app_code, lr_prefix, next_lr_number, bill_prefix, next_bill_number, voucher_prefix, next_voucher_number, default_billing, gst_rate) VALUES
(1, 'KTC-ERP', 'KTC-', 1001, 'KTC/', 3912, 'KTC/V/', 102, 'Paid', 5.00),
(2, 'EC-ERP', 'LR-2026-', 1001, 'EC/', 3911, 'EC/V/', 101, 'Paid', 5.00);

-- Application Codes (All dropdown options & lookup masters per Organisation)
INSERT IGNORE INTO app_codes (org_id, category, code, label, extra_value, sort_order) VALUES
-- Org 1 (KTC)
(1, 'PACKAGE_TYPE', 'BOX', 'Box', NULL, 1),
(1, 'PACKAGE_TYPE', 'CARTON', 'Carton', NULL, 2),
(1, 'PACKAGE_TYPE', 'GUNNY_BAG', 'Gunny Bag', NULL, 3),
(1, 'PACKAGE_TYPE', 'PARCEL', 'Parcel', NULL, 4),
(1, 'PACKAGE_TYPE', 'DRUM', 'Drum', NULL, 5),
(1, 'PACKAGE_TYPE', 'LOOSE', 'Loose', NULL, 6),
(1, 'BILLING_TYPE', 'PAID', 'Paid', NULL, 1),
(1, 'BILLING_TYPE', 'TOPAY', 'To-Pay', NULL, 2),
(1, 'BILLING_TYPE', 'TBB', 'TBB', NULL, 3),
(1, 'GST_RATE', '0', '0%', '0', 1),
(1, 'GST_RATE', '5', '5%', '5', 2),
(1, 'GST_RATE', '12', '12%', '12', 3),
(1, 'GST_RATE', '18', '18%', '18', 4),
(1, 'LR_STATUS', 'BOOKED', 'Booked', NULL, 1),
(1, 'LR_STATUS', 'IN_TRANSIT', 'In Transit', NULL, 2),
(1, 'LR_STATUS', 'DELIVERED', 'Delivered', NULL, 3),
(1, 'VEHICLE_OWNERSHIP', 'OWN', 'Own Fleet', NULL, 1),
(1, 'VEHICLE_OWNERSHIP', 'MARKET', 'Attached / Market', NULL, 2),
(1, 'BRANCH', 'BLR_CITY', 'Bengaluru City Hub', NULL, 1),
(1, 'BRANCH', 'MUM_MAIN', 'Mumbai Main Hub', NULL, 2),
(1, 'BRANCH', 'DEL_NORTH', 'Delhi North Hub', NULL, 3),
(1, 'BRANCH', 'PUN_EXP', 'Pune Express Counter', NULL, 4),
(1, 'BRANCH', 'ALL', 'All Branches', NULL, 5),
(1, 'MODULE_CATEGORY', 'MASTER', 'Master', NULL, 1),
(1, 'MODULE_CATEGORY', 'OPERATIONS', 'Operations', NULL, 2),
(1, 'MODULE_CATEGORY', 'BILLING', 'Billing', NULL, 3),
(1, 'MODULE_CATEGORY', 'REPORTS', 'Reports', NULL, 4),
(1, 'POPULAR_ROUTE', 'BLR_BWD', 'Bangalore -> Bhiwandi', 'Bangalore|Bhiwandi', 1),
(1, 'POPULAR_ROUTE', 'BLR_MUM', 'Bengaluru -> Mumbai', 'Bengaluru|Mumbai', 2),
(1, 'POPULAR_ROUTE', 'MUM_PUN', 'Mumbai -> Pune', 'Mumbai|Pune', 3),
(1, 'POPULAR_ROUTE', 'BLR_DEL', 'Bengaluru -> Delhi', 'Bengaluru|Delhi', 4),
(1, 'USER_STATUS', 'ACTIVE', 'Active', NULL, 1),
(1, 'USER_STATUS', 'INACTIVE', 'Inactive', NULL, 2),
(1, 'VOUCHER_TYPE', 'PAYMENT', 'Payment', NULL, 1),
(1, 'VOUCHER_TYPE', 'RECEIPT', 'Receipt', NULL, 2),
(1, 'PAYMENT_MODE', 'CASH', 'Cash', NULL, 1),
(1, 'PAYMENT_MODE', 'UPI', 'UPI', NULL, 2),
(1, 'PAYMENT_MODE', 'BANK', 'Bank Transfer', NULL, 3),
(1, 'PAYMENT_MODE', 'CHEQUE', 'Cheque', NULL, 4),
(1, 'VOUCHER_CATEGORY', 'LORRY_BAL', 'Lorry Hire Balance (BLHPV)', 'Payment', 1),
(1, 'VOUCHER_CATEGORY', 'DIESEL', 'Diesel / Fuel Advance', 'Payment', 2),
(1, 'VOUCHER_CATEGORY', 'HAMALI', 'Hamali / Labour', 'Payment', 3),
(1, 'VOUCHER_CATEGORY', 'TOLL_RTO', 'Toll / RTO Expense', 'Payment', 4),
(1, 'VOUCHER_CATEGORY', 'OFFICE', 'Office / Branch Expense', 'Payment', 5),
(1, 'VOUCHER_CATEGORY', 'BILL_RCPT', 'Freight Bill Receipt', 'Receipt', 6),
(1, 'VOUCHER_CATEGORY', 'TOPAY_RCPT', 'To-Pay Collection', 'Receipt', 7),
-- Org 2 (EC)
(2, 'PACKAGE_TYPE', 'BOX', 'Box', NULL, 1),
(2, 'PACKAGE_TYPE', 'CARTON', 'Carton', NULL, 2),
(2, 'PACKAGE_TYPE', 'PARCEL', 'Parcel', NULL, 3),
(2, 'BILLING_TYPE', 'PAID', 'Paid', NULL, 1),
(2, 'BILLING_TYPE', 'TOPAY', 'To-Pay', NULL, 2),
(2, 'BILLING_TYPE', 'TBB', 'TBB', NULL, 3),
(2, 'GST_RATE', '0', '0%', '0', 1),
(2, 'GST_RATE', '5', '5%', '5', 2),
(2, 'GST_RATE', '12', '12%', '12', 3),
(2, 'GST_RATE', '18', '18%', '18', 4),
(2, 'LR_STATUS', 'BOOKED', 'Booked', NULL, 1),
(2, 'LR_STATUS', 'IN_TRANSIT', 'In Transit', NULL, 2),
(2, 'LR_STATUS', 'DELIVERED', 'Delivered', NULL, 3),
(2, 'VEHICLE_OWNERSHIP', 'OWN', 'Own Fleet', NULL, 1),
(2, 'VEHICLE_OWNERSHIP', 'MARKET', 'Attached / Market', NULL, 2),
(2, 'BRANCH', 'MUM_MAIN', 'Mumbai Main Hub', NULL, 1),
(2, 'BRANCH', 'BLR_PEENYA', 'Bengaluru Peenya Hub', NULL, 2),
(2, 'MODULE_CATEGORY', 'MASTER', 'Master', NULL, 1),
(2, 'MODULE_CATEGORY', 'OPERATIONS', 'Operations', NULL, 2),
(2, 'MODULE_CATEGORY', 'BILLING', 'Billing', NULL, 3),
(2, 'MODULE_CATEGORY', 'REPORTS', 'Reports', NULL, 4),
(2, 'POPULAR_ROUTE', 'DEL_BLR', 'Delhi -> Bengaluru', 'Delhi|Bengaluru', 1),
(2, 'USER_STATUS', 'ACTIVE', 'Active', NULL, 1),
(2, 'USER_STATUS', 'INACTIVE', 'Inactive', NULL, 2),
(2, 'VOUCHER_TYPE', 'PAYMENT', 'Payment', NULL, 1),
(2, 'VOUCHER_TYPE', 'RECEIPT', 'Receipt', NULL, 2),
(2, 'PAYMENT_MODE', 'CASH', 'Cash', NULL, 1),
(2, 'PAYMENT_MODE', 'UPI', 'UPI', NULL, 2),
(2, 'PAYMENT_MODE', 'BANK', 'Bank Transfer', NULL, 3),
(2, 'VOUCHER_CATEGORY', 'LORRY_BAL', 'Lorry Hire Balance (BLHPV)', 'Payment', 1),
(2, 'VOUCHER_CATEGORY', 'DIESEL', 'Diesel / Fuel Advance', 'Payment', 2),
(2, 'VOUCHER_CATEGORY', 'OFFICE', 'Office / Branch Expense', 'Payment', 3),
(2, 'VOUCHER_CATEGORY', 'BILL_RCPT', 'Freight Bill Receipt', 'Receipt', 4),
(2, 'VOUCHER_CATEGORY', 'TOPAY_RCPT', 'To-Pay Collection', 'Receipt', 5);

-- Application Modules Registry
INSERT IGNORE INTO app_modules (org_id, code, name, category, route, status) VALUES
(1, 'APP-01', 'Vehicle Master', 'Master', '/master/vehicle', 'Active'),
(1, 'APP-02', 'Consigner Master', 'Master', '/master/consigner', 'Active'),
(1, 'APP-03', 'LR Booking', 'Operations', '/booking/lr', 'Active'),
(1, 'APP-04', 'Freight Billing', 'Billing', '/billing', 'Active'),
(2, 'APP-01', 'Vehicle Master', 'Master', '/master/vehicle', 'Active'),
(2, 'APP-02', 'LR Booking', 'Operations', '/booking/lr', 'Active');

-- RBAC Roles
INSERT IGNORE INTO roles (id, org_id, code, name, description, is_system) VALUES
(1, NULL, 'ADMIN', 'Admin', 'Full access to organisation settings, masters, operations, and users', 1),
(2, NULL, 'HUB_MANAGER', 'Hub Manager', 'Manage bookings, challans, billing, reports, and operational masters', 1),
(3, NULL, 'BOOKING_CLERK', 'Booking Clerk', 'Create/edit LRs, dispatch challans, and track parcels', 1),
(4, NULL, 'ACCOUNTS', 'Accounts', 'Generate freight bills, settle payments, and export reports', 1);

-- RBAC Permissions
INSERT IGNORE INTO permissions (id, code, module, description) VALUES
(1,  'lr.view',        'lr',        'View LR register and slips'),
(2,  'lr.create',      'lr',        'Book new LR'),
(3,  'lr.edit',        'lr',        'Edit existing LR'),
(4,  'lr.delete',      'lr',        'Delete LR'),
(5,  'challan.view',   'challan',   'View challans and print copies'),
(6,  'challan.create', 'challan',   'Create and dispatch challans'),
(7,  'challan.unload', 'challan',   'Unload LRs on challan'),
(8,  'challan.settle', 'challan',   'Settle lorry hire balance'),
(9,  'billing.view',   'billing',   'View billing ledger and bills'),
(10, 'billing.create', 'billing',   'Generate freight bills'),
(11, 'billing.settle', 'billing',   'Mark bills settled or pending'),
(12, 'billing.export', 'billing',   'Export CSV for Tally / Excel'),
(13, 'reports.view',   'reports',   'View and export reports'),
(14, 'master.view',    'master',    'View Vehicle, Agent, Consigner, App masters'),
(15, 'master.manage',  'master',    'Create/edit/delete Vehicle, Agent, Consigner, App masters'),
(16, 'org.manage',     'org',       'Create/edit/switch white-label Organisations'),
(17, 'users.manage',   'users',     'Create/edit/deactivate staff users'),
(18, 'voucher.view',   'voucher',   'View vouchers and daily cashbook'),
(19, 'voucher.create', 'voucher',   'Create payment and receipt vouchers'),
(20, 'voucher.delete', 'voucher',   'Delete vouchers');

-- Role -> Permission mappings
INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES
(1, 1),(1, 2),(1, 3),(1, 4),(1, 5),(1, 6),(1, 7),(1, 8),(1, 9),(1, 10),(1, 11),(1, 12),(1, 13),(1, 14),(1, 15),(1, 16),(1, 17),(1, 18),(1, 19),(1, 20),
(2, 1),(2, 2),(2, 3),(2, 5),(2, 6),(2, 7),(2, 8),(2, 9),(2, 10),(2, 11),(2, 12),(2, 13),(2, 14),(2, 15),(2, 18),(2, 19),
(3, 1),(3, 2),(3, 3),(3, 5),(3, 6),(3, 7),(3, 13),(3, 14),(3, 18),(3, 19),
(4, 1),(4, 5),(4, 8),(4, 9),(4, 10),(4, 11),(4, 12),(4, 13),(4, 14),(4, 18),(4, 19);

-- Sample Staff Users (`npm run db:setup` hashes any plain passwords with bcryptjs)
INSERT IGNORE INTO users (id, org_id, role_id, full_name, staff_id, mobile, branch, password_hash, status) VALUES
(1, 1, 3, 'Rakshith Clerk', 'clerk@easycargo.in', '9876543210', 'Bengaluru City Hub', 'demo1234', 'Active'),
(2, 1, 1, 'Anand Sharma', 'admin@easycargo.in', '9845001122', 'All Branches', 'admin1234', 'Active'),
(3, 2, 2, 'Prakash Nair', 'EMP104', '9820113355', 'Mumbai Main Hub', 'hub1234', 'Active'),
(4, 1, 1, 'Vinay Uppin', 'vinay.s.uppin2000@gmail.com', '7019281339', 'All Branches', '$2a$10$/Vd0RJ6TcDSHvUUDH2t/P.CNxSgWZXDRLOoozhjAe4JYGvz6RvMg6', 'Active');

-- Sample Agents
INSERT IGNORE INTO agents (id, org_id, agent_name, contact_person, mobile, city, vehicle_number, address) VALUES
(1, 1, 'Deccan Transport Agency', 'Mahesh Gowda', '9845098765', 'Bengaluru', 'MH-12-PQ-8890', 'Yeshwanthpur Transport Nagar'),
(2, 1, 'Northline Fleet Agents', 'Harpreet Singh', '9811044556', 'Delhi', 'DL-01-GC-1104', 'Sanjay Gandhi Transport Nagar'),
(3, 1, 'Konkan Cargo Brokers', 'Nilesh Sawant', '9820199887', 'Mumbai', 'KA-01-AB-4521', 'Kalamboli Steel Market, Navi Mumbai'),
(4, 2, 'Metro Fleet Services', 'Ravi Menon', '9880011223', 'Bengaluru', 'KA-05-CD-7788', 'Electronic City Logistics Park');

-- Sample Vehicles
INSERT IGNORE INTO vehicles (id, org_id, vehicle_number, agent_id, agent_name, ownership, capacity, driver_name, driver_phone) VALUES
(1, 1, 'KA-01-AB-4521', 3, 'Konkan Cargo Brokers', 'Own Fleet', '4.5 Tons', 'Ramesh Kumar', '9876543210'),
(2, 1, 'MH-12-PQ-8890', 1, 'Deccan Transport Agency', 'Attached / Market', '9 Tons', 'Suresh Patil', '9822011223'),
(3, 1, 'DL-01-GC-1104', 2, 'Northline Fleet Agents', 'Own Fleet', '1.5 Tons', 'Vikram Singh', '9811223344'),
(4, 2, 'KA-05-CD-7788', 4, 'Metro Fleet Services', 'Own Fleet', '6 Tons', 'Manjunath', '9900112233');

-- Sample Consigners
INSERT IGNORE INTO consigners (id, org_id, name, mobile, billing_type, gstin, city, address, status) VALUES
(1, 1, 'Sri Lakshmi Traders', '9845012345', 'TBB', '29AABCS1429B1ZS', 'Bengaluru', 'Peenya Industrial Area, Phase 2', 'Active'),
(2, 1, 'Mahalaxmi Hardware & Tools', '9820456789', 'Paid', '27AAACM3025E1Z5', 'Mumbai', 'Bhiwandi Logistics Park, Gate 4', 'Active'),
(3, 1, 'Bisleri International Pvt Ltd', '9820998877', 'TBB', '27AACCA4355K1ZL', 'Mumbai', 'Western Express Highway, Andheri East, Mumbai 400099', 'Active'),
(4, 2, 'Apex Pharma Distributors', '9810987654', 'To-Pay', NULL, 'Delhi', 'Okhla Industrial Estate', 'Active');

-- Sample LRs
INSERT IGNORE INTO lrs (
  id, org_id, lr_number, lr_date, consigner_id, consigner_name, consigner_mobile, from_city,
  consignee_name, consignee_mobile, to_city, package_type, packages, weight_kg, description,
  eway_bill_no, eway_bill_valid_upto, billing_type, freight, hamali, gst_rate, gst_amount, total_amount,
  vehicle_number, agent_name, status
) VALUES
(1, 1, '21816', '2026-11-20', 3, 'Bisleri International Pvt Ltd', '9820998877', 'Bangalore', 'Bisleri Hub Bhiwandi', '9820111222', 'Bhiwandi', 'Box', 2700, 25000.00, 'Mineral Water Cases', '341008912345', '2026-11-25', 'TBB', 60000.00, 0.00, 0.00, 0.00, 60000.00, 'MH-12-PQ-8890', 'Deccan Transport Agency', 'Delivered'),
(2, 1, '21817', '2026-11-23', 3, 'Bisleri International Pvt Ltd', '9820998877', 'Bangalore', 'Bisleri Hub Bhiwandi', '9820111222', 'Bhiwandi', 'Box', 2700, 25000.00, 'Mineral Water Cases', '341008912346', '2026-11-28', 'TBB', 60000.00, 0.00, 0.00, 0.00, 60000.00, 'KA-01-AB-4521', 'Konkan Cargo Brokers', 'In Transit'),
(3, 1, 'LR-2026-1000', '2026-12-11', 2, 'Mahalaxmi Hardware & Tools', '9820456789', 'Mumbai', 'Ganesh Agencies', '9765432109', 'Pune', 'Carton', 3, 40.00, 'Hand Tools Cartons', NULL, NULL, 'Paid', 950.00, 50.00, 5.00, 50.00, 1050.00, 'MH-12-PQ-8890', 'Deccan Transport Agency', 'Booked'),
(4, 2, 'LR-2026-2001', '2026-12-11', 4, 'Apex Pharma Distributors', '9810987654', 'Delhi', 'City Medicals', '9845112233', 'Bengaluru', 'Box', 12, 110.00, 'Medical Supplies', NULL, NULL, 'To-Pay', 4200.00, 100.00, 5.00, 215.00, 4515.00, 'KA-05-CD-7788', 'Metro Fleet Services', 'Booked');

-- Sample Challan (1 Challan -> LR 21817)
INSERT IGNORE INTO challans (
  id, org_id, challan_number, challan_date, vehicle_number, driver_name, owner_agent_name,
  from_city, to_city, via_cities, remark, hire, advance, balance, balance_status, payable_at, status
) VALUES
(1, 1, '15751', '2026-11-23', 'KA-01-AB-4521', 'Ramesh Kumar', 'Konkan Cargo Brokers',
 'Bangalore', 'Bhiwandi', NULL, '23-11-26', 55000.00, 53000.00, 2000.00, 'Pending', 'Bangalore', 'In Transit');

INSERT IGNORE INTO challan_lrs (id, challan_id, lr_id, unload_status) VALUES
(1, 1, 2, 'In Transit');

-- Sample Freight Bill (KTC/3911)
INSERT IGNORE INTO freight_bills (
  id, org_id, bill_number, bill_date, consigner_id, party_name, party_address, party_gstin, remarks, payment_status, total_amount
) VALUES
(1, 1, 'KTC/3911', '2026-12-13', 3, 'Bisleri International Pvt Ltd', 'Western Express Highway, Andheri East, Mumbai 400099', '27AACCA4355K1ZL', NULL, 'Pending', 120000.00);

INSERT IGNORE INTO freight_bill_items (id, bill_id, lr_id, rfq_number, halting, hamali, freight, row_total) VALUES
(1, 1, 1, NULL, 0.00, 0.00, 60000.00, 60000.00),
(2, 1, 2, NULL, 0.00, 0.00, 60000.00, 60000.00);

-- Sample Voucher (Advance paid on Challan 15751)
INSERT IGNORE INTO vouchers (
  id, org_id, voucher_number, voucher_date, voucher_type, category, payment_mode,
  amount, party_name, vehicle_number, lr_id, challan_id, bill_id, narration
) VALUES
(1, 1, 'KTC/V/101', '2026-11-23', 'Payment', 'Diesel / Fuel Advance', 'Cash',
 53000.00, 'Konkan Cargo Brokers', 'KA-01-AB-4521', NULL, NULL, NULL, 'Advance paid at loading against Challan 15751');
