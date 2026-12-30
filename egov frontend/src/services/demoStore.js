const STORAGE_KEY = "easycargo_demo_db_v1";

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function nowIso() {
  return new Date().toISOString();
}

function buildSeedDb() {
  const createdAt = "2026-11-20T09:00:00.000Z";

  const appCodes = [
    // Org 1 (KTC)
    { id: 1, org_id: 1, category: "PACKAGE_TYPE", code: "BOX", label: "Box", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 2, org_id: 1, category: "PACKAGE_TYPE", code: "CARTON", label: "Carton", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 3, org_id: 1, category: "PACKAGE_TYPE", code: "GUNNY_BAG", label: "Gunny Bag", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 4, org_id: 1, category: "PACKAGE_TYPE", code: "PARCEL", label: "Parcel", extra_value: null, sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 5, org_id: 1, category: "PACKAGE_TYPE", code: "DRUM", label: "Drum", extra_value: null, sort_order: 5, is_active: 1, is_deleted: 0 },
    { id: 6, org_id: 1, category: "PACKAGE_TYPE", code: "LOOSE", label: "Loose", extra_value: null, sort_order: 6, is_active: 1, is_deleted: 0 },
    { id: 7, org_id: 1, category: "BILLING_TYPE", code: "PAID", label: "Paid", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 8, org_id: 1, category: "BILLING_TYPE", code: "TOPAY", label: "To-Pay", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 9, org_id: 1, category: "BILLING_TYPE", code: "TBB", label: "TBB", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 10, org_id: 1, category: "GST_RATE", code: "0", label: "0%", extra_value: "0", sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 11, org_id: 1, category: "GST_RATE", code: "5", label: "5%", extra_value: "5", sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 12, org_id: 1, category: "GST_RATE", code: "12", label: "12%", extra_value: "12", sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 13, org_id: 1, category: "GST_RATE", code: "18", label: "18%", extra_value: "18", sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 14, org_id: 1, category: "LR_STATUS", code: "BOOKED", label: "Booked", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 15, org_id: 1, category: "LR_STATUS", code: "IN_TRANSIT", label: "In Transit", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 16, org_id: 1, category: "LR_STATUS", code: "DELIVERED", label: "Delivered", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 17, org_id: 1, category: "VEHICLE_OWNERSHIP", code: "OWN", label: "Own Fleet", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 18, org_id: 1, category: "VEHICLE_OWNERSHIP", code: "MARKET", label: "Attached / Market", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 19, org_id: 1, category: "BRANCH", code: "BLR_CITY", label: "Bengaluru City Hub", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 20, org_id: 1, category: "BRANCH", code: "MUM_MAIN", label: "Mumbai Main Hub", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 21, org_id: 1, category: "BRANCH", code: "DEL_NORTH", label: "Delhi North Hub", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 22, org_id: 1, category: "BRANCH", code: "PUN_EXP", label: "Pune Express Counter", extra_value: null, sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 23, org_id: 1, category: "BRANCH", code: "ALL", label: "All Branches", extra_value: null, sort_order: 5, is_active: 1, is_deleted: 0 },
    { id: 24, org_id: 1, category: "MODULE_CATEGORY", code: "MASTER", label: "Master", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 25, org_id: 1, category: "MODULE_CATEGORY", code: "OPERATIONS", label: "Operations", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 26, org_id: 1, category: "MODULE_CATEGORY", code: "BILLING", label: "Billing", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 27, org_id: 1, category: "MODULE_CATEGORY", code: "REPORTS", label: "Reports", extra_value: null, sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 28, org_id: 1, category: "POPULAR_ROUTE", code: "BLR_BWD", label: "Bangalore -> Bhiwandi", extra_value: "Bangalore|Bhiwandi", sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 29, org_id: 1, category: "POPULAR_ROUTE", code: "BLR_MUM", label: "Bengaluru -> Mumbai", extra_value: "Bengaluru|Mumbai", sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 30, org_id: 1, category: "POPULAR_ROUTE", code: "MUM_PUN", label: "Mumbai -> Pune", extra_value: "Mumbai|Pune", sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 31, org_id: 1, category: "POPULAR_ROUTE", code: "BLR_DEL", label: "Bengaluru -> Delhi", extra_value: "Bengaluru|Delhi", sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 32, org_id: 1, category: "USER_STATUS", code: "ACTIVE", label: "Active", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 33, org_id: 1, category: "USER_STATUS", code: "INACTIVE", label: "Inactive", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 34, org_id: 1, category: "VOUCHER_TYPE", code: "PAYMENT", label: "Payment", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 35, org_id: 1, category: "VOUCHER_TYPE", code: "RECEIPT", label: "Receipt", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 36, org_id: 1, category: "PAYMENT_MODE", code: "CASH", label: "Cash", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 37, org_id: 1, category: "PAYMENT_MODE", code: "UPI", label: "UPI", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 38, org_id: 1, category: "PAYMENT_MODE", code: "BANK", label: "Bank Transfer", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 39, org_id: 1, category: "PAYMENT_MODE", code: "CHEQUE", label: "Cheque", extra_value: null, sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 40, org_id: 1, category: "VOUCHER_CATEGORY", code: "LORRY_BAL", label: "Lorry Hire Balance (BLHPV)", extra_value: "Payment", sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 41, org_id: 1, category: "VOUCHER_CATEGORY", code: "DIESEL", label: "Diesel / Fuel Advance", extra_value: "Payment", sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 42, org_id: 1, category: "VOUCHER_CATEGORY", code: "HAMALI", label: "Hamali / Labour", extra_value: "Payment", sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 43, org_id: 1, category: "VOUCHER_CATEGORY", code: "TOLL_RTO", label: "Toll / RTO Expense", extra_value: "Payment", sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 44, org_id: 1, category: "VOUCHER_CATEGORY", code: "OFFICE", label: "Office / Branch Expense", extra_value: "Payment", sort_order: 5, is_active: 1, is_deleted: 0 },
    { id: 45, org_id: 1, category: "VOUCHER_CATEGORY", code: "BILL_RCPT", label: "Freight Bill Receipt", extra_value: "Receipt", sort_order: 6, is_active: 1, is_deleted: 0 },
    { id: 46, org_id: 1, category: "VOUCHER_CATEGORY", code: "TOPAY_RCPT", label: "To-Pay Collection", extra_value: "Receipt", sort_order: 7, is_active: 1, is_deleted: 0 },
    // Org 2 (EC)
    { id: 47, org_id: 2, category: "PACKAGE_TYPE", code: "BOX", label: "Box", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 48, org_id: 2, category: "PACKAGE_TYPE", code: "CARTON", label: "Carton", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 49, org_id: 2, category: "PACKAGE_TYPE", code: "PARCEL", label: "Parcel", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 50, org_id: 2, category: "BILLING_TYPE", code: "PAID", label: "Paid", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 51, org_id: 2, category: "BILLING_TYPE", code: "TOPAY", label: "To-Pay", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 52, org_id: 2, category: "BILLING_TYPE", code: "TBB", label: "TBB", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 53, org_id: 2, category: "GST_RATE", code: "0", label: "0%", extra_value: "0", sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 54, org_id: 2, category: "GST_RATE", code: "5", label: "5%", extra_value: "5", sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 55, org_id: 2, category: "GST_RATE", code: "12", label: "12%", extra_value: "12", sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 56, org_id: 2, category: "GST_RATE", code: "18", label: "18%", extra_value: "18", sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 57, org_id: 2, category: "LR_STATUS", code: "BOOKED", label: "Booked", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 58, org_id: 2, category: "LR_STATUS", code: "IN_TRANSIT", label: "In Transit", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 59, org_id: 2, category: "LR_STATUS", code: "DELIVERED", label: "Delivered", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 60, org_id: 2, category: "VEHICLE_OWNERSHIP", code: "OWN", label: "Own Fleet", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 61, org_id: 2, category: "VEHICLE_OWNERSHIP", code: "MARKET", label: "Attached / Market", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 62, org_id: 2, category: "BRANCH", code: "MUM_MAIN", label: "Mumbai Main Hub", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 63, org_id: 2, category: "BRANCH", code: "BLR_PEENYA", label: "Bengaluru Peenya Hub", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 64, org_id: 2, category: "MODULE_CATEGORY", code: "MASTER", label: "Master", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 65, org_id: 2, category: "MODULE_CATEGORY", code: "OPERATIONS", label: "Operations", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 66, org_id: 2, category: "MODULE_CATEGORY", code: "BILLING", label: "Billing", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 67, org_id: 2, category: "MODULE_CATEGORY", code: "REPORTS", label: "Reports", extra_value: null, sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 68, org_id: 2, category: "POPULAR_ROUTE", code: "DEL_BLR", label: "Delhi -> Bengaluru", extra_value: "Delhi|Bengaluru", sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 69, org_id: 2, category: "USER_STATUS", code: "ACTIVE", label: "Active", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 70, org_id: 2, category: "USER_STATUS", code: "INACTIVE", label: "Inactive", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 71, org_id: 2, category: "VOUCHER_TYPE", code: "PAYMENT", label: "Payment", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 72, org_id: 2, category: "VOUCHER_TYPE", code: "RECEIPT", label: "Receipt", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 73, org_id: 2, category: "PAYMENT_MODE", code: "CASH", label: "Cash", extra_value: null, sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 74, org_id: 2, category: "PAYMENT_MODE", code: "UPI", label: "UPI", extra_value: null, sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 75, org_id: 2, category: "PAYMENT_MODE", code: "BANK", label: "Bank Transfer", extra_value: null, sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 76, org_id: 2, category: "VOUCHER_CATEGORY", code: "LORRY_BAL", label: "Lorry Hire Balance (BLHPV)", extra_value: "Payment", sort_order: 1, is_active: 1, is_deleted: 0 },
    { id: 77, org_id: 2, category: "VOUCHER_CATEGORY", code: "DIESEL", label: "Diesel / Fuel Advance", extra_value: "Payment", sort_order: 2, is_active: 1, is_deleted: 0 },
    { id: 78, org_id: 2, category: "VOUCHER_CATEGORY", code: "OFFICE", label: "Office / Branch Expense", extra_value: "Payment", sort_order: 3, is_active: 1, is_deleted: 0 },
    { id: 79, org_id: 2, category: "VOUCHER_CATEGORY", code: "BILL_RCPT", label: "Freight Bill Receipt", extra_value: "Receipt", sort_order: 4, is_active: 1, is_deleted: 0 },
    { id: 80, org_id: 2, category: "VOUCHER_CATEGORY", code: "TOPAY_RCPT", label: "To-Pay Collection", extra_value: "Receipt", sort_order: 5, is_active: 1, is_deleted: 0 },
  ];

  const permissions = [
    { id: 1, code: "lr.view", module: "lr", description: "View LR register and slips" },
    { id: 2, code: "lr.create", module: "lr", description: "Book new LR" },
    { id: 3, code: "lr.edit", module: "lr", description: "Edit existing LR" },
    { id: 4, code: "lr.delete", module: "lr", description: "Delete LR" },
    { id: 5, code: "challan.view", module: "challan", description: "View challans and print copies" },
    { id: 6, code: "challan.create", module: "challan", description: "Create and dispatch challans" },
    { id: 7, code: "challan.unload", module: "challan", description: "Unload LRs on challan" },
    { id: 8, code: "challan.settle", module: "challan", description: "Settle lorry hire balance" },
    { id: 9, code: "billing.view", module: "billing", description: "View billing ledger and bills" },
    { id: 10, code: "billing.create", module: "billing", description: "Generate freight bills" },
    { id: 11, code: "billing.settle", module: "billing", description: "Mark bills settled or pending" },
    { id: 12, code: "billing.export", module: "billing", description: "Export CSV for Tally / Excel" },
    { id: 13, code: "reports.view", module: "reports", description: "View and export reports" },
    { id: 14, code: "master.view", module: "master", description: "View Vehicle, Agent, Consigner, App masters" },
    { id: 15, code: "master.manage", module: "master", description: "Create/edit/delete Vehicle, Agent, Consigner, App masters" },
    { id: 16, code: "org.manage", module: "org", description: "Create/edit/switch white-label Organisations" },
    { id: 17, code: "users.manage", module: "users", description: "Create/edit/deactivate staff users" },
    { id: 18, code: "voucher.view", module: "voucher", description: "View vouchers and daily cashbook" },
    { id: 19, code: "voucher.create", module: "voucher", description: "Create payment and receipt vouchers" },
    { id: 20, code: "voucher.delete", module: "voucher", description: "Delete vouchers" },
  ];

  const roles = [
    {
      id: 1,
      org_id: null,
      code: "ADMIN",
      name: "Admin",
      description: "Full access to organisation settings, masters, operations, and users",
      is_system: 1,
      permissions: permissions.map((p) => p.code),
    },
    {
      id: 2,
      org_id: null,
      code: "HUB_MANAGER",
      name: "Hub Manager",
      description: "Manage bookings, challans, billing, reports, and operational masters",
      is_system: 1,
      permissions: [
        "lr.view", "lr.create", "lr.edit",
        "challan.view", "challan.create", "challan.unload", "challan.settle",
        "billing.view", "billing.create", "billing.settle", "billing.export",
        "reports.view", "master.view", "master.manage", "voucher.view", "voucher.create",
      ],
    },
    {
      id: 3,
      org_id: null,
      code: "BOOKING_CLERK",
      name: "Booking Clerk",
      description: "Create/edit LRs, dispatch challans, and track parcels",
      is_system: 1,
      permissions: [
        "lr.view", "lr.create", "lr.edit",
        "challan.view", "challan.create", "challan.unload",
        "reports.view", "master.view", "voucher.view", "voucher.create",
      ],
    },
    {
      id: 4,
      org_id: null,
      code: "ACCOUNTS",
      name: "Accounts",
      description: "Generate freight bills, settle payments, and export reports",
      is_system: 1,
      permissions: [
        "lr.view", "challan.view", "challan.settle",
        "billing.view", "billing.create", "billing.settle", "billing.export",
        "reports.view", "master.view", "voucher.view", "voucher.create",
      ],
    },
  ];

  return {
    organisations: [
      {
        id: 1,
        org_name: "Karnataka Transport Co.",
        short_code: "KTC",
        logo_data_url: "",
        address: "#13/301, 3rd Floor, K.S.V. Nilaya Bldg., Kalasipalyam New Extn., Bangalore-560002",
        gstin: "29AAMPU2379N1ZM",
        pan_no: "AAMPU2379N",
        mobile: "080-26708318",
        email: "karnatakatransportco@gmail.com",
        jurisdiction: "Bangalore",
        account_name: "KARNATAKA TRANSPORT CO.",
        bank_name: "BANK OF BARODA",
        bank_address: "No. 6, H. Siddaiah Road, Bangalore - 2",
        ifsc_code: "BARB0SIDDAI",
        account_no: "12510400000145",
        is_active: 1,
        created_at: createdAt,
        created_by: "SEED",
        is_deleted: 0,
      },
      {
        id: 2,
        org_name: "EasyCargo Logistics",
        short_code: "EC",
        logo_data_url: "",
        address: "Peenya Industrial Area, Phase 2, Bengaluru - 560058",
        gstin: "29AABCE5678G1Z9",
        pan_no: "AABCE5678G",
        mobile: "9800012345",
        email: "info@easycargo.in",
        jurisdiction: "Bengaluru",
        account_name: "EASYCARGO LOGISTICS",
        bank_name: "HDFC BANK",
        bank_address: "Peenya Branch, Bengaluru - 560058",
        ifsc_code: "HDFC0000123",
        account_no: "50200012345678",
        is_active: 1,
        created_at: createdAt,
        created_by: "SEED",
        is_deleted: 0,
      },
    ],
    app_settings: [
      {
        id: 1,
        org_id: 1,
        app_code: "KTC-ERP",
        lr_prefix: "KTC-",
        next_lr_number: 1001,
        bill_prefix: "KTC/",
        next_bill_number: 3912,
        voucher_prefix: "KTC/V/",
        next_voucher_number: 102,
        default_billing: "Paid",
        gst_rate: 5.0,
        enable_qr: 1,
        enable_whatsapp: 1,
        is_deleted: 0,
      },
      {
        id: 2,
        org_id: 2,
        app_code: "EC-ERP",
        lr_prefix: "LR-2026-",
        next_lr_number: 1001,
        bill_prefix: "EC/",
        next_bill_number: 3911,
        voucher_prefix: "EC/V/",
        next_voucher_number: 101,
        default_billing: "Paid",
        gst_rate: 5.0,
        enable_qr: 1,
        enable_whatsapp: 1,
        is_deleted: 0,
      },
    ],
    app_codes: appCodes,
    app_modules: [
      { id: 1, org_id: 1, code: "APP-01", name: "Vehicle Master", category: "Master", route: "/master/vehicle", status: "Active", is_deleted: 0 },
      { id: 2, org_id: 1, code: "APP-02", name: "Consigner Master", category: "Master", route: "/master/consigner", status: "Active", is_deleted: 0 },
      { id: 3, org_id: 1, code: "APP-03", name: "LR Booking", category: "Operations", route: "/booking/lr", status: "Active", is_deleted: 0 },
      { id: 4, org_id: 1, code: "APP-04", name: "Freight Billing", category: "Billing", route: "/billing", status: "Active", is_deleted: 0 },
      { id: 5, org_id: 2, code: "APP-01", name: "Vehicle Master", category: "Master", route: "/master/vehicle", status: "Active", is_deleted: 0 },
      { id: 6, org_id: 2, code: "APP-02", name: "LR Booking", category: "Operations", route: "/booking/lr", status: "Active", is_deleted: 0 },
    ],
    roles,
    permissions,
    users: [
      { id: 1, org_id: 1, role_id: 3, full_name: "Rakshith Clerk", staff_id: "clerk@easycargo.in", mobile: "9876543210", branch: "Bengaluru City Hub", password: "demo1234", status: "Active", created_at: createdAt, created_by: "SEED", is_deleted: 0 },
      { id: 2, org_id: 1, role_id: 1, full_name: "Anand Sharma", staff_id: "admin@easycargo.in", mobile: "9845001122", branch: "All Branches", password: "admin1234", status: "Active", created_at: createdAt, created_by: "SEED", is_deleted: 0 },
      { id: 3, org_id: 2, role_id: 2, full_name: "Prakash Nair", staff_id: "EMP104", mobile: "9820113355", branch: "Mumbai Main Hub", password: "hub1234", status: "Active", created_at: createdAt, created_by: "SEED", is_deleted: 0 },
    ],
    agents: [
      { id: 1, org_id: 1, agent_name: "Deccan Transport Agency", contact_person: "Mahesh Gowda", mobile: "9845098765", city: "Bengaluru", vehicle_number: "MH-12-PQ-8890", address: "Yeshwanthpur Transport Nagar", is_deleted: 0 },
      { id: 2, org_id: 1, agent_name: "Northline Fleet Agents", contact_person: "Harpreet Singh", mobile: "9811044556", city: "Delhi", vehicle_number: "DL-01-GC-1104", address: "Sanjay Gandhi Transport Nagar", is_deleted: 0 },
      { id: 3, org_id: 1, agent_name: "Konkan Cargo Brokers", contact_person: "Nilesh Sawant", mobile: "9820199887", city: "Mumbai", vehicle_number: "KA-01-AB-4521", address: "Kalamboli Steel Market, Navi Mumbai", is_deleted: 0 },
      { id: 4, org_id: 2, agent_name: "Metro Fleet Services", contact_person: "Ravi Menon", mobile: "9880011223", city: "Bengaluru", vehicle_number: "KA-05-CD-7788", address: "Electronic City Logistics Park", is_deleted: 0 },
    ],
    vehicles: [
      { id: 1, org_id: 1, vehicle_number: "KA-01-AB-4521", agent_id: 3, agent_name: "Konkan Cargo Brokers", ownership: "Own Fleet", capacity: "4.5 Tons", driver_name: "Ramesh Kumar", driver_phone: "9876543210", is_deleted: 0 },
      { id: 2, org_id: 1, vehicle_number: "MH-12-PQ-8890", agent_id: 1, agent_name: "Deccan Transport Agency", ownership: "Attached / Market", capacity: "9 Tons", driver_name: "Suresh Patil", driver_phone: "9822011223", is_deleted: 0 },
      { id: 3, org_id: 1, vehicle_number: "DL-01-GC-1104", agent_id: 2, agent_name: "Northline Fleet Agents", ownership: "Own Fleet", capacity: "1.5 Tons", driver_name: "Vikram Singh", driver_phone: "9811223344", is_deleted: 0 },
      { id: 4, org_id: 2, vehicle_number: "KA-05-CD-7788", agent_id: 4, agent_name: "Metro Fleet Services", ownership: "Own Fleet", capacity: "6 Tons", driver_name: "Manjunath", driver_phone: "9900112233", is_deleted: 0 },
    ],
    consigners: [
      { id: 1, org_id: 1, name: "Sri Lakshmi Traders", mobile: "9845012345", billing_type: "TBB", gstin: "29AABCS1429B1ZS", city: "Bengaluru", address: "Peenya Industrial Area, Phase 2", status: "Active", is_deleted: 0 },
      { id: 2, org_id: 1, name: "Mahalaxmi Hardware & Tools", mobile: "9820456789", billing_type: "Paid", gstin: "27AAACM3025E1Z5", city: "Mumbai", address: "Bhiwandi Logistics Park, Gate 4", status: "Active", is_deleted: 0 },
      { id: 3, org_id: 1, name: "Bisleri International Pvt Ltd", mobile: "9820998877", billing_type: "TBB", gstin: "27AACCA4355K1ZL", city: "Mumbai", address: "Western Express Highway, Andheri East, Mumbai 400099", status: "Active", is_deleted: 0 },
      { id: 4, org_id: 2, name: "Apex Pharma Distributors", mobile: "9810987654", billing_type: "To-Pay", gstin: null, city: "Delhi", address: "Okhla Industrial Estate", status: "Active", is_deleted: 0 },
    ],
    lrs: [
      { id: 1, org_id: 1, lr_number: "21816", lr_date: "2026-11-20", consigner_id: 3, consigner_name: "Bisleri International Pvt Ltd", consigner_mobile: "9820998877", from_city: "Bangalore", consignee_name: "Bisleri Hub Bhiwandi", consignee_mobile: "9820111222", to_city: "Bhiwandi", package_type: "Box", packages: 2700, weight_kg: 25000, description: "Mineral Water Cases", eway_bill_no: "341008912345", eway_bill_valid_upto: "2026-11-25", billing_type: "TBB", freight: 60000, hamali: 0, gst_rate: 0, gst_amount: 0, total_amount: 60000, vehicle_number: "MH-12-PQ-8890", agent_name: "Deccan Transport Agency", status: "Delivered", is_deleted: 0 },
      { id: 2, org_id: 1, lr_number: "21817", lr_date: "2026-11-23", consigner_id: 3, consigner_name: "Bisleri International Pvt Ltd", consigner_mobile: "9820998877", from_city: "Bangalore", consignee_name: "Bisleri Hub Bhiwandi", consignee_mobile: "9820111222", to_city: "Bhiwandi", package_type: "Box", packages: 2700, weight_kg: 25000, description: "Mineral Water Cases", eway_bill_no: "341008912346", eway_bill_valid_upto: "2026-11-28", billing_type: "TBB", freight: 60000, hamali: 0, gst_rate: 0, gst_amount: 0, total_amount: 60000, vehicle_number: "KA-01-AB-4521", agent_name: "Konkan Cargo Brokers", status: "In Transit", is_deleted: 0 },
      { id: 3, org_id: 1, lr_number: "LR-2026-1000", lr_date: "2026-12-11", consigner_id: 2, consigner_name: "Mahalaxmi Hardware & Tools", consigner_mobile: "9820456789", from_city: "Mumbai", consignee_name: "Ganesh Agencies", consignee_mobile: "9765432109", to_city: "Pune", package_type: "Carton", packages: 3, weight_kg: 40, description: "Hand Tools Cartons", eway_bill_no: null, eway_bill_valid_upto: null, billing_type: "Paid", freight: 950, hamali: 50, gst_rate: 5, gst_amount: 50, total_amount: 1050, vehicle_number: "MH-12-PQ-8890", agent_name: "Deccan Transport Agency", status: "Booked", is_deleted: 0 },
      { id: 4, org_id: 2, lr_number: "LR-2026-2001", lr_date: "2026-12-11", consigner_id: 4, consigner_name: "Apex Pharma Distributors", consigner_mobile: "9810987654", from_city: "Delhi", consignee_name: "City Medicals", consignee_mobile: "9845112233", to_city: "Bengaluru", package_type: "Box", packages: 12, weight_kg: 110, description: "Medical Supplies", eway_bill_no: null, eway_bill_valid_upto: null, billing_type: "To-Pay", freight: 4200, hamali: 100, gst_rate: 5, gst_amount: 215, total_amount: 4515, vehicle_number: "KA-05-CD-7788", agent_name: "Metro Fleet Services", status: "Booked", is_deleted: 0 },
    ],
    challans: [
      { id: 1, org_id: 1, challan_number: "15751", challan_date: "2026-11-23", vehicle_number: "KA-01-AB-4521", driver_name: "Ramesh Kumar", owner_agent_name: "Konkan Cargo Brokers", from_city: "Bangalore", to_city: "Bhiwandi", via_cities: null, remark: "23-11-26", hire: 55000, advance: 53000, balance: 2000, balance_status: "Pending", payable_at: "Bangalore", status: "In Transit", is_deleted: 0 },
    ],
    challan_lrs: [
      { id: 1, challan_id: 1, lr_id: 2, unload_status: "In Transit", unloaded_at: null, is_deleted: 0 },
    ],
    freight_bills: [
      { id: 1, org_id: 1, bill_number: "KTC/3911", bill_date: "2026-12-13", consigner_id: 3, party_name: "Bisleri International Pvt Ltd", party_address: "Western Express Highway, Andheri East, Mumbai 400099", party_gstin: "27AACCA4355K1ZL", remarks: null, payment_status: "Pending", settled_at: null, total_amount: 120000, is_deleted: 0 },
    ],
    freight_bill_items: [
      { id: 1, bill_id: 1, lr_id: 1, rfq_number: "", halting: 0, hamali: 0, freight: 60000, row_total: 60000, is_deleted: 0 },
      { id: 2, bill_id: 1, lr_id: 2, rfq_number: "", halting: 0, hamali: 0, freight: 60000, row_total: 60000, is_deleted: 0 },
    ],
    vouchers: [
      { id: 1, org_id: 1, voucher_number: "KTC/V/101", voucher_date: "2026-11-23", voucher_type: "Payment", category: "Diesel / Fuel Advance", payment_mode: "Cash", amount: 53000, party_name: "Konkan Cargo Brokers", vehicle_number: "KA-01-AB-4521", lr_id: null, challan_id: null, bill_id: null, narration: "Advance paid at loading against Challan 15751", is_deleted: 0 },
    ],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.organisations) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // Corrupted or unavailable storage falls back to fresh seed
  }
  const seeded = buildSeedDb();
  saveDb(seeded);
  return seeded;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function nextId(rows = []) {
  return rows.reduce((max, r) => Math.max(max, Number(r.id || 0)), 0) + 1;
}

