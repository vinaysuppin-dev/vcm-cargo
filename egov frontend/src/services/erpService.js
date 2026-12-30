import { handleDemoRequest, resetDemoDb } from "./demoStore.js";

const API_BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "easycargo_jwt_v1";
const ACTIVE_ORG_ID_KEY = "easycargo_active_org_id_v1";
const DEMO_MODE_KEY = "easycargo_demo_mode_v1";

let authExpiredHandler = null;
export function setAuthExpiredHandler(fn) {
  authExpiredHandler = typeof fn === "function" ? fn : null;
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredOrgId() {
  return localStorage.getItem(ACTIVE_ORG_ID_KEY) || "";
}

export function setStoredOrgId(orgId) {
  if (orgId) {
    localStorage.setItem(ACTIVE_ORG_ID_KEY, String(orgId));
  } else {
    localStorage.removeItem(ACTIVE_ORG_ID_KEY);
  }
}

export function clearAuthStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACTIVE_ORG_ID_KEY);
}

function isStaticDemoHost() {
  return (
    typeof window !== "undefined" &&
    window.location.hostname.endsWith("github.io") &&
    !import.meta.env.VITE_API_URL
  );
}

export function isDemoModeActive() {
  const token = getAuthToken();
  return (
    isStaticDemoHost() ||
    token.startsWith("demo-token-") ||
    (typeof sessionStorage !== "undefined" && sessionStorage.getItem(DEMO_MODE_KEY) === "1")
  );
}

export function resetDemoData() {
  return resetDemoDb();
}

export function parseGstPercent(gstRate) {
  const num = Number.parseFloat(String(gstRate ?? 0).replace("%", ""));
  return Number.isFinite(num) ? num : 0;
}

async function runDemoFallback(path, options, token, orgId) {
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(DEMO_MODE_KEY, "1");
  }
  try {
    return await handleDemoRequest(path, options, { token, orgId });
  } catch (err) {
    if (err.status === 401 && token && !path.startsWith("/auth/login")) {
      clearAuthStorage();
      authExpiredHandler?.();
    }
    throw err;
  }
}

async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const orgId = getStoredOrgId();

  if (isDemoModeActive()) {
    return runDemoFallback(path, options, token, orgId);
  }

  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(orgId ? { "x-org-id": orgId } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (networkErr) {
    if (!import.meta.env.VITE_API_URL) {
      return runDemoFallback(path, options, token, orgId);
    }
    throw networkErr;
  }

  const text = await response.text();
  let data = null;
  let parsedJson = false;
  try {
    data = text ? JSON.parse(text) : null;
    parsedJson = true;
  } catch {
    data = { error: text };
  }

  if (!import.meta.env.VITE_API_URL && (!parsedJson || response.status === 404 || response.status === 405 || response.status >= 502)) {
    return runDemoFallback(path, options, token, orgId);
  }

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/auth/login")) {
      clearAuthStorage();
      authExpiredHandler?.();
    }
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}

// ---------------------------------------------------------------------------
// Mappers: MySQL snake_case <-> Frontend camelCase
// ---------------------------------------------------------------------------
function mapOrganisation(row) {
  if (!row) return null;
  return {
    id: row.id,
    orgName: row.org_name,
    shortCode: row.short_code,
    logoDataUrl: row.logo_data_url || "",
    address: row.address || "",
    gstin: row.gstin || "",
    panNo: row.pan_no || "",
    mobile: row.mobile || "",
    email: row.email || "",
    jurisdiction: row.jurisdiction || "",
    accountName: row.account_name || "",
    bankName: row.bank_name || "",
    bankAddress: row.bank_address || "",
    ifscCode: row.ifsc_code || "",
    accountNo: row.account_no || "",
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

function mapAppConfig(row) {
  if (!row) return null;
  const gstNum = Number(row.gst_rate ?? 0);
  return {
    id: row.id,
    orgId: row.org_id,
    appCode: row.app_code || "",
    lrPrefix: row.lr_prefix || "",
    nextLrNumber: String(row.next_lr_number ?? 1001),
    billPrefix: row.bill_prefix || "",
    nextBillNumber: String(row.next_bill_number ?? 1001),
    voucherPrefix: row.voucher_prefix || "VCH/",
    nextVoucherNumber: String(row.next_voucher_number ?? 101),
    defaultBilling: row.default_billing || "",
    gstRate: `${gstNum}%`,
    gstRateNumber: gstNum,
    enableQr: Boolean(row.enable_qr),
    enableWhatsapp: Boolean(row.enable_whatsapp),
  };
}

function mapAppCode(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    category: row.category,
    code: row.code,
    label: row.label,
    extraValue: row.extra_value || "",
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
  };
}

function mapAppModule(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    code: row.code,
    name: row.name,
    category: row.category,
    route: row.route,
    status: row.status,
  };
}