function enrichUser(db, userRow) {
  if (!userRow) return null;
  const org = db.organisations.find((o) => o.id === userRow.org_id && !o.is_deleted);
  const role = db.roles.find((r) => r.id === userRow.role_id);
  const { password: _pw, ...safeUser } = userRow;
  return {
    ...safeUser,
    org_name: org?.org_name || "",
    short_code: org?.short_code || "",
    role_code: role?.code || "",
    role_name: role?.name || "",
    permissions: clone(role?.permissions || []),
  };
}

function getSessionUser(db, token) {
  if (!token || !String(token).startsWith("demo-token-")) {
    throw httpError(401, "Session expired. Please sign in again.");
  }
  const userId = Number(String(token).slice("demo-token-".length));
  const row = db.users.find((u) => u.id === userId && !u.is_deleted);
  if (!row || row.status !== "Active") {
    throw httpError(401, "Session expired. Please sign in again.");
  }
  return enrichUser(db, row);
}

function requirePerm(user, permCode) {
  if (!user) throw httpError(401, "Authentication required");
  if (user.role_code === "ADMIN") return;
  if (!Array.isArray(user.permissions) || !user.permissions.includes(permCode)) {
    throw httpError(403, `Forbidden: missing permission (${permCode})`);
  }
}

function resolveOrg(user, orgHeader) {
  const requested = orgHeader ? Number(orgHeader) : null;
  const canSwitch = user.role_code === "ADMIN" || (user.permissions || []).includes("org.manage");
  return canSwitch && requested ? requested : user.org_id;
}

function buildChallanOut(db, challan) {
  const links = db.challan_lrs.filter((cl) => cl.challan_id === challan.id && !cl.is_deleted);
  const lrs = links
    .map((cl) => {
      const lr = db.lrs.find((l) => l.id === cl.lr_id && !l.is_deleted);
      if (!lr) return null;
      return {
        lr_id: lr.id,
        lr_number: lr.lr_number,
        lr_date: lr.lr_date,
        consigner_name: lr.consigner_name,
        consignee_name: lr.consignee_name,
        from_city: lr.from_city,
        to_city: lr.to_city,
        package_type: lr.package_type,
        packages: lr.packages,
        weight_kg: lr.weight_kg,
        description: lr.description,
        billing_type: lr.billing_type,
        total_amount: lr.total_amount,
        lr_status: lr.status,
        unload_status: cl.unload_status,
        unloaded_at: cl.unloaded_at,
      };
    })
    .filter(Boolean);
  return { ...clone(challan), lrs };
}

function buildBillOut(db, bill) {
  const items = db.freight_bill_items
    .filter((fbi) => fbi.bill_id === bill.id && !fbi.is_deleted)
    .map((fbi) => {
      const lr = db.lrs.find((l) => l.id === fbi.lr_id && !l.is_deleted) || {};
      return {
        ...clone(fbi),
        lr_number: lr.lr_number || "",
        lr_date: lr.lr_date || "",
        packages: lr.packages || 0,
        from_city: lr.from_city || "",
        to_city: lr.to_city || "",
        vehicle_number: lr.vehicle_number || "",
        weight_kg: lr.weight_kg || 0,
      };
    });
  return { ...clone(bill), items };
}

function buildVoucherOut(db, v) {
  const lr = v.lr_id ? db.lrs.find((l) => l.id === v.lr_id && !l.is_deleted) : null;
  const ch = v.challan_id ? db.challans.find((c) => c.id === v.challan_id && !c.is_deleted) : null;
  const fb = v.bill_id ? db.freight_bills.find((b) => b.id === v.bill_id && !b.is_deleted) : null;
  return {
    ...clone(v),
    lr_number: lr?.lr_number || "",
    challan_number: ch?.challan_number || "",
    bill_number: fb?.bill_number || "",
  };
}