function mapAgent(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    agentName: row.agent_name,
    contactPerson: row.contact_person || "",
    mobile: row.mobile || "",
    city: row.city || "",
    vehicleNumber: row.vehicle_number || "",
    address: row.address || "",
  };
}

function mapVehicle(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    vehicleNumber: row.vehicle_number,
    agentId: row.agent_id || "",
    agentName: row.agent_name || "",
    ownership: row.ownership || "",
    capacity: row.capacity || "",
    driverName: row.driver_name || "",
    driverPhone: row.driver_phone || "",
  };
}

function mapConsigner(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    name: row.name,
    mobile: row.mobile || "",
    billingType: row.billing_type || "",
    gstin: row.gstin || "",
    city: row.city || "",
    address: row.address || "",
    status: row.status || "Active",
  };
}

function mapUser(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    orgName: row.org_name || "",
    shortCode: row.short_code || "",
    roleId: row.role_id,
    roleCode: row.role_code || "",
    role: row.role_name || row.role_code || "",
    fullName: row.full_name,
    staffId: row.staff_id,
    mobile: row.mobile || "",
    branch: row.branch || "",
    status: row.status || "Active",
    permissions: row.permissions || [],
  };
}

function mapLr(row) {
  const gstNum = Number(row.gst_rate ?? 0);
  return {
    id: row.id,
    orgId: row.org_id,
    lrNumber: row.lr_number,
    date: String(row.lr_date || "").slice(0, 10),
    consignerId: row.consigner_id || "",
    consignerName: row.consigner_name,
    consignerMobile: row.consigner_mobile || "",
    fromCity: row.from_city,
    consigneeName: row.consignee_name,
    consigneeMobile: row.consignee_mobile || "",
    toCity: row.to_city,
    packageType: row.package_type || "",
    packages: Number(row.packages ?? 0),
    weightKg: Number(row.weight_kg ?? 0),
    description: row.description || "",
    ewayBillNumber: row.eway_bill_no || "",
    ewayBillValidUpto: row.eway_bill_valid_upto ? String(row.eway_bill_valid_upto).slice(0, 10) : "",
    billingType: row.billing_type || "",
    freight: Number(row.freight ?? 0),
    hamali: Number(row.hamali ?? 0),
    gstRate: `${gstNum}%`,
    gstAmount: Number(row.gst_amount ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    vehicleNumber: row.vehicle_number || "",
    agentName: row.agent_name || "",
    status: row.status || "",
  };
}

function mapChallan(row) {
  const mappedLrs = Array.isArray(row.lrs) ? row.lrs : [];
  const totalPackages = mappedLrs.reduce((sum, item) => sum + Number(item.packages || 0), 0);
  const totalFreight = mappedLrs.reduce((sum, item) => sum + Number(item.total_amount || 0), 0);
  return {
    id: row.id,
    orgId: row.org_id,
    manifestNumber: row.challan_number,
    date: String(row.challan_date || "").slice(0, 10),
    vehicleNumber: row.vehicle_number,
    driverName: row.driver_name || "",
    ownerAgentName: row.owner_agent_name || "",
    fromCity: row.from_city,
    toCity: row.to_city,
    viaCities: row.via_cities || "",
    remark: row.remark || "",
    hire: Number(row.hire ?? 0),
    advance: Number(row.advance ?? 0),
    balance: Number(row.balance ?? 0),
    balanceStatus: row.balance_status || "Pending",
    payableAt: row.payable_at || "",
    status: row.status || "In Transit",
    lrNumbers: mappedLrs.map((l) => l.lr_number),
    lrs: mappedLrs.map((l) => ({
      lrId: l.lr_id,
      lrNumber: l.lr_number,
      date: String(l.lr_date || "").slice(0, 10),
      consignerName: l.consigner_name,
      consigneeName: l.consignee_name,
      fromCity: l.from_city,
      toCity: l.to_city,
      packageType: l.package_type,
      packages: Number(l.packages || 0),
      weightKg: Number(l.weight_kg || 0),
      description: l.description || "",
      billingType: l.billing_type || "",
      totalAmount: Number(l.total_amount || 0),
      lrStatus: l.lr_status,
      unloadStatus: l.unload_status,
      unloadedAt: l.unloaded_at,
    })),
    totalPackages,
    totalFreight,
  };
}

function mapBill(row) {
  const items = Array.isArray(row.items) ? row.items : [];
  return {
    id: row.id,
    orgId: row.org_id,
    billNumber: row.bill_number,
    billDate: String(row.bill_date || "").slice(0, 10),
    consignerId: row.consigner_id || "",
    partyName: row.party_name,
    partyAddress: row.party_address || "",
    partyGstin: row.party_gstin || "",
    remarks: row.remarks || "",
    paymentStatus: row.payment_status || "Pending",
    settledAt: row.settled_at,
    totalAmount: Number(row.total_amount ?? 0),
    items: items.map((item) => ({
      id: item.id,
      lrId: item.lr_id,
      lrNumber: item.lr_number,
      lrDate: String(item.lr_date || "").slice(0, 10),
      packages: Number(item.packages || 0),
      fromCity: item.from_city,
      toCity: item.to_city,
      vehicleNumber: item.vehicle_number || "",
      weightKg: Number(item.weight_kg || 0),
      rfqNumber: item.rfq_number || "",
      halting: Number(item.halting || 0),
      hamali: Number(item.hamali || 0),
      freight: Number(item.freight || 0),
      rowTotal: Number(item.row_total || 0),
    })),
  };
}

function mapVoucher(row) {
  return {
    id: row.id,
    orgId: row.org_id,
    voucherNumber: row.voucher_number,
    date: String(row.voucher_date || "").slice(0, 10),
    voucherType: row.voucher_type || "Payment",
    category: row.category || "",
    paymentMode: row.payment_mode || "Cash",
    amount: Number(row.amount ?? 0),
    partyName: row.party_name || "",
    vehicleNumber: row.vehicle_number || "",
    lrId: row.lr_id || null,
    lrNumber: row.lr_number || "",
    challanId: row.challan_id || null,
    challanNumber: row.challan_number || "",
    billId: row.bill_id || null,
    billNumber: row.bill_number || "",
    narration: row.narration || "",
  };
}

export function groupAppCodes(codes = []) {
  const grouped = {};
  for (const item of codes) {
    if (!item.isActive) continue;
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  }
  return grouped;
}

export const erpService = {
  auth: {
    getBranding: async (shortCode = "") => {
      const q = shortCode ? `?shortCode=${encodeURIComponent(shortCode)}` : "";
      const data = await apiRequest(`/auth/branding${q}`);
      return mapOrganisation(data);
    },
    login: async (staffId, password) => {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { staffId, password },
      });
      setAuthToken(data.token);
      if (data.user?.org_id) {
        setStoredOrgId(data.user.org_id);
      }
      return {
        token: data.token,
        user: mapUser(data.user),
        organisation: mapOrganisation(data.organisation),
      };
    },
    me: async () => {
      const data = await apiRequest("/auth/me");
      return {
        user: mapUser(data.user),
        organisation: mapOrganisation(data.organisation),
      };
    },
    logout: () => {
      clearAuthStorage();
    },
  },

  organisations: {
    list: async () => {
      const rows = await apiRequest("/organisations");
      return rows.map(mapOrganisation);
    },
    get: async (id) => mapOrganisation(await apiRequest(`/organisations/${id}`)),
    create: async (org) =>
      mapOrganisation(
        await apiRequest("/organisations", {
          method: "POST",
          body: org,
        })
      ),
    update: async (id, org) =>
      mapOrganisation(
        await apiRequest(`/organisations/${id}`, {
          method: "PUT",
          body: org,
        })
      ),
    remove: async (id) => apiRequest(`/organisations/${id}`, { method: "DELETE" }),
  },

  appConfig: {
    get: async () => mapAppConfig(await apiRequest("/masters/app-settings")),
    save: async (cfg) =>
      mapAppConfig(
        await apiRequest("/masters/app-settings", {
          method: "PUT",
          body: {
            app_code: cfg.appCode,
            lr_prefix: cfg.lrPrefix,
            next_lr_number: Number(cfg.nextLrNumber),
            bill_prefix: cfg.billPrefix,
            next_bill_number: Number(cfg.nextBillNumber),
            voucher_prefix: cfg.voucherPrefix,
            next_voucher_number: Number(cfg.nextVoucherNumber),
            default_billing: cfg.defaultBilling,
            gst_rate: parseGstPercent(cfg.gstRate),
            enable_qr: cfg.enableQr,
            enable_whatsapp: cfg.enableWhatsapp,
          },
        })
      ),
  },

  appCodes: {
    list: async (category = "") => {
      const q = category ? `?category=${encodeURIComponent(category)}` : "";
      const rows = await apiRequest(`/masters/app-codes${q}`);
      return rows.map(mapAppCode);
    },
    create: async (item) =>
      mapAppCode(
        await apiRequest("/masters/app-codes", {
          method: "POST",
          body: {
            category: item.category,
            code: item.code,
            label: item.label,
            extra_value: item.extraValue || null,
            sort_order: Number(item.sortOrder || 0),
            is_active: item.isActive ?? true,
          },
        })
      ),
    update: async (id, item) =>
      mapAppCode(
        await apiRequest(`/masters/app-codes/${id}`, {
          method: "PUT",
          body: {
            category: item.category,
            code: item.code,
            label: item.label,
            extra_value: item.extraValue || null,
            sort_order: Number(item.sortOrder || 0),
            is_active: item.isActive ?? true,
          },
        })
      ),
    remove: async (id) => apiRequest(`/masters/app-codes/${id}`, { method: "DELETE" }),
  },

  appModules: {
    list: async () => (await apiRequest("/masters/app-modules")).map(mapAppModule),
    create: async (mod) =>
      mapAppModule(
        await apiRequest("/masters/app-modules", {
          method: "POST",
          body: mod,
        })
      ),
    update: async (id, mod) =>
      mapAppModule(
        await apiRequest(`/masters/app-modules/${id}`, {
          method: "PUT",
          body: mod,
        })
      ),
    remove: async (id) => apiRequest(`/masters/app-modules/${id}`, { method: "DELETE" }),
  },

  vehicles: {
    list: async () => (await apiRequest("/masters/vehicles")).map(mapVehicle),
    create: async (v) =>
      mapVehicle(
        await apiRequest("/masters/vehicles", {
          method: "POST",
          body: {
            vehicle_number: v.vehicleNumber,
            agent_id: v.agentId || null,
            agent_name: v.agentName || null,
            ownership: v.ownership,
            capacity: v.capacity || null,
            driver_name: v.driverName || null,
            driver_phone: v.driverPhone || null,
          },
        })
      ),
    update: async (id, v) =>
      mapVehicle(
        await apiRequest(`/masters/vehicles/${id}`, {
          method: "PUT",
          body: {
            vehicle_number: v.vehicleNumber,
            agent_id: v.agentId || null,
            agent_name: v.agentName || null,
            ownership: v.ownership,
            capacity: v.capacity || null,
            driver_name: v.driverName || null,
            driver_phone: v.driverPhone || null,
          },
        })
      ),
    remove: async (id) => apiRequest(`/masters/vehicles/${id}`, { method: "DELETE" }),
  },

  agents: {
    list: async () => (await apiRequest("/masters/agents")).map(mapAgent),
    create: async (a) =>
      mapAgent(
        await apiRequest("/masters/agents", {
          method: "POST",
          body: {
            agent_name: a.agentName,
            contact_person: a.contactPerson || null,
            mobile: a.mobile,
            city: a.city || null,
            vehicle_number: a.vehicleNumber || null,
            address: a.address || null,
          },
        })
      ),
    update: async (id, a) =>
      mapAgent(
        await apiRequest(`/masters/agents/${id}`, {
          method: "PUT",
          body: {
            agent_name: a.agentName,
            contact_person: a.contactPerson || null,
            mobile: a.mobile,
            city: a.city || null,
            vehicle_number: a.vehicleNumber || null,
            address: a.address || null,
          },
        })
      ),
    remove: async (id) => apiRequest(`/masters/agents/${id}`, { method: "DELETE" }),
  },

  consigners: {
    list: async () => (await apiRequest("/masters/consigners")).map(mapConsigner),
    create: async (c) =>
      mapConsigner(
        await apiRequest("/masters/consigners", {
          method: "POST",
          body: {
            name: c.name,
            mobile: c.mobile,
            billing_type: c.billingType,
            gstin: c.gstin || null,
            city: c.city || null,
            address: c.address || null,
            status: c.status || "Active",
          },
        })
      ),
    update: async (id, c) =>
      mapConsigner(
        await apiRequest(`/masters/consigners/${id}`, {
          method: "PUT",
          body: {
            name: c.name,
            mobile: c.mobile,
            billing_type: c.billingType,
            gstin: c.gstin || null,
            city: c.city || null,
            address: c.address || null,
            status: c.status || "Active",
          },
        })
      ),
    remove: async (id) => apiRequest(`/masters/consigners/${id}`, { method: "DELETE" }),
  },

  users: {
    roles: async () => apiRequest("/users/roles"),
    permissions: async () => apiRequest("/users/permissions"),
    list: async (orgId = "") => {
      const q = orgId ? `?orgId=${encodeURIComponent(orgId)}` : "";
      return (await apiRequest(`/users${q}`)).map(mapUser);
    },
    create: async (u) =>
      mapUser(
        await apiRequest("/users", {
          method: "POST",
          body: {
            org_id: u.orgId,
            role_id: u.roleId,
            full_name: u.fullName,
            staff_id: u.staffId,
            mobile: u.mobile,
            branch: u.branch,
            password: u.password,
            status: u.status,
          },
        })
      ),
    update: async (id, u) =>
      mapUser(
        await apiRequest(`/users/${id}`, {
          method: "PUT",
          body: {
            org_id: u.orgId,
            role_id: u.roleId,
            full_name: u.fullName,
            staff_id: u.staffId,
            mobile: u.mobile,
            branch: u.branch,
            ...(u.password ? { password: u.password } : {}),
            status: u.status,
          },
        })
      ),
    setStatus: async (id, status) =>
      apiRequest(`/users/${id}/status`, {
        method: "PATCH",
        body: { status },
      }),
    remove: async (id) => apiRequest(`/users/${id}`, { method: "DELETE" }),
  },

  lrs: {
    list: async (filters = {}) => {
      const params = new URLSearchParams();
      if (filters.status) params.set("status", filters.status);
      if (filters.billingType) params.set("billingType", filters.billingType);
      if (filters.search) params.set("search", filters.search);
      const q = params.toString() ? `?${params.toString()}` : "";
      return (await apiRequest(`/lrs${q}`)).map(mapLr);
    },
    create: async (lr) =>
      mapLr(
        await apiRequest("/lrs", {
          method: "POST",
          body: {
            lr_number: lr.lrNumber,
            lr_date: lr.date,
            consigner_id: lr.consignerId || null,
            consigner_name: lr.consignerName,
            consigner_mobile: lr.consignerMobile,
            from_city: lr.fromCity,
            consignee_name: lr.consigneeName,
            consignee_mobile: lr.consigneeMobile,
            to_city: lr.toCity,
            package_type: lr.packageType,
            packages: Number(lr.packages || 1),
            weight_kg: Number(lr.weightKg || 0),
            description: lr.description || null,
            eway_bill_no: lr.ewayBillNumber || null,
            eway_bill_valid_upto: lr.ewayBillValidUpto || null,
            billing_type: lr.billingType,
            freight: Number(lr.freight || 0),
            hamali: Number(lr.hamali || 0),
            gst_rate: parseGstPercent(lr.gstRate),
            gst_amount: Number(lr.gstAmount || 0),
            total_amount: Number(lr.totalAmount || 0),
            vehicle_number: lr.vehicleNumber || null,
            agent_name: lr.agentName || null,
            status: lr.status || "Booked",
          },
        })
      ),
    update: async (id, lr) =>
      mapLr(
        await apiRequest(`/lrs/${id}`, {
          method: "PUT",
          body: {
            lr_number: lr.lrNumber,
            lr_date: lr.date,
            consigner_id: lr.consignerId || null,
            consigner_name: lr.consignerName,
            consigner_mobile: lr.consignerMobile,
            from_city: lr.fromCity,
            consignee_name: lr.consigneeName,
            consignee_mobile: lr.consigneeMobile,
            to_city: lr.toCity,
            package_type: lr.packageType,
            packages: Number(lr.packages || 1),
            weight_kg: Number(lr.weightKg || 0),
            description: lr.description || null,
            eway_bill_no: lr.ewayBillNumber || null,
            eway_bill_valid_upto: lr.ewayBillValidUpto || null,
            billing_type: lr.billingType,
            freight: Number(lr.freight || 0),
            hamali: Number(lr.hamali || 0),
            gst_rate: parseGstPercent(lr.gstRate),
            gst_amount: Number(lr.gstAmount || 0),
            total_amount: Number(lr.totalAmount || 0),
            vehicle_number: lr.vehicleNumber || null,
            agent_name: lr.agentName || null,
            status: lr.status || "Booked",
          },
        })
      ),
    setStatus: async (id, status) =>
      apiRequest(`/lrs/${id}/status`, { method: "PATCH", body: { status } }),
    remove: async (id) => apiRequest(`/lrs/${id}`, { method: "DELETE" }),
  },

  challans: {
    list: async () => (await apiRequest("/challans")).map(mapChallan),
    create: async (c) =>
      mapChallan(
        await apiRequest("/challans", {
          method: "POST",
          body: {
            challan_number: c.manifestNumber,
            challan_date: c.date,
            vehicle_number: c.vehicleNumber,
            driver_name: c.driverName || null,
            owner_agent_name: c.ownerAgentName || null,
            from_city: c.fromCity,
            to_city: c.toCity,
            via_cities: c.viaCities || null,
            remark: c.remark || null,
            hire: Number(c.hire || 0),
            advance: Number(c.advance || 0),
            balance: Number(c.balance ?? Math.max(0, Number(c.hire || 0) - Number(c.advance || 0))),
            payable_at: c.payableAt || c.fromCity,
            lr_ids: c.lrIds,
          },
        })
      ),
    unloadLr: async (challanId, lrId) =>
      mapChallan(
        await apiRequest(`/challans/${challanId}/unload/${lrId}`, {
          method: "PATCH",
        })
      ),
    unloadAll: async (challanId) =>
      mapChallan(
        await apiRequest(`/challans/${challanId}/unload-all`, {
          method: "PATCH",
        })
      ),
    settleBalance: async (challanId, balanceStatus = "Settled") =>
      mapChallan(
        await apiRequest(`/challans/${challanId}/settle-balance`, {
          method: "PATCH",
          body: { balance_status: balanceStatus },
        })
      ),
    remove: async (id) => apiRequest(`/challans/${id}`, { method: "DELETE" }),
  },

  bills: {
    list: async () => {
      const data = await apiRequest("/bills");
      return {
        bills: (data.bills || []).map(mapBill),
        dailySummary: data.dailySummary || [],
        tbbTotals: data.tbbTotals || { bill_count: 0, total_billed: 0, settled_amount: 0, pending_amount: 0 },
        nextBillPreview: data.nextBillPreview || "",
      };
    },
    create: async (bill) =>
      mapBill(
        await apiRequest("/bills", {
          method: "POST",
          body: {
            bill_date: bill.billDate,
            consigner_id: bill.consignerId || null,
            party_name: bill.partyName,
            party_address: bill.partyAddress || null,
            party_gstin: bill.partyGstin || null,
            remarks: bill.remarks || null,
            items: (bill.items || []).map((item) => ({
              lr_id: item.lrId,
              rfq_number: item.rfqNumber || "",
              halting: Number(item.halting || 0),
              hamali: Number(item.hamali || 0),
              freight: Number(item.freight || 0),
              row_total: Number(item.rowTotal || 0),
            })),
          },
        })
      ),
    setPaymentStatus: async (id, paymentStatus) =>
      mapBill(
        await apiRequest(`/bills/${id}/payment-status`, {
          method: "PATCH",
          body: { payment_status: paymentStatus },
        })
      ),
    remove: async (id) => apiRequest(`/bills/${id}`, { method: "DELETE" }),
  },

  vouchers: {
    list: async () => {
      const data = await apiRequest("/vouchers");
      return {
        vouchers: (data.vouchers || []).map(mapVoucher),
        summary: data.summary || {
          voucher_count: 0,
          total_receipts: 0,
          total_payments: 0,
          net_cash: 0,
        },
        pendingSuggestions: {
          pendingChallans: data.pendingSuggestions?.pendingChallans || [],
          pendingBills: data.pendingSuggestions?.pendingBills || [],
          uncollectedToPayLrs: data.pendingSuggestions?.uncollectedToPayLrs || [],
        },
        nextVoucherPreview: data.nextVoucherPreview || "",
      };
    },
    create: async (v) =>
      mapVoucher(
        await apiRequest("/vouchers", {
          method: "POST",
          body: {
            voucher_date: v.date,
            voucher_type: v.voucherType,
            category: v.category,
            payment_mode: v.paymentMode,
            amount: Number(v.amount || 0),
            party_name: v.partyName,
            vehicle_number: v.vehicleNumber || null,
            lr_id: v.lrId || null,
            challan_id: v.challanId || null,
            bill_id: v.billId || null,
            narration: v.narration || null,
          },
        })
      ),
    remove: async (id) => apiRequest(`/vouchers/${id}`, { method: "DELETE" }),
  },

  reports: {
    lr: async (filters = {}) => {
      const params = new URLSearchParams(filters);
      return apiRequest(`/reports/lr?${params.toString()}`);
    },
    challan: async (filters = {}) => {
      const params = new URLSearchParams(filters);
      return apiRequest(`/reports/challan?${params.toString()}`);
    },
    party: async (filters = {}) => {
      const params = new URLSearchParams(filters);
      return apiRequest(`/reports/party?${params.toString()}`);
    },
    vehicle: async (filters = {}) => {
      const params = new URLSearchParams(filters);
      return apiRequest(`/reports/vehicle?${params.toString()}`);
    },
  },

  ai: {
    status: async () => apiRequest("/ai/status"),
    chat: async (message) =>
      apiRequest("/ai/chat", {
        method: "POST",
        body: { message },
      }),
  },
};