function inDateRange(dateStr, fromDate, toDate) {
  const d = String(dateStr || "").slice(0, 10);
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

function answerDemoAi(db, orgId, user, message) {
  const q = message.toLowerCase();
  const orgLrs = db.lrs.filter((l) => l.org_id === orgId && !l.is_deleted);
  const orgBills = db.freight_bills.filter((b) => b.org_id === orgId && !b.is_deleted);
  const orgChallans = db.challans.filter((c) => c.org_id === orgId && !c.is_deleted);
  const orgVouchers = db.vouchers.filter((v) => v.org_id === orgId && !v.is_deleted);

  if (q.includes("bill") || q.includes("pending")) {
    const pending = orgBills.filter((b) => b.payment_status === "Pending");
    const totalPending = pending.reduce((s, b) => s + Number(b.total_amount || 0), 0);
    if (q.includes("challan") || q.includes("balance")) {
      const pendCh = orgChallans.filter((c) => c.balance_status === "Pending" && Number(c.balance || 0) > 0);
      const bal = pendCh.reduce((s, c) => s + Number(c.balance || 0), 0);
      return {
        mode: "local",
        reply: `${pendCh.length} challan(s) have pending lorry hire balance totaling ₹${bal.toLocaleString("en-IN")}: ${pendCh.map((c) => `#${c.challan_number} (${c.vehicle_number}, ₹${c.balance})`).join(", ") || "None"}.`,
        actions: [{ type: "navigate", label: "Open Vouchers", page: "vouchers" }],
      };
    }
    return {
      mode: "local",
      reply: `${pending.length} freight bill(s) are pending settlement totaling ₹${totalPending.toLocaleString("en-IN")}: ${pending.map((b) => `${b.bill_number} (${b.party_name}, ₹${b.total_amount})`).join(", ") || "None"}.`,
      actions: [{ type: "navigate", label: "Open Billing", page: "billing" }],
    };
  }

  if (q.includes("cash") || q.includes("voucher")) {
    const rcpt = orgVouchers.filter((v) => v.voucher_type === "Receipt").reduce((s, v) => s + Number(v.amount || 0), 0);
    const pmt = orgVouchers.filter((v) => v.voucher_type === "Payment").reduce((s, v) => s + Number(v.amount || 0), 0);
    return {
      mode: "local",
      reply: `Cashbook summary (${orgVouchers.length} voucher(s)): Receipts ₹${rcpt.toLocaleString("en-IN")}, Payments ₹${pmt.toLocaleString("en-IN")}, Net Cash ₹${(rcpt - pmt).toLocaleString("en-IN")}.`,
      actions: [{ type: "navigate", label: "Open Cashbook", page: "vouchers" }],
    };
  }

  if (q.includes("unload")) {
    return {
      mode: "local",
      reply: "To unload 1 LR mid-route, open Challan / Dispatch, expand the In-Transit challan, and click Unload next to that specific LR number.",
      actions: [{ type: "navigate", label: "Go to Dispatch", page: "dispatch" }],
    };
  }

  const recent = orgLrs
    .slice()
    .sort((a, b) => String(b.lr_date).localeCompare(String(a.lr_date)) || b.id - a.id)
    .slice(0, 3);
  return {
    mode: "local",
    reply: `Hi ${user.full_name}! Running in offline browser demo mode with ${orgLrs.length} LR(s): ${recent.map((l) => `LR #${l.lr_number} (${l.from_city} -> ${l.to_city}, ${l.status})`).join("; ")}.`,
    actions: [{ type: "navigate", label: "View LRs", page: "lr" }],
  };
}

export function resetDemoDb() {
  const fresh = buildSeedDb();
  saveDb(fresh);
  return fresh;
}

export async function handleDemoRequest(path, options = {}, context = {}) {
  const url = new URL(path.startsWith("http") ? path : `http://demo.local${path}`);
  const pathname = url.pathname;
  const search = url.searchParams;
  const method = String(options.method || "GET").toUpperCase();
  const body = options.body || {};
  const db = loadDb();

  // ---- Auth ----
  if (pathname === "/auth/branding" && method === "GET") {
    const shortCode = String(search.get("shortCode") || "").trim().toUpperCase();
    const org = shortCode
      ? db.organisations.find((o) => o.short_code === shortCode && !o.is_deleted && o.is_active)
      : db.organisations.find((o) => !o.is_deleted && o.is_active);
    return org ? { id: org.id, org_name: org.org_name, short_code: org.short_code, logo_data_url: org.logo_data_url } : null;
  }

  if (pathname === "/auth/login" && method === "POST") {
    const staffId = String(body.staffId || body.staff_id || "").trim();
    const password = String(body.password || "");
    if (!staffId || !password) throw httpError(400, "Staff ID and password are required");
    const userRow = db.users.find(
      (u) => !u.is_deleted && String(u.staff_id).toLowerCase() === staffId.toLowerCase()
    );
    if (!userRow || userRow.password !== password) {
      throw httpError(401, "Invalid Staff ID or password");
    }
    if (userRow.status !== "Active") {
      throw httpError(403, "User account is inactive. Contact administrator.");
    }
    const fullUser = enrichUser(db, userRow);
    const org = db.organisations.find((o) => o.id === fullUser.org_id && !o.is_deleted) || null;
    return { token: `demo-token-${userRow.id}`, user: fullUser, organisation: clone(org) };
  }

  const user = getSessionUser(db, context.token);
  const orgId = resolveOrg(user, context.orgId);

  if (pathname === "/auth/me" && method === "GET") {
    const org = db.organisations.find((o) => o.id === user.org_id && !o.is_deleted) || null;
    return { user, organisation: clone(org) };
  }

  // ---- Organisations ----
  if (pathname === "/organisations" && method === "GET") {
    const canManageAll = user.role_code === "ADMIN" || user.permissions.includes("org.manage");
    const list = canManageAll
      ? db.organisations.filter((o) => !o.is_deleted)
      : db.organisations.filter((o) => o.id === user.org_id && !o.is_deleted);
    return clone(list);
  }
  if (pathname.startsWith("/organisations/") && method === "GET") {
    const id = Number(pathname.split("/")[2]);
    const org = db.organisations.find((o) => o.id === id && !o.is_deleted);
    if (!org) throw httpError(404, "Organisation not found");
    return clone(org);
  }
  if (pathname === "/organisations" && method === "POST") {
    requirePerm(user, "org.manage");
    const orgName = String(body.org_name || body.orgName || "").trim();
    const shortCode = String(body.short_code || body.shortCode || "").trim().toUpperCase();
    if (!orgName || !shortCode) throw httpError(400, "Organisation name and short code are required");
    if (db.organisations.some((o) => !o.is_deleted && o.short_code === shortCode)) {
      throw httpError(409, "Organisation short code already exists");
    }
    const newOrg = {
      id: nextId(db.organisations),
      org_name: orgName,
      short_code: shortCode,
      logo_data_url: body.logo_data_url ?? body.logoDataUrl ?? "",
      address: body.address || "",
      gstin: body.gstin ? String(body.gstin).toUpperCase() : "",
      pan_no: body.pan_no || body.panNo ? String(body.pan_no || body.panNo).toUpperCase() : "",
      mobile: body.mobile || "",
      email: body.email || "",
      jurisdiction: body.jurisdiction || "Bangalore Jurisdiction",
      account_name: body.account_name || body.accountName || "",
      bank_name: body.bank_name || body.bankName || "",
      bank_address: body.bank_address || body.bankAddress || "",
      ifsc_code: body.ifsc_code || body.ifscCode ? String(body.ifsc_code || body.ifscCode).toUpperCase() : "",
      account_no: body.account_no || body.accountNo || "",
      is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : 1,
      created_at: nowIso(),
      created_by: user.staff_id,
      is_deleted: 0,
    };
    db.organisations.push(newOrg);
    db.app_settings.push({
      id: nextId(db.app_settings),
      org_id: newOrg.id,
      app_code: `${shortCode}-ERP`,
      lr_prefix: `${shortCode}/BNG/`,
      next_lr_number: 1001,
      bill_prefix: `${shortCode}/`,
      next_bill_number: 1001,
      voucher_prefix: `${shortCode}/V/`,
      next_voucher_number: 101,
      default_billing: "To-Pay",
      gst_rate: 5.0,
      enable_qr: 1,
      enable_whatsapp: 1,
      is_deleted: 0,
    });
    const templateOrgId = db.app_codes.find((c) => !c.is_deleted)?.org_id;
    if (templateOrgId) {
      let codeId = nextId(db.app_codes);
      for (const c of db.app_codes.filter((x) => x.org_id === templateOrgId && !x.is_deleted)) {
        db.app_codes.push({ ...clone(c), id: codeId++, org_id: newOrg.id });
      }
    }
    saveDb(db);
    return clone(newOrg);
  }
  if (pathname.startsWith("/organisations/") && method === "PUT") {
    requirePerm(user, "org.manage");
    const id = Number(pathname.split("/")[2]);
    const idx = db.organisations.findIndex((o) => o.id === id && !o.is_deleted);
    if (idx === -1) throw httpError(404, "Organisation not found");
    const shortCode = String(body.short_code || body.shortCode || "").trim().toUpperCase();
    const orgName = String(body.org_name || body.orgName || "").trim();
    if (!orgName || !shortCode) throw httpError(400, "Organisation name and short code are required");
    db.organisations[idx] = {
      ...db.organisations[idx],
      org_name: orgName,
      short_code: shortCode,
      logo_data_url: body.logo_data_url ?? body.logoDataUrl ?? db.organisations[idx].logo_data_url,
      address: body.address ?? db.organisations[idx].address,
      gstin: body.gstin ? String(body.gstin).toUpperCase() : db.organisations[idx].gstin,
      pan_no: body.pan_no || body.panNo || db.organisations[idx].pan_no,
      mobile: body.mobile ?? db.organisations[idx].mobile,
      email: body.email ?? db.organisations[idx].email,
      jurisdiction: body.jurisdiction ?? db.organisations[idx].jurisdiction,
      account_name: body.account_name || body.accountName || db.organisations[idx].account_name,
      bank_name: body.bank_name || body.bankName || db.organisations[idx].bank_name,
      bank_address: body.bank_address || body.bankAddress || db.organisations[idx].bank_address,
      ifsc_code: body.ifsc_code || body.ifscCode || db.organisations[idx].ifsc_code,
      account_no: body.account_no || body.accountNo || db.organisations[idx].account_no,
      is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : db.organisations[idx].is_active,
    };
    saveDb(db);
    return clone(db.organisations[idx]);
  }
  if (pathname.startsWith("/organisations/") && method === "DELETE") {
    requirePerm(user, "org.manage");
    const id = Number(pathname.split("/")[2]);
    if (id === user.org_id) throw httpError(400, "Cannot delete your currently active organisation");
    const org = db.organisations.find((o) => o.id === id && !o.is_deleted);
    if (!org) throw httpError(404, "Organisation not found");
    org.is_deleted = 1;
    org.is_active = 0;
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- App Settings ----
  if (pathname === "/masters/app-settings" && method === "GET") {
    return clone(db.app_settings.find((s) => s.org_id === orgId && !s.is_deleted) || null);
  }
  if (pathname === "/masters/app-settings" && method === "PUT") {
    requirePerm(user, "master.manage");
    let row = db.app_settings.find((s) => s.org_id === orgId && !s.is_deleted);
    const updated = {
      app_code: String(body.app_code || body.appCode || "APP-01").trim(),
      lr_prefix: String(body.lr_prefix || body.lrPrefix || "LR/").trim(),
      next_lr_number: Number(body.next_lr_number ?? body.nextLrNumber ?? 1001),
      bill_prefix: String(body.bill_prefix || body.billPrefix || "BILL/").trim(),
      next_bill_number: Number(body.next_bill_number ?? body.nextBillNumber ?? 1001),
      voucher_prefix: String(body.voucher_prefix || body.voucherPrefix || "VCH/").trim(),
      next_voucher_number: Number(body.next_voucher_number ?? body.nextVoucherNumber ?? 101),
      default_billing: body.default_billing || body.defaultBilling || "To-Pay",
      gst_rate: Number(body.gst_rate ?? body.gstRate ?? 5),
      enable_qr: body.enable_qr !== undefined ? (body.enable_qr ? 1 : 0) : 1,
      enable_whatsapp: body.enable_whatsapp !== undefined ? (body.enable_whatsapp ? 1 : 0) : 1,
    };
    if (row) {
      Object.assign(row, updated);
    } else {
      row = { id: nextId(db.app_settings), org_id: orgId, ...updated, is_deleted: 0 };
      db.app_settings.push(row);
    }
    saveDb(db);
    return clone(row);
  }

  // ---- App Codes ----
  if (pathname === "/masters/app-codes" && method === "GET") {
    const cat = search.get("category") ? String(search.get("category")).trim().toUpperCase() : "";
    const rows = db.app_codes
      .filter((c) => c.org_id === orgId && !c.is_deleted && (!cat || c.category === cat))
      .sort((a, b) => a.category.localeCompare(b.category) || a.sort_order - b.sort_order || a.id - b.id);
    return clone(rows);
  }
  if (pathname === "/masters/app-codes" && method === "POST") {
    requirePerm(user, "master.manage");
    const item = {
      id: nextId(db.app_codes),
      org_id: orgId,
      category: String(body.category || "").trim().toUpperCase(),
      code: String(body.code || "").trim().toUpperCase(),
      label: String(body.label || "").trim(),
      extra_value: body.extra_value ?? body.extraValue ?? null,
      sort_order: Number(body.sort_order ?? body.sortOrder ?? 0),
      is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : 1,
      is_deleted: 0,
    };
    db.app_codes.push(item);
    saveDb(db);
    return clone(item);
  }
  if (pathname.startsWith("/masters/app-codes/") && method === "PUT") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.app_codes.find((c) => c.id === id && c.org_id === orgId && !c.is_deleted);
    if (!row) throw httpError(404, "Application code not found");
    Object.assign(row, {
      category: String(body.category || row.category).trim().toUpperCase(),
      code: String(body.code || row.code).trim().toUpperCase(),
      label: String(body.label || row.label).trim(),
      extra_value: body.extra_value ?? body.extraValue ?? null,
      sort_order: Number(body.sort_order ?? body.sortOrder ?? 0),
      is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : row.is_active,
    });
    saveDb(db);
    return clone(row);
  }
  if (pathname.startsWith("/masters/app-codes/") && method === "DELETE") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.app_codes.find((c) => c.id === id && c.org_id === orgId && !c.is_deleted);
    if (!row) throw httpError(404, "Application code not found");
    row.is_deleted = 1;
    row.is_active = 0;
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- App Modules ----
  if (pathname === "/masters/app-modules" && method === "GET") {
    return clone(db.app_modules.filter((m) => m.org_id === orgId && !m.is_deleted));
  }
  if (pathname === "/masters/app-modules" && method === "POST") {
    requirePerm(user, "master.manage");
    const mod = {
      id: nextId(db.app_modules),
      org_id: orgId,
      code: String(body.code || "").trim().toUpperCase(),
      name: String(body.name || "").trim(),
      category: String(body.category || "Master").trim(),
      route: String(body.route || "").trim() || `/${String(body.name || "").toLowerCase().replace(/\s+/g, "-")}`,
      status: body.status === "Inactive" ? "Inactive" : "Active",
      is_deleted: 0,
    };
    db.app_modules.push(mod);
    saveDb(db);
    return clone(mod);
  }
  if (pathname.startsWith("/masters/app-modules/") && method === "PUT") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const mod = db.app_modules.find((m) => m.id === id && m.org_id === orgId && !m.is_deleted);
    if (!mod) throw httpError(404, "Application module not found");
    Object.assign(mod, {
      code: String(body.code || mod.code).trim().toUpperCase(),
      name: String(body.name || mod.name).trim(),
      category: String(body.category || mod.category).trim(),
      route: String(body.route || mod.route).trim(),
      status: body.status === "Inactive" ? "Inactive" : "Active",
    });
    saveDb(db);
    return clone(mod);
  }
  if (pathname.startsWith("/masters/app-modules/") && method === "DELETE") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const mod = db.app_modules.find((m) => m.id === id && m.org_id === orgId && !m.is_deleted);
    if (!mod) throw httpError(404, "Application module not found");
    mod.is_deleted = 1;
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- Vehicles, Agents, Consigners ----
  if (pathname === "/masters/vehicles" && method === "GET") {
    requirePerm(user, "master.view");
    return clone(db.vehicles.filter((v) => v.org_id === orgId && !v.is_deleted).sort((a, b) => b.id - a.id));
  }
  if (pathname === "/masters/vehicles" && method === "POST") {
    requirePerm(user, "master.manage");
    const vNum = String(body.vehicle_number || body.vehicleNumber || "").trim().toUpperCase();
    if (!vNum) throw httpError(400, "Vehicle number is required");
    const agentId = body.agent_id ?? body.agentId ?? null;
    const agentName = body.agent_name ?? body.agentName ?? (agentId ? db.agents.find((a) => a.id === Number(agentId))?.agent_name : null);
    const v = {
      id: nextId(db.vehicles),
      org_id: orgId,
      vehicle_number: vNum,
      agent_id: agentId,
      agent_name: agentName || null,
      ownership: body.ownership || "Own Fleet",
      capacity: body.capacity || null,
      driver_name: body.driver_name ?? body.driverName ?? null,
      driver_phone: body.driver_phone ?? body.driverPhone ?? null,
      is_deleted: 0,
    };
    db.vehicles.push(v);
    saveDb(db);
    return clone(v);
  }
  if (pathname.startsWith("/masters/vehicles/") && method === "PUT") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.vehicles.find((v) => v.id === id && v.org_id === orgId && !v.is_deleted);
    if (!row) throw httpError(404, "Vehicle not found");
    Object.assign(row, {
      vehicle_number: String(body.vehicle_number || body.vehicleNumber || row.vehicle_number).trim().toUpperCase(),
      agent_id: body.agent_id ?? body.agentId ?? null,
      agent_name: body.agent_name ?? body.agentName ?? row.agent_name,
      ownership: body.ownership || row.ownership,
      capacity: body.capacity ?? null,
      driver_name: body.driver_name ?? body.driverName ?? null,
      driver_phone: body.driver_phone ?? body.driverPhone ?? null,
    });
    saveDb(db);
    return clone(row);
  }
  if (pathname.startsWith("/masters/vehicles/") && method === "DELETE") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.vehicles.find((v) => v.id === id && v.org_id === orgId && !v.is_deleted);
    if (!row) throw httpError(404, "Vehicle not found");
    row.is_deleted = 1;
    saveDb(db);
    return { deleted: true, id };
  }

  if (pathname === "/masters/agents" && method === "GET") {
    requirePerm(user, "master.view");
    return clone(db.agents.filter((a) => a.org_id === orgId && !a.is_deleted).sort((a, b) => b.id - a.id));
  }
  if (pathname === "/masters/agents" && method === "POST") {
    requirePerm(user, "master.manage");
    const aName = String(body.agent_name || body.agentName || "").trim();
    if (!aName) throw httpError(400, "Agent name is required");
    const a = {
      id: nextId(db.agents),
      org_id: orgId,
      agent_name: aName,
      contact_person: body.contact_person ?? body.contactPerson ?? null,
      mobile: body.mobile || null,
      city: body.city || null,
      vehicle_number: body.vehicle_number || body.vehicleNumber ? String(body.vehicle_number || body.vehicleNumber).trim().toUpperCase() : null,
      address: body.address || null,
      is_deleted: 0,
    };
    db.agents.push(a);
    saveDb(db);
    return clone(a);
  }
  if (pathname.startsWith("/masters/agents/") && method === "PUT") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.agents.find((a) => a.id === id && a.org_id === orgId && !a.is_deleted);
    if (!row) throw httpError(404, "Agent not found");
    Object.assign(row, {
      agent_name: String(body.agent_name || body.agentName || row.agent_name).trim(),
      contact_person: body.contact_person ?? body.contactPerson ?? null,
      mobile: body.mobile || null,
      city: body.city || null,
      vehicle_number: body.vehicle_number || body.vehicleNumber ? String(body.vehicle_number || body.vehicleNumber).trim().toUpperCase() : null,
      address: body.address || null,
    });
    saveDb(db);
    return clone(row);
  }
  if (pathname.startsWith("/masters/agents/") && method === "DELETE") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.agents.find((a) => a.id === id && a.org_id === orgId && !a.is_deleted);
    if (!row) throw httpError(404, "Agent not found");
    row.is_deleted = 1;
    saveDb(db);
    return { deleted: true, id };
  }

  if (pathname === "/masters/consigners" && method === "GET") {
    requirePerm(user, "master.view");
    return clone(db.consigners.filter((c) => c.org_id === orgId && !c.is_deleted).sort((a, b) => b.id - a.id));
  }
  if (pathname === "/masters/consigners" && method === "POST") {
    requirePerm(user, "master.manage");
    const name = String(body.name || "").trim();
    const mobile = String(body.mobile || "").trim();
    if (!name || !mobile) throw httpError(400, "Consigner name and mobile are required");
    const c = {
      id: nextId(db.consigners),
      org_id: orgId,
      name,
      mobile,
      billing_type: body.billing_type || body.billingType || "TBB",
      gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
      city: body.city || null,
      address: body.address || null,
      status: body.status || "Active",
      is_deleted: 0,
    };
    db.consigners.push(c);
    saveDb(db);
    return clone(c);
  }
  if (pathname.startsWith("/masters/consigners/") && method === "PUT") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.consigners.find((c) => c.id === id && c.org_id === orgId && !c.is_deleted);
    if (!row) throw httpError(404, "Consigner not found");
    Object.assign(row, {
      name: String(body.name || row.name).trim(),
      mobile: String(body.mobile || row.mobile).trim(),
      billing_type: body.billing_type || body.billingType || row.billing_type,
      gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
      city: body.city || null,
      address: body.address || null,
      status: body.status || "Active",
    });
    saveDb(db);
    return clone(row);
  }
  if (pathname.startsWith("/masters/consigners/") && method === "DELETE") {
    requirePerm(user, "master.manage");
    const id = Number(pathname.split("/")[3]);
    const row = db.consigners.find((c) => c.id === id && c.org_id === orgId && !c.is_deleted);
    if (!row) throw httpError(404, "Consigner not found");
    row.is_deleted = 1;
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- Users & Roles ----
  if (pathname === "/users/roles" && method === "GET") {
    requirePerm(user, "users.manage");
    return clone(db.roles);
  }
  if (pathname === "/users/permissions" && method === "GET") {
    requirePerm(user, "users.manage");
    return clone(db.permissions);
  }
  if (pathname === "/users" && method === "GET") {
    requirePerm(user, "users.manage");
    const filterOrgId = search.get("orgId") ? Number(search.get("orgId")) : null;
    const canViewAll = user.role_code === "ADMIN" || user.permissions.includes("org.manage");
    const rows = db.users
      .filter((u) => !u.is_deleted && (!canViewAll ? u.org_id === user.org_id : (!filterOrgId || u.org_id === filterOrgId)))
      .sort((a, b) => b.id - a.id)
      .map((u) => enrichUser(db, u));
    return rows;
  }
  if (pathname === "/users" && method === "POST") {
    requirePerm(user, "users.manage");
    const uOrg = Number(body.org_id || body.orgId || orgId);
    const roleId = Number(body.role_id || body.roleId);
    const fullName = String(body.full_name || body.fullName || "").trim();
    const staffId = String(body.staff_id || body.staffId || "").trim();
    const password = String(body.password || "");
    if (!roleId || !fullName || !staffId || !password) {
      throw httpError(400, "Role, full name, staff ID, and password are required");
    }
    if (db.users.some((u) => !u.is_deleted && u.staff_id.toLowerCase() === staffId.toLowerCase())) {
      throw httpError(409, "Staff ID already exists");
    }
    const created = {
      id: nextId(db.users),
      org_id: uOrg,
      role_id: roleId,
      full_name: fullName,
      staff_id: staffId,
      mobile: body.mobile || null,
      branch: body.branch || "Main Hub",
      password,
      status: body.status === "Inactive" ? "Inactive" : "Active",
      created_at: nowIso(),
      created_by: user.staff_id,
      is_deleted: 0,
    };
    db.users.push(created);
    saveDb(db);
    return enrichUser(db, created);
  }
  if (/^\/users\/\d+$/.test(pathname) && method === "PUT") {
    requirePerm(user, "users.manage");
    const id = Number(pathname.split("/")[2]);
    const row = db.users.find((u) => u.id === id && !u.is_deleted);
    if (!row) throw httpError(404, "User not found");
    Object.assign(row, {
      org_id: Number(body.org_id || body.orgId || row.org_id),
      role_id: Number(body.role_id || body.roleId || row.role_id),
      full_name: String(body.full_name || body.fullName || row.full_name).trim(),
      staff_id: String(body.staff_id || body.staffId || row.staff_id).trim(),
      mobile: body.mobile ?? row.mobile,
      branch: body.branch ?? row.branch,
      status: body.status === "Inactive" ? "Inactive" : "Active",
      ...(body.password ? { password: String(body.password) } : {}),
    });
    saveDb(db);
    return enrichUser(db, row);
  }
  if (/^\/users\/\d+\/status$/.test(pathname) && method === "PATCH") {
    requirePerm(user, "users.manage");
    const id = Number(pathname.split("/")[2]);
    const row = db.users.find((u) => u.id === id && !u.is_deleted);
    if (!row) throw httpError(404, "User not found");
    row.status = body.status === "Inactive" ? "Inactive" : "Active";
    saveDb(db);
    return { id, status: row.status };
  }
  if (/^\/users\/\d+$/.test(pathname) && method === "DELETE") {
    requirePerm(user, "users.manage");
    const id = Number(pathname.split("/")[2]);
    if (id === user.id) throw httpError(400, "You cannot delete your own account");
    const row = db.users.find((u) => u.id === id && !u.is_deleted);
    if (!row) throw httpError(404, "User not found");
    row.is_deleted = 1;
    row.status = "Inactive";
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- LRs ----
  if (pathname === "/lrs" && method === "GET") {
    requirePerm(user, "lr.view");
    const st = search.get("status") || "";
    const bt = search.get("billingType") || "";
    const q = (search.get("search") || "").trim().toLowerCase();
    const rows = db.lrs
      .filter((l) => {
        if (l.org_id !== orgId || l.is_deleted) return false;
        if (st && st !== "All" && l.status !== st) return false;
        if (bt && bt !== "All" && l.billing_type !== bt) return false;
        if (q) {
          const hay = [l.lr_number, l.consigner_name, l.consignee_name, l.to_city, l.vehicle_number]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.lr_date).localeCompare(String(a.lr_date)) || b.id - a.id);
    return clone(rows);
  }
  if (pathname === "/lrs" && method === "POST") {
    requirePerm(user, "lr.create");
    const lrNum = String(body.lr_number || body.lrNumber || "").trim();
    if (!lrNum || !body.consigner_name || !body.from_city || !body.consignee_name || !body.to_city) {
      throw httpError(400, "LR number, consigner name, from city, consignee name, and to city are required");
    }
    if (db.lrs.some((l) => l.org_id === orgId && !l.is_deleted && l.lr_number === lrNum)) {
      throw httpError(409, "LR number already exists in this organisation");
    }
    const freight = Number(body.freight || 0);
    const hamali = Number(body.hamali || 0);
    const gstRate = Number(body.gst_rate ?? body.gstRate ?? 0);
    const subtotal = freight + hamali;
    const gstAmount = body.gst_amount !== undefined ? Number(body.gst_amount) : Number(((subtotal * gstRate) / 100).toFixed(2));
    const totalAmount = body.total_amount !== undefined ? Number(body.total_amount) : Number((subtotal + gstAmount).toFixed(2));
    const lr = {
      id: nextId(db.lrs),
      org_id: orgId,
      lr_number: lrNum,
      lr_date: body.lr_date || body.lrDate || todayIso(),
      consigner_id: body.consigner_id ?? body.consignerId ?? null,
      consigner_name: String(body.consigner_name).trim(),
      consigner_mobile: body.consigner_mobile || null,
      from_city: String(body.from_city).trim(),
      consignee_name: String(body.consignee_name).trim(),
      consignee_mobile: body.consignee_mobile || null,
      to_city: String(body.to_city).trim(),
      package_type: body.package_type || "Box",
      packages: Number(body.packages || 1),
      weight_kg: Number(body.weight_kg ?? 0),
      description: body.description || null,
      eway_bill_no: body.eway_bill_no || null,
      eway_bill_valid_upto: body.eway_bill_valid_upto || null,
      billing_type: body.billing_type || "To-Pay",
      freight,
      hamali,
      gst_rate: gstRate,
      gst_amount: gstAmount,
      total_amount: totalAmount,
      vehicle_number: body.vehicle_number ? String(body.vehicle_number).trim().toUpperCase() : null,
      agent_name: body.agent_name || null,
      status: body.status || "Booked",
      is_deleted: 0,
    };
    db.lrs.push(lr);
    saveDb(db);
    return clone(lr);
  }
  if (/^\/lrs\/\d+$/.test(pathname) && method === "PUT") {
    requirePerm(user, "lr.edit");
    const id = Number(pathname.split("/")[2]);
    const row = db.lrs.find((l) => l.id === id && l.org_id === orgId && !l.is_deleted);
    if (!row) throw httpError(404, "LR not found");
    const freight = Number(body.freight || 0);
    const hamali = Number(body.hamali || 0);
    const gstRate = Number(body.gst_rate ?? body.gstRate ?? 0);
    const subtotal = freight + hamali;
    const gstAmount = body.gst_amount !== undefined ? Number(body.gst_amount) : Number(((subtotal * gstRate) / 100).toFixed(2));
    const totalAmount = body.total_amount !== undefined ? Number(body.total_amount) : Number((subtotal + gstAmount).toFixed(2));
    Object.assign(row, {
      lr_number: String(body.lr_number || row.lr_number).trim(),
      lr_date: body.lr_date || row.lr_date,
      consigner_id: body.consigner_id ?? null,
      consigner_name: String(body.consigner_name || row.consigner_name).trim(),
      consigner_mobile: body.consigner_mobile || null,
      from_city: String(body.from_city || row.from_city).trim(),
      consignee_name: String(body.consignee_name || row.consignee_name).trim(),
      consignee_mobile: body.consignee_mobile || null,
      to_city: String(body.to_city || row.to_city).trim(),
      package_type: body.package_type || "Box",
      packages: Number(body.packages || 1),
      weight_kg: Number(body.weight_kg ?? 0),
      description: body.description || null,
      eway_bill_no: body.eway_bill_no || null,
      eway_bill_valid_upto: body.eway_bill_valid_upto || null,
      billing_type: body.billing_type || "To-Pay",
      freight,
      hamali,
      gst_rate: gstRate,
      gst_amount: gstAmount,
      total_amount: totalAmount,
      vehicle_number: body.vehicle_number ? String(body.vehicle_number).trim().toUpperCase() : null,
      agent_name: body.agent_name || null,
      status: body.status || row.status,
    });
    saveDb(db);
    return clone(row);
  }
  if (/^\/lrs\/\d+\/status$/.test(pathname) && method === "PATCH") {
    requirePerm(user, "lr.edit");
    const id = Number(pathname.split("/")[2]);
    const row = db.lrs.find((l) => l.id === id && l.org_id === orgId && !l.is_deleted);
    if (!row) throw httpError(404, "LR not found");
    row.status = body.status;
    saveDb(db);
    return { id, status: row.status };
  }
  if (/^\/lrs\/\d+$/.test(pathname) && method === "DELETE") {
    requirePerm(user, "lr.delete");
    const id = Number(pathname.split("/")[2]);
    const row = db.lrs.find((l) => l.id === id && l.org_id === orgId && !l.is_deleted);
    if (!row) throw httpError(404, "LR not found");
    row.is_deleted = 1;
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- Challans ----
  if (pathname === "/challans" && method === "GET") {
    requirePerm(user, "challan.view");
    return db.challans
      .filter((c) => c.org_id === orgId && !c.is_deleted)
      .sort((a, b) => String(b.challan_date).localeCompare(String(a.challan_date)) || b.id - a.id)
      .map((c) => buildChallanOut(db, c));
  }
  if (pathname === "/challans" && method === "POST") {
    requirePerm(user, "challan.create");
    const chNum = String(body.challan_number || body.challanNumber || "").trim();
    const vNum = String(body.vehicle_number || body.vehicleNumber || "").trim().toUpperCase();
    const lrIds = [...new Set((body.lr_ids || body.lrIds || []).map(Number).filter(Boolean))];
    if (!chNum || !vNum || !body.from_city || !body.to_city || lrIds.length === 0) {
      throw httpError(400, "Challan number, vehicle number, from/to cities, and at least one LR are required");
    }
    const hire = Number(body.hire || 0);
    const advance = Number(body.advance || 0);
    const balance = body.balance !== undefined ? Number(body.balance) : Math.max(0, hire - advance);
    const challan = {
      id: nextId(db.challans),
      org_id: orgId,
      challan_number: chNum,
      challan_date: body.challan_date || todayIso(),
      vehicle_number: vNum,
      driver_name: body.driver_name || null,
      owner_agent_name: body.owner_agent_name || null,
      from_city: String(body.from_city).trim(),
      to_city: String(body.to_city).trim(),
      via_cities: body.via_cities || null,
      remark: body.remark || null,
      hire,
      advance,
      balance,
      balance_status: balance <= 0 ? "Settled" : "Pending",
      payable_at: body.payable_at || body.from_city,
      status: "In Transit",
      is_deleted: 0,
    };
    db.challans.push(challan);
    let clId = nextId(db.challan_lrs);
    for (const lrId of lrIds) {
      db.challan_lrs.push({ id: clId++, challan_id: challan.id, lr_id: lrId, unload_status: "In Transit", unloaded_at: null, is_deleted: 0 });
      const lr = db.lrs.find((l) => l.id === lrId && l.org_id === orgId && !l.is_deleted);
      if (lr) {
        lr.status = "In Transit";
        lr.vehicle_number = vNum || lr.vehicle_number;
        if (body.owner_agent_name) lr.agent_name = body.owner_agent_name;
      }
    }
    saveDb(db);
    return buildChallanOut(db, challan);
  }
  if (/^\/challans\/\d+\/unload\/\d+$/.test(pathname) && method === "PATCH") {
    requirePerm(user, "challan.unload");
    const parts = pathname.split("/");
    const challanId = Number(parts[2]);
    const lrId = Number(parts[4]);
    const challan = db.challans.find((c) => c.id === challanId && c.org_id === orgId && !c.is_deleted);
    if (!challan) throw httpError(404, "Challan not found");
    const link = db.challan_lrs.find((cl) => cl.challan_id === challanId && cl.lr_id === lrId && !cl.is_deleted);
    if (!link) throw httpError(404, "LR is not mapped to this challan");
    link.unload_status = "Unloaded";
    link.unloaded_at = nowIso();
    const lr = db.lrs.find((l) => l.id === lrId && l.org_id === orgId && !l.is_deleted);
    if (lr) lr.status = "Delivered";
    const allLinks = db.challan_lrs.filter((cl) => cl.challan_id === challanId && !cl.is_deleted);
    const unloadedCount = allLinks.filter((cl) => cl.unload_status === "Unloaded").length;
    challan.status = unloadedCount >= allLinks.length ? "Completed" : unloadedCount > 0 ? "Partial Unload" : "In Transit";
    saveDb(db);
    return buildChallanOut(db, challan);
  }
  if (/^\/challans\/\d+\/unload-all$/.test(pathname) && method === "PATCH") {
    requirePerm(user, "challan.unload");
    const challanId = Number(pathname.split("/")[2]);
    const challan = db.challans.find((c) => c.id === challanId && c.org_id === orgId && !c.is_deleted);
    if (!challan) throw httpError(404, "Challan not found");
    for (const cl of db.challan_lrs.filter((x) => x.challan_id === challanId && !x.is_deleted)) {
      cl.unload_status = "Unloaded";
      cl.unloaded_at = nowIso();
      const lr = db.lrs.find((l) => l.id === cl.lr_id && l.org_id === orgId && !l.is_deleted);
      if (lr) lr.status = "Delivered";
    }
    challan.status = "Completed";
    saveDb(db);
    return buildChallanOut(db, challan);
  }
  if (/^\/challans\/\d+\/settle-balance$/.test(pathname) && method === "PATCH") {
    requirePerm(user, "challan.settle");
    const challanId = Number(pathname.split("/")[2]);
    const challan = db.challans.find((c) => c.id === challanId && c.org_id === orgId && !c.is_deleted);
    if (!challan) throw httpError(404, "Challan not found");
    challan.balance_status = body.balance_status || body.balanceStatus || "Settled";
    saveDb(db);
    return buildChallanOut(db, challan);
  }
  if (/^\/challans\/\d+$/.test(pathname) && method === "DELETE") {
    requirePerm(user, "challan.create");
    const challanId = Number(pathname.split("/")[2]);
    const challan = db.challans.find((c) => c.id === challanId && c.org_id === orgId && !c.is_deleted);
    if (!challan) throw httpError(404, "Challan not found");
    challan.is_deleted = 1;
    for (const cl of db.challan_lrs.filter((x) => x.challan_id === challanId && !x.is_deleted)) {
      cl.is_deleted = 1;
      const lr = db.lrs.find((l) => l.id === cl.lr_id && l.org_id === orgId && !l.is_deleted);
      if (lr && lr.status === "In Transit") lr.status = "Booked";
    }
    saveDb(db);
    return { deleted: true, id: challanId };
  }

  // ---- Bills ----
  if (pathname === "/bills" && method === "GET") {
    requirePerm(user, "billing.view");
    const orgBills = db.freight_bills
      .filter((b) => b.org_id === orgId && !b.is_deleted)
      .sort((a, b) => String(b.bill_date).localeCompare(String(a.bill_date)) || b.id - a.id)
      .map((b) => buildBillOut(db, b));
    const dailyMap = new Map();
    for (const l of db.lrs.filter((x) => x.org_id === orgId && !x.is_deleted)) {
      const k = String(l.lr_date).slice(0, 10);
      if (!dailyMap.has(k)) {
        dailyMap.set(k, { summary_date: k, lr_count: 0, total_packages: 0, total_weight_kg: 0, paid_amount: 0, topay_amount: 0, tbb_amount: 0, grand_total: 0 });
      }
      const d = dailyMap.get(k);
      d.lr_count += 1;
      d.total_packages += Number(l.packages || 0);
      d.total_weight_kg += Number(l.weight_kg || 0);
      if (l.billing_type === "Paid") d.paid_amount += Number(l.total_amount || 0);
      else if (l.billing_type === "To-Pay") d.topay_amount += Number(l.total_amount || 0);
      else if (l.billing_type === "TBB") d.tbb_amount += Number(l.total_amount || 0);
      d.grand_total += Number(l.total_amount || 0);
    }
    const dailySummary = Array.from(dailyMap.values()).sort((a, b) => b.summary_date.localeCompare(a.summary_date)).slice(0, 30);
    const totalBilled = orgBills.reduce((s, b) => s + Number(b.total_amount || 0), 0);
    const settledAmount = orgBills.filter((b) => b.payment_status === "Settled").reduce((s, b) => s + Number(b.total_amount || 0), 0);
    const pendingAmount = orgBills.filter((b) => b.payment_status === "Pending").reduce((s, b) => s + Number(b.total_amount || 0), 0);
    const cfg = db.app_settings.find((s) => s.org_id === orgId && !s.is_deleted) || { bill_prefix: "BILL/", next_bill_number: 1001 };
    return {
      bills: orgBills,
      dailySummary,
      tbbTotals: { bill_count: orgBills.length, total_billed: totalBilled, settled_amount: settledAmount, pending_amount: pendingAmount },
      nextBillPreview: `${cfg.bill_prefix}${cfg.next_bill_number}`,
    };
  }
  if (pathname === "/bills" && method === "POST") {
    requirePerm(user, "billing.create");
    const partyName = String(body.party_name || body.partyName || "").trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (!partyName || rawItems.length === 0) throw httpError(400, "Party name and at least one bill item are required");
    const cfg = db.app_settings.find((s) => s.org_id === orgId && !s.is_deleted);
    const prefix = cfg?.bill_prefix || "BILL/";
    const seq = Number(cfg?.next_bill_number || 1001);
    const billNumber = `${prefix}${seq}`;
    if (cfg) cfg.next_bill_number = seq + 1;
    const normItems = rawItems.map((it) => {
      const halting = Number(it.halting || 0);
      const hamali = Number(it.hamali || 0);
      const freight = Number(it.freight || 0);
      const rowTotal = it.row_total !== undefined ? Number(it.row_total) : Number((halting + hamali + freight).toFixed(2));
      return { lr_id: Number(it.lr_id || it.lrId), rfq_number: it.rfq_number || "", halting, hamali, freight, row_total: rowTotal };
    });
    const totalAmount = Number(normItems.reduce((s, i) => s + i.row_total, 0).toFixed(2));
    const bill = {
      id: nextId(db.freight_bills),
      org_id: orgId,
      bill_number: billNumber,
      bill_date: body.bill_date || todayIso(),
      consigner_id: body.consigner_id ?? null,
      party_name: partyName,
      party_address: body.party_address || null,
      party_gstin: body.party_gstin || null,
      remarks: body.remarks || null,
      payment_status: "Pending",
      settled_at: null,
      total_amount: totalAmount,
      is_deleted: 0,
    };
    db.freight_bills.push(bill);
    let fbiId = nextId(db.freight_bill_items);
    for (const item of normItems) {
      db.freight_bill_items.push({ id: fbiId++, bill_id: bill.id, ...item, is_deleted: 0 });
    }
    saveDb(db);
    return buildBillOut(db, bill);
  }
  if (/^\/bills\/\d+\/payment-status$/.test(pathname) && method === "PATCH") {
    requirePerm(user, "billing.settle");
    const billId = Number(pathname.split("/")[2]);
    const bill = db.freight_bills.find((b) => b.id === billId && b.org_id === orgId && !b.is_deleted);
    if (!bill) throw httpError(404, "Freight bill not found");
    bill.payment_status = body.payment_status || body.paymentStatus;
    bill.settled_at = bill.payment_status === "Settled" ? nowIso() : null;
    saveDb(db);
    return buildBillOut(db, bill);
  }
  if (/^\/bills\/\d+$/.test(pathname) && method === "DELETE") {
    requirePerm(user, "billing.create");
    const billId = Number(pathname.split("/")[2]);
    const bill = db.freight_bills.find((b) => b.id === billId && b.org_id === orgId && !b.is_deleted);
    if (!bill) throw httpError(404, "Freight bill not found");
    bill.is_deleted = 1;
    for (const fbi of db.freight_bill_items.filter((x) => x.bill_id === billId)) fbi.is_deleted = 1;
    saveDb(db);
    return { deleted: true, id: billId };
  }

  // ---- Vouchers ----
  if (pathname === "/vouchers" && method === "GET") {
    requirePerm(user, "voucher.view");
    const vouchers = db.vouchers
      .filter((v) => v.org_id === orgId && !v.is_deleted)
      .sort((a, b) => String(b.voucher_date).localeCompare(String(a.voucher_date)) || b.id - a.id)
      .map((v) => buildVoucherOut(db, v));
    const totalReceipts = vouchers.filter((v) => v.voucher_type === "Receipt").reduce((s, v) => s + Number(v.amount || 0), 0);
    const totalPayments = vouchers.filter((v) => v.voucher_type === "Payment").reduce((s, v) => s + Number(v.amount || 0), 0);
    const pendingChallans = db.challans.filter((c) => c.org_id === orgId && !c.is_deleted && c.balance_status === "Pending" && Number(c.balance || 0) > 0);
    const pendingBills = db.freight_bills.filter((b) => b.org_id === orgId && !b.is_deleted && b.payment_status === "Pending");
    const uncollectedToPayLrs = db.lrs.filter(
      (l) => l.org_id === orgId && !l.is_deleted && l.billing_type === "To-Pay" &&
        !db.vouchers.some((v) => v.lr_id === l.id && v.voucher_type === "Receipt" && !v.is_deleted)
    );
    const cfg = db.app_settings.find((s) => s.org_id === orgId && !s.is_deleted) || { voucher_prefix: "VCH/", next_voucher_number: 101 };
    return {
      vouchers,
      summary: { voucher_count: vouchers.length, total_receipts: totalReceipts, total_payments: totalPayments, net_cash: Number((totalReceipts - totalPayments).toFixed(2)) },
      pendingSuggestions: { pendingChallans: clone(pendingChallans), pendingBills: clone(pendingBills), uncollectedToPayLrs: clone(uncollectedToPayLrs) },
      nextVoucherPreview: `${cfg.voucher_prefix || "VCH/"}${cfg.next_voucher_number || 101}`,
    };
  }
  if (pathname === "/vouchers" && method === "POST") {
    requirePerm(user, "voucher.create");
    const vType = body.voucher_type || "Payment";
    const amount = Number(body.amount || 0);
    if (!body.category || !body.party_name || !Number.isFinite(amount) || amount <= 0) {
      throw httpError(400, "Category, party name, and positive amount are required");
    }
    const cfg = db.app_settings.find((s) => s.org_id === orgId && !s.is_deleted);
    const seq = Number(cfg?.next_voucher_number || 101);
    const vNumber = `${cfg?.voucher_prefix || "VCH/"}${seq}`;
    if (cfg) cfg.next_voucher_number = seq + 1;
    const v = {
      id: nextId(db.vouchers),
      org_id: orgId,
      voucher_number: vNumber,
      voucher_date: body.voucher_date || todayIso(),
      voucher_type: vType,
      category: String(body.category).trim(),
      payment_mode: String(body.payment_mode || "Cash").trim(),
      amount,
      party_name: String(body.party_name).trim(),
      vehicle_number: body.vehicle_number ? String(body.vehicle_number).trim().toUpperCase() : null,
      lr_id: body.lr_id ?? null,
      challan_id: body.challan_id ?? null,
      bill_id: body.bill_id ?? null,
      narration: body.narration || null,
      is_deleted: 0,
    };
    db.vouchers.push(v);
    if (v.challan_id && vType === "Payment") {
      const ch = db.challans.find((c) => c.id === Number(v.challan_id) && c.org_id === orgId && !c.is_deleted);
      if (ch) ch.balance_status = "Settled";
    }
    if (v.bill_id && vType === "Receipt") {
      const fb = db.freight_bills.find((b) => b.id === Number(v.bill_id) && b.org_id === orgId && !b.is_deleted);
      if (fb) {
        fb.payment_status = "Settled";
        fb.settled_at = nowIso();
      }
    }
    saveDb(db);
    return buildVoucherOut(db, v);
  }
  if (/^\/vouchers\/\d+$/.test(pathname) && method === "DELETE") {
    requirePerm(user, "voucher.delete");
    const id = Number(pathname.split("/")[2]);
    const v = db.vouchers.find((x) => x.id === id && x.org_id === orgId && !x.is_deleted);
    if (!v) throw httpError(404, "Voucher not found");
    v.is_deleted = 1;
    if (v.challan_id) {
      const ch = db.challans.find((c) => c.id === Number(v.challan_id) && c.org_id === orgId);
      if (ch) ch.balance_status = "Pending";
    }
    if (v.bill_id) {
      const fb = db.freight_bills.find((b) => b.id === Number(v.bill_id) && b.org_id === orgId);
      if (fb) {
        fb.payment_status = "Pending";
        fb.settled_at = null;
      }
    }
    saveDb(db);
    return { deleted: true, id };
  }

  // ---- Reports ----
  if (pathname === "/reports/lr" && method === "GET") {
    requirePerm(user, "reports.view");
    const fromDate = search.get("fromDate") || "";
    const toDate = search.get("toDate") || "";
    const st = search.get("status") || "";
    const bt = search.get("billingType") || "";
    const rows = db.lrs
      .filter((l) => l.org_id === orgId && !l.is_deleted && inDateRange(l.lr_date, fromDate, toDate) && (!st || st === "All" || l.status === st) && (!bt || bt === "All" || l.billing_type === bt))
      .sort((a, b) => String(b.lr_date).localeCompare(String(a.lr_date)) || b.id - a.id);
    const summary = rows.reduce(
      (acc, l) => ({
        lr_count: acc.lr_count + 1,
        total_packages: acc.total_packages + Number(l.packages || 0),
        total_weight_kg: acc.total_weight_kg + Number(l.weight_kg || 0),
        total_freight: acc.total_freight + Number(l.freight || 0),
        total_hamali: acc.total_hamali + Number(l.hamali || 0),
        total_gst: acc.total_gst + Number(l.gst_amount || 0),
        grand_total: acc.grand_total + Number(l.total_amount || 0),
      }),
      { lr_count: 0, total_packages: 0, total_weight_kg: 0, total_freight: 0, total_hamali: 0, total_gst: 0, grand_total: 0 }
    );
    return { rows: clone(rows), summary };
  }
  if (pathname === "/reports/challan" && method === "GET") {
    requirePerm(user, "reports.view");
    const fromDate = search.get("fromDate") || "";
    const toDate = search.get("toDate") || "";
    const st = search.get("status") || "";
    const bs = search.get("balanceStatus") || "";
    const rows = db.challans
      .filter((c) => c.org_id === orgId && !c.is_deleted && inDateRange(c.challan_date, fromDate, toDate) && (!st || st === "All" || c.status === st) && (!bs || bs === "All" || c.balance_status === bs))
      .map((c) => {
        const links = db.challan_lrs.filter((cl) => cl.challan_id === c.id && !cl.is_deleted);
        return { ...clone(c), lr_count: links.length, unloaded_count: links.filter((cl) => cl.unload_status === "Unloaded").length };
      })
      .sort((a, b) => String(b.challan_date).localeCompare(String(a.challan_date)) || b.id - a.id);
    const summary = rows.reduce(
      (acc, c) => ({
        challan_count: acc.challan_count + 1,
        total_hire: acc.total_hire + Number(c.hire || 0),
        total_advance: acc.total_advance + Number(c.advance || 0),
        total_balance: acc.total_balance + Number(c.balance || 0),
        pending_balance: acc.pending_balance + (c.balance_status === "Pending" ? Number(c.balance || 0) : 0),
      }),
      { challan_count: 0, total_hire: 0, total_advance: 0, total_balance: 0, pending_balance: 0 }
    );
    return { rows, summary };
  }
  if (pathname === "/reports/party" && method === "GET") {
    requirePerm(user, "reports.view");
    const fromDate = search.get("fromDate") || "";
    const toDate = search.get("toDate") || "";
    const partyMap = new Map();
    for (const l of db.lrs.filter((x) => x.org_id === orgId && !x.is_deleted && inDateRange(x.lr_date, fromDate, toDate))) {
      if (!partyMap.has(l.consigner_name)) {
        partyMap.set(l.consigner_name, { party_name: l.consigner_name, mobile: l.consigner_mobile || "", lr_count: 0, total_packages: 0, total_weight_kg: 0, paid_amount: 0, topay_amount: 0, tbb_amount: 0, total_freight_amount: 0, bill_count: 0, total_billed: 0, settled_amount: 0, pending_amount: 0 });
      }
      const p = partyMap.get(l.consigner_name);
      p.lr_count += 1;
      p.total_packages += Number(l.packages || 0);
      p.total_weight_kg += Number(l.weight_kg || 0);
      if (l.billing_type === "Paid") p.paid_amount += Number(l.total_amount || 0);
      else if (l.billing_type === "To-Pay") p.topay_amount += Number(l.total_amount || 0);
      else if (l.billing_type === "TBB") p.tbb_amount += Number(l.total_amount || 0);
      p.total_freight_amount += Number(l.total_amount || 0);
    }
    for (const b of db.freight_bills.filter((x) => x.org_id === orgId && !x.is_deleted && inDateRange(x.bill_date, fromDate, toDate))) {
      const p = partyMap.get(b.party_name);
      if (p) {
        p.bill_count += 1;
        p.total_billed += Number(b.total_amount || 0);
        if (b.payment_status === "Settled") p.settled_amount += Number(b.total_amount || 0);
        else p.pending_amount += Number(b.total_amount || 0);
      }
    }
    return { rows: Array.from(partyMap.values()).sort((a, b) => b.total_freight_amount - a.total_freight_amount) };
  }
  if (pathname === "/reports/vehicle" && method === "GET") {
    requirePerm(user, "reports.view");
    const fromDate = search.get("fromDate") || "";
    const toDate = search.get("toDate") || "";
    const vMap = new Map();
    for (const c of db.challans.filter((x) => x.org_id === orgId && !x.is_deleted && inDateRange(x.challan_date, fromDate, toDate))) {
      if (!vMap.has(c.vehicle_number)) {
        vMap.set(c.vehicle_number, { vehicle_number: c.vehicle_number, agent_name: c.owner_agent_name || "", trip_count: 0, lr_count: 0, total_hire: 0, total_advance: 0, total_balance: 0, pending_balance: 0 });
      }
      const v = vMap.get(c.vehicle_number);
      v.trip_count += 1;
      v.lr_count += db.challan_lrs.filter((cl) => cl.challan_id === c.id && !cl.is_deleted).length;
      v.total_hire += Number(c.hire || 0);
      v.total_advance += Number(c.advance || 0);
      v.total_balance += Number(c.balance || 0);
      if (c.balance_status === "Pending") v.pending_balance += Number(c.balance || 0);
    }
    return { rows: Array.from(vMap.values()).sort((a, b) => b.trip_count - a.trip_count || b.total_hire - a.total_hire) };
  }

  // ---- AI Assistant ----
  if (pathname === "/ai/status" && method === "GET") {
    return { geminiConfigured: false, mode: "local", model: "built-in" };
  }
  if (pathname === "/ai/chat" && method === "POST") {
    const message = String(body.message || "").trim();
    if (!message) throw httpError(400, "Message is required");
    return answerDemoAi(db, orgId, user, message);
  }

  throw httpError(404, `Demo endpoint not found: ${method} ${pathname}`);
}
