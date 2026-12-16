import pool from '../config/db.js';

function hasPermission(user, perm) {
  if (!user) return false;
  if (user.role_code === 'ADMIN') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(perm);
}

function execNavigateScreen(user, args = {}) {
  const SCREEN_MAP = {
    home: { label: 'Dashboard', perm: null },
    track: { label: 'Track Parcel', perm: 'lr.view' },
    lr: { label: 'LR Booking', perm: 'lr.view' },
    dispatch: { label: 'Challan & Dispatch', perm: 'challan.view' },
    billing: { label: 'Billing & CSV', perm: 'billing.view' },
    vouchers: { label: 'Vouchers & Cashbook', perm: 'voucher.view' },
    reports: { label: 'Reports', perm: 'reports.view' },
    master: { label: 'MasterHub', perm: 'master.view' },
    users: { label: 'Users & Profile', perm: 'users.manage' },
  };
  const page = String(args.page || '').toLowerCase();
  const meta = SCREEN_MAP[page];
  if (!meta) return { error: `Unknown screen "${page}".` };
  if (meta.perm && !hasPermission(user, meta.perm)) {
    return { error: `You do not have permission (${meta.perm}) to open ${meta.label}.` };
  }
  return {
    action: {
      type: 'navigate',
      page,
      label: `Open ${meta.label}`,
      autoNavigate: true,
    },
    screenLabel: meta.label,
  };
}

function formatInr(num) {
  return `₹${Number(num || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

async function execTrackLr(user, orgId, args = {}) {
  if (!hasPermission(user, 'lr.view')) {
    return { error: 'You do not have permission (lr.view) to view LRs.' };
  }
  const lrNo = String(args.lrNumber || '').trim();
  if (lrNo) {
    const [rows] = await pool.query(
      `SELECT lr_number, lr_date, consigner_name, consignee_name, from_city, to_city,
              package_type, packages, weight_kg, billing_type, total_amount,
              vehicle_number, agent_name, status
       FROM lrs
       WHERE org_id = ? AND is_deleted = 0 AND LOWER(lr_number) LIKE LOWER(?)
       ORDER BY id DESC LIMIT 5`,
      [orgId, `%${lrNo}%`]
    );
    return { matches: rows };
  }

  const [recent] = await pool.query(
    `SELECT lr_number, lr_date, consigner_name, to_city, billing_type, total_amount, vehicle_number, status
     FROM lrs WHERE org_id = ? AND is_deleted = 0 ORDER BY id DESC LIMIT 5`,
    [orgId]
  );
  return { recent };
}

async function execPendingChallans(user, orgId) {
  if (!hasPermission(user, 'challan.view') && !hasPermission(user, 'voucher.view')) {
    return { error: 'You do not have permission to view Challan balances.' };
  }
  const [rows] = await pool.query(
    `SELECT id, challan_number, challan_date, vehicle_number, owner_agent_name, driver_name,
            from_city, to_city, hire, advance, balance, status
     FROM challans
     WHERE org_id = ? AND is_deleted = 0 AND balance_status = 'Pending' AND balance > 0
     ORDER BY challan_date DESC, id DESC LIMIT 10`,
    [orgId]
  );
  const totalBalance = rows.reduce((s, r) => s + Number(r.balance || 0), 0);
  return { pendingChallans: rows, totalBalance };
}

async function execPendingBills(user, orgId, args = {}) {
  if (!hasPermission(user, 'billing.view') && !hasPermission(user, 'voucher.view')) {
    return { error: 'You do not have permission to view Freight Bills.' };
  }
  const party = String(args.partyName || '').trim();
  const sql = party
    ? `SELECT id, bill_number, bill_date, party_name, total_amount
       FROM freight_bills
       WHERE org_id = ? AND is_deleted = 0 AND payment_status = 'Pending' AND LOWER(party_name) LIKE LOWER(?)
       ORDER BY bill_date DESC, id DESC LIMIT 10`
    : `SELECT id, bill_number, bill_date, party_name, total_amount
       FROM freight_bills
       WHERE org_id = ? AND is_deleted = 0 AND payment_status = 'Pending'
       ORDER BY bill_date DESC, id DESC LIMIT 10`;
  const params = party ? [orgId, `%${party}%`] : [orgId];
  const [rows] = await pool.query(sql, params);
  const totalDue = rows.reduce((s, r) => s + Number(r.total_amount || 0), 0);
  return { pendingBills: rows, totalDue };
}

async function execDailySummary(user, orgId) {
  const result = {};
  if (hasPermission(user, 'lr.view')) {
    const [lrStats] = await pool.query(
      `SELECT COUNT(*) AS total_lrs,
              SUM(CASE WHEN status = 'Booked' THEN 1 ELSE 0 END) AS booked,
              SUM(CASE WHEN status = 'In Transit' THEN 1 ELSE 0 END) AS in_transit,
              SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS delivered,
              COALESCE(SUM(total_amount), 0) AS total_freight,
              COALESCE(SUM(CASE WHEN lr_date = CURDATE() THEN total_amount ELSE 0 END), 0) AS today_freight,
              SUM(CASE WHEN lr_date = CURDATE() THEN 1 ELSE 0 END) AS today_lrs
       FROM lrs WHERE org_id = ? AND is_deleted = 0`,
      [orgId]
    );
    result.lrStats = lrStats[0];
  }
  if (hasPermission(user, 'voucher.view')) {
    const [cashStats] = await pool.query(
      `SELECT COALESCE(SUM(CASE WHEN voucher_type = 'Receipt' THEN amount ELSE 0 END), 0) AS receipts,
              COALESCE(SUM(CASE WHEN voucher_type = 'Payment' THEN amount ELSE 0 END), 0) AS payments
       FROM vouchers WHERE org_id = ? AND is_deleted = 0`,
      [orgId]
    );
    result.cashbook = {
      receipts: Number(cashStats[0]?.receipts || 0),
      payments: Number(cashStats[0]?.payments || 0),
      net: Number(cashStats[0]?.receipts || 0) - Number(cashStats[0]?.payments || 0),
    };
  }
  return result;
}

async function execLookupMaster(user, orgId, args = {}) {
  if (!hasPermission(user, 'master.view')) {
    return { error: 'You do not have permission (master.view) to search masters.' };
  }
  const q = `%${String(args.query || '').trim()}%`;
  const [vehicles] = await pool.query(
    `SELECT vehicle_number, agent_name, ownership, driver_name, driver_phone
     FROM vehicles
     WHERE org_id = ? AND is_deleted = 0 AND (vehicle_number LIKE ? OR agent_name LIKE ? OR driver_name LIKE ?)
     LIMIT 5`,
    [orgId, q, q, q]
  );
  const [consigners] = await pool.query(
    `SELECT name, mobile, billing_type, gstin, city
     FROM consigners
     WHERE org_id = ? AND is_deleted = 0 AND (name LIKE ? OR mobile LIKE ? OR city LIKE ?)
     LIMIT 5`,
    [orgId, q, q, q]
  );
  return { vehicles, consigners };
}

async function execPrepareLrDraft(user, orgId, args = {}) {
  if (!hasPermission(user, 'lr.create')) {
    return { error: 'You do not have permission (lr.create) to book LRs.' };
  }
  const rawText = String(args.text || '');
  const [consigners] = await pool.query(
    'SELECT id, name, mobile, city, billing_type FROM consigners WHERE org_id = ? AND is_deleted = 0 AND status = "Active"',
    [orgId]
  );
  const [vehicles] = await pool.query(
    'SELECT vehicle_number, agent_name FROM vehicles WHERE org_id = ? AND is_deleted = 0',
    [orgId]
  );

  const lower = rawText.toLowerCase();
  const matchedConsigner =
    consigners.find((c) => {
      const hint = String(args.consignerName || '').toLowerCase();
      if (hint && c.name.toLowerCase().includes(hint)) return true;
      const firstWord = c.name.split(/\s+/)[0]?.toLowerCase() || '';
      return firstWord.length >= 3 && lower.includes(firstWord);
    }) || null;

  const vehicleHint = String(args.vehicleNumber || '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  const compactText = lower.replace(/[^a-z0-9]/g, '');
  const matchedVehicle =
    vehicles.find((v) => {
      const compactVeh = v.vehicle_number.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
      return (vehicleHint && compactVeh.includes(vehicleHint)) || compactText.includes(compactVeh);
    }) || null;

  const qtyMatch = rawText.match(/(\d+)\s*(?:box|boxes|carton|cartons|pkgs|packages|bag|bags)/i);
  const freightMatch = rawText.match(/freight\s*(?:rs|inr|₹)?\s*(\d+(?:\.\d+)?)/i);
  const toMatch = rawText.match(/\bto\s+([a-zA-Z]{3,20})/i);
  const fromMatch = rawText.match(/\bfrom\s+([a-zA-Z]{3,20})/i);

  const prefill = {
    selectedConsignerId: matchedConsigner ? String(matchedConsigner.id) : '',
    consignerName: matchedConsigner?.name || args.consignerName || '',
    consignerMobile: matchedConsigner?.mobile || '',
    fromCity: args.fromCity || fromMatch?.[1] || matchedConsigner?.city || '',
    toCity: args.toCity || toMatch?.[1] || '',
    packages: String(args.packages || qtyMatch?.[1] || '1'),
    freight: String(args.freight || freightMatch?.[1] || ''),
    vehicleNumber: matchedVehicle?.vehicle_number || '',
    agentName: matchedVehicle?.agent_name || '',
    billingType: matchedConsigner?.billing_type || '',
    description: args.description || '',
  };

  return { prefill };
}

async function execPrepareVoucherDraft(user, orgId, args = {}) {
  if (!hasPermission(user, 'voucher.create')) {
    return { error: 'You do not have permission (voucher.create) to create vouchers.' };
  }
  const rawText = String(args.text || '');
  const lower = rawText.toLowerCase();
  const isReceipt =
    args.voucherType === 'Receipt' ||
    /\b(received|receipt|collect|collected|collection|income)\b/i.test(lower);

  const amountMatch =
    rawText.match(/(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)/i);
  const amount = Number(args.amount || amountMatch?.[1] || 0);

  const [vehicles] = await pool.query(
    'SELECT vehicle_number, agent_name FROM vehicles WHERE org_id = ? AND is_deleted = 0',
    [orgId]
  );
  const compactText = lower.replace(/[^a-z0-9]/g, '');
  const matchedVehicle =
    vehicles.find((v) =>
      compactText.includes(v.vehicle_number.replace(/[^A-Za-z0-9]/g, '').toLowerCase())
    ) || null;

  let paymentMode = args.paymentMode || 'Cash';
  if (/\bupi\b/i.test(lower)) paymentMode = 'UPI';
  else if (/\bbank|neft|rtgs|imps\b/i.test(lower)) paymentMode = 'Bank Transfer';
  else if (/\bcheque|chq\b/i.test(lower)) paymentMode = 'Cheque';

  let category = args.category || '';
  if (!category) {
    if (/\bdiesel|fuel|petrol\b/i.test(lower)) category = 'Diesel / Fuel Advance';
    else if (/\bhamali|labour|loading|unloading\b/i.test(lower)) category = 'Hamali / Labour';
    else if (/\btoll|rto|police|checkpost\b/i.test(lower)) category = 'Toll / RTO Expense';
    else if (/\blorry|balance|challan|blhpv\b/i.test(lower)) category = 'Lorry Hire Balance (BLHPV)';
    else if (/\bbill\b/i.test(lower)) category = 'Freight Bill Receipt';
    else category = isReceipt ? 'To-Pay Collection' : 'Office / Branch Expense';
  }

  return {
    prefill: {
      voucherType: isReceipt ? 'Receipt' : 'Payment',
      category,
      paymentMode,
      amount: amount > 0 ? String(amount) : '',
      partyName: args.partyName || matchedVehicle?.agent_name || '',
      vehicleNumber: matchedVehicle?.vehicle_number || args.vehicleNumber || '',
      narration: rawText,
    },
  };
}

// ---------------------------------------------------------------------------
// Deterministic Built-in Assistant (Free, Zero API key required)
// ---------------------------------------------------------------------------
async function runLocalAssistant(message, user, orgId) {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();
  const actions = [];

  // -1. Direct screen navigation ("take me to lr screen", "open billing", "go to challan")
  if (/\b(take me|go to|open|navigate|show me|switch to)\b/i.test(lower) && !/\b(pending|track|recent)\b/i.test(lower)) {
    let targetPage = null;
    if (/\b(lr|booking)\b/i.test(lower)) targetPage = 'lr';
    else if (/\b(challan|dispatch|lhpv)\b/i.test(lower)) targetPage = 'dispatch';
    else if (/\b(bill|billing|invoice)\b/i.test(lower)) targetPage = 'billing';
    else if (/\b(voucher|vouchers|cashbook)\b/i.test(lower)) targetPage = 'vouchers';
    else if (/\b(report|reports)\b/i.test(lower)) targetPage = 'reports';
    else if (/\b(master|masterhub|vehicle|agent|consigner|organisation)\b/i.test(lower)) targetPage = 'master';
    else if (/\b(user|users|profile|staff)\b/i.test(lower)) targetPage = 'users';
    else if (/\b(track)\b/i.test(lower)) targetPage = 'track';
    else if (/\b(home|dashboard)\b/i.test(lower)) targetPage = 'home';

    if (targetPage) {
      const nav = execNavigateScreen(user, { page: targetPage });
      if (nav.error) return { reply: nav.error, actions: [] };
      return {
        reply: `Opening ${nav.screenLabel} for you now.`,
        actions: [nav.action],
      };
    }
  }

  // 0. Conceptual / Business Rule / Transport FAQ questions
  const isConceptualQuestion =
    /\b(neces+ary|req+uir\w*|compuls+ory|need|needed|mandatory|optional|important|should i|do we|must we|why|what is|use of|purpose of|difference|between|mean|meaning|when|can we|can i|possible|multiple|2 lr|two lr|only this)\b/i.test(
      lower
    );

  if (isConceptualQuestion) {
    if (/\b(bill|billing|invoice|tbb|paid|to-pay|topay)\b/i.test(lower)) {
      return {
        reply:
          'Is Billing necessary?\n• For Paid & To-Pay LRs: Freight is already collected at booking (Paid) or delivery (To-Pay), so a separate Freight Bill is optional — they automatically appear in Daily Summary & CSV.\n• For TBB (To Be Billed / Monthly Credit) parties like Bisleri: YES — Freight Billing lets you combine multiple LRs into 1 GST invoice (e.g. KTC/3911) to send to the customer and track Pending vs Settled payment.',
        actions: [{ type: 'navigate', page: 'billing', label: 'Open Billing & CSV' }],
      };
    }
    if (/\b(2 lr|two lr|multiple lr|multi|middle|half)\b/i.test(lower) && /\b(challan|dispatch|unload|truck)\b/i.test(lower)) {
      return {
        reply:
          'Yes! You can map 2 or more LRs onto 1 Challan:\n• In Challan / Dispatch, select multiple Booked LRs (e.g. Bangalore → Pune + Bangalore → Mumbai).\n• When the truck reaches the first stop, tap the 3-dot menu next to that LR and click "Unload at [City]" — only that LR becomes Delivered while the rest stay In Transit.',
        actions: [{ type: 'navigate', page: 'dispatch', label: 'Open Challan & Dispatch' }],
      };
    }
    if (/\b(voucher|vouchers|cashbook|blhpv)\b/i.test(lower)) {
      return {
        reply:
          'Why use Vouchers & Cashbook?\n• Vouchers record actual cash/UPI/bank money IN and OUT (diesel, hamali, toll, challan balance payouts, bill payments).\n• Every payout prints a signed slip and updates your Daily Cashbook balance. Tapping a pending Challan or Bill auto-fills the voucher and marks it Settled in 1 click.',
        actions: [{ type: 'navigate', page: 'vouchers', label: 'Open Vouchers & Cashbook' }],
      };
    }
    if (/\b(challan|lhpv)\b/i.test(lower)) {
      return {
        reply:
          'A Lorry Hire Challan (LHPV) is the trip manifest & truck hire agreement created when loading Booked LRs onto a truck. It records Vehicle, Driver, Route, Lorry Hire, Advance paid, and Balance payable, and prints 3 copies (Advance, Final Payment, HO Copy).',
        actions: [{ type: 'navigate', page: 'dispatch', label: 'Open Challan & Dispatch' }],
      };
    }
    if (/\b(eway|e-way|ewb)\b/i.test(lower)) {
      return {
        reply:
          'E-Waybill is generally required for goods movement above ₹50,000. In LR Booking, click "+ Add Freight, Hamali, or E-Waybill" to enter the 12-digit E-Waybill Number and Valid Upto date (optional for smaller loads).',
        actions: [{ type: 'navigate', page: 'lr', label: 'Open LR Booking' }],
      };
    }
    if (/\b(hamali|halting)\b/i.test(lower)) {
      return {
        reply:
          '• Hamali: Loading / unloading labour charges added on an LR or Bill.\n• Halting: Extra waiting/detention charges added per LR row when generating a Freight Bill.',
        actions: [{ type: 'navigate', page: 'billing', label: 'Open Billing Screen' }],
      };
    }
    if (/\b(ask|do|help|can you|capable|feature)\b/i.test(lower)) {
      return {
        reply:
          'In Free Built-in Mode you can:\n• Ask data: "Track LR 21817", "Which bills are pending?", "Pending challan balance", "Today\'s cashbook summary", or type any vehicle/party name.\n• Pre-fill forms: "Book LR for Bisleri to Bhiwandi 100 boxes freight 5000" or "Paid 2000 diesel cash for KA-01-AB-4521".\n• Ask workflows: "Steps for doing LR", "Is billing necessary?", "Can 2 LRs go in 1 challan?".\n\nTip: Add a free GEMINI_API_KEY in backend .env to unlock unlimited open-ended AI conversations!',
        actions: [],
      };
    }
  }

  // 0b. Step-by-step How-To / Guide questions (checked BEFORE data lookups)
  const isHelpQuestion =
    /\b(how|step|steps|guide|help|process|tutorial|explain|flow|doing)\b/i.test(lower);

  if (isHelpQuestion) {
    if (/\bunload|middle|half\b/i.test(lower)) {
      return {
        reply:
          'Steps to unload 1 LR mid-route:\n1. Open Challan / Dispatch from the sidebar.\n2. Find the active Challan.\n3. Tap the 3-dot action menu next to that LR and click "Unload at [City]".\n4. That LR becomes Delivered while other LRs on the same Challan stay In Transit.',
        actions: [{ type: 'navigate', page: 'dispatch', label: 'Open Challan & Dispatch' }],
      };
    }
    if (/\blr\b|booking|consignment/.test(lower)) {
      return {
        reply:
          'Steps to Book an LR:\n1. Open LR Booking from the sidebar (or tap "+ Book New LR").\n2. Enter the LR Number and pick a saved Consigner (auto-fills mobile, city & billing mode).\n3. Fill Receiver details, From/To City, Package Type, Qty, Weight, and Vehicle (Agent fills automatically).\n4. Choose Paid / To-Pay / TBB (add optional Freight/E-Waybill) and click Save.\n5. Preview & Print 2 Copies (Consignor + Driver/Office Copy).',
        actions: [{ type: 'navigate', page: 'lr', label: 'Open LR Booking' }],
      };
    }
    if (/\bchallan|dispatch|lhpv\b/i.test(lower)) {
      return {
        reply:
          'Steps to Create a Challan:\n1. Open Challan / Dispatch.\n2. Type or select one or multiple Booked LR Numbers and click Fetch LR.\n3. Vehicle, Driver, Agent, and Route fill automatically from the LRs.\n4. Enter Lorry Hire and Advance → click Create Challan.\n5. Print 3 Copies (Advance, Final Payment, HO Copy).',
        actions: [{ type: 'navigate', page: 'dispatch', label: 'Open Challan & Dispatch' }],
      };
    }
    if (/\bbill|billing|invoice\b/i.test(lower)) {
      return {
        reply:
          'Steps to Generate a Freight Bill:\n1. Open Billing & CSV.\n2. Click "+ Create & Print Bill".\n3. Select the Party (M/S) and include the LRs (add optional RFQ No. or Halting).\n4. Save — the Bill Number generates automatically from Application Master.\n5. Print the GST/Bank Invoice or click Export CSV for Tally.',
        actions: [{ type: 'navigate', page: 'billing', label: 'Open Billing & CSV' }],
      };
    }
    if (/\bvoucher|cashbook|expense|blhpv\b/i.test(lower)) {
      return {
        reply:
          'Steps for Vouchers & Cashbook:\n1. Open Vouchers & Cashbook.\n2. Tap any 1-Click Auto-Fill pill at the top (Pending Challan Balance, Pending Bill, or To-Pay LR) — or pick an Expense Head like Diesel / Hamali.\n3. Pick Payment Mode (Cash / UPI / Bank) and click Save & Print Voucher.\n4. Linked Challan balances and Freight Bills automatically mark as Settled.',
        actions: [{ type: 'navigate', page: 'vouchers', label: 'Open Vouchers & Cashbook' }],
      };
    }
    if (/\bvehicle|agent|consigner|prefix|code|organisation|logo|master\b/i.test(lower)) {
      return {
        reply:
          'MasterHub Guide:\n1. Organisation Master: Set company name, logo, GSTIN, address & bank details for prints.\n2. Vehicle & Agent Masters: Link vehicles to agents and drivers.\n3. Consigner Master: Save regular parties for 1-click LR booking.\n4. Application Master: Configure prefixes, GST%, and all dropdown lists (App Codes).',
        actions: [{ type: 'navigate', page: 'master', label: 'Open MasterHub' }],
      };
    }
    if (/\buser|login|staff|password|role\b/i.test(lower)) {
      return {
        reply:
          'Steps to Add Staff Users:\n1. Open Users & Profile.\n2. Click "+ Create New User".\n3. Pick the Linked Organisation, RBAC Role, Branch, Staff ID, and Password → Save.',
        actions: [{ type: 'navigate', page: 'users', label: 'Open Users & Profile' }],
      };
    }
    if (/\breport|export|csv\b/i.test(lower)) {
      return {
        reply:
          'Reports Guide:\n1. Open Reports.\n2. Switch between LR Booking, Challan & Hire, Party-Wise, and Vehicle-Wise tabs.\n3. Filter by From/To Date or Status, then Print or Export CSV.',
        actions: [{ type: 'navigate', page: 'reports', label: 'Open Reports' }],
      };
    }
    return {
      reply:
        'Full Daily Flow:\n1. Setup Masters (Organisation, Vehicles, Agents, Consigners, App Codes).\n2. Book LR → Print 2 Copies.\n3. Create Challan from LR(s) → Print 3 Copies → Unload LRs.\n4. Generate Freight Bill → Print Invoice.\n5. Vouchers & Cashbook → 1-click Pay Challan Balance or Receive Bill Payment.',
      actions: [{ type: 'navigate', page: 'home', label: 'Open Dashboard' }],
    };
  }

  // 1. Booking / LR prefill intent
  if (/\b(book|create|new)\s+lr\b/i.test(lower)) {
    const res = await execPrepareLrDraft(user, orgId, { text });
    if (res.error) return { reply: res.error, actions: [] };
    actions.push({
      type: 'navigate',
      page: 'lr',
      label: 'Open LR Booking (Pre-filled)',
      prefill: res.prefill,
    });
    const parts = [
      res.prefill.consignerName && `Sender: ${res.prefill.consignerName}`,
      res.prefill.toCity && `To: ${res.prefill.toCity}`,
      res.prefill.packages && `Qty: ${res.prefill.packages}`,
      res.prefill.vehicleNumber && `Vehicle: ${res.prefill.vehicleNumber}`,
      res.prefill.freight && `Freight: ${formatInr(res.prefill.freight)}`,
    ].filter(Boolean);
    return {
      reply: `I prepared an LR booking draft${parts.length ? ` (${parts.join(' • ')})` : ''}. Click the button below to review, enter the LR Number, and save.`,
      actions,
    };
  }

  // 2. Voucher / Expense / Payment prefill intent
  if (
    (/\b(paid|pay|spend|spent|expense|diesel|hamali|toll|received|collect)\b/i.test(lower) &&
      /\d+/.test(lower)) ||
    /\b(new|create|add)\s+voucher\b/i.test(lower)
  ) {
    const res = await execPrepareVoucherDraft(user, orgId, { text });
    if (res.error) return { reply: res.error, actions: [] };
    actions.push({
      type: 'navigate',
      page: 'vouchers',
      label: `Open ${res.prefill.voucherType} Voucher (Pre-filled)`,
      prefill: res.prefill,
    });
    return {
      reply: `Prepared a ${res.prefill.voucherType} Voucher draft: ${res.prefill.category}${res.prefill.amount ? ` • ${formatInr(res.prefill.amount)}` : ''} (${res.prefill.paymentMode}). Tap below to verify Party & Save.`,
      actions,
    };
  }

  // 3. Pending Challan balances
  if (/\b(challan|lorry|blhpv|truck balance|dispatch)\b/i.test(lower) && /\b(pending|due|balance|pay|status|list)\b/i.test(lower)) {
    const res = await execPendingChallans(user, orgId);
    if (res.error) return { reply: res.error, actions: [] };
    if (res.pendingChallans.length === 0) {
      return {
        reply: 'All challan lorry hire balances are currently settled! No pending balance due.',
        actions: [{ type: 'navigate', page: 'dispatch', label: 'Open Challan & Dispatch' }],
      };
    }
    const top = res.pendingChallans[0];
    const lines = res.pendingChallans
      .slice(0, 4)
      .map((c) => `• Challan ${c.challan_number} (${c.vehicle_number}): ${formatInr(c.balance)} due`);
    if (hasPermission(user, 'voucher.create')) {
      actions.push({
        type: 'navigate',
        page: 'vouchers',
        label: `Pay Challan ${top.challan_number} (${formatInr(top.balance)})`,
        prefill: {
          voucherType: 'Payment',
          category: 'Lorry Hire Balance (BLHPV)',
          amount: String(top.balance),
          partyName: top.owner_agent_name || top.driver_name || 'Lorry Owner',
          vehicleNumber: top.vehicle_number,
          challanId: top.id,
          linkedLabel: `Challan ${top.challan_number} (${top.from_city} → ${top.to_city})`,
          narration: `Final lorry hire balance paid for Challan ${top.challan_number} (${top.vehicle_number})`,
        },
      });
    }
    return {
      reply: `You have ${res.pendingChallans.length} pending challan balance(s) totalling ${formatInr(res.totalBalance)}:\n${lines.join('\n')}`,
      actions,
    };
  }

  // 4. Pending Freight Bills
  if (/\b(bill|bills|invoice|invoices|tbb|outstanding)\b/i.test(lower)) {
    const partyMatch = text.match(/\bfor\s+([a-zA-Z0-9\s]{2,30})/i);
    const res = await execPendingBills(user, orgId, { partyName: partyMatch?.[1] || '' });
    if (res.error) return { reply: res.error, actions: [] };
    if (res.pendingBills.length === 0) {
      return {
        reply: 'No pending freight bills found.',
        actions: [{ type: 'navigate', page: 'billing', label: 'Open Billing & CSV' }],
      };
    }
    const top = res.pendingBills[0];
    const lines = res.pendingBills
      .slice(0, 4)
      .map((b) => `• ${b.bill_number} — ${b.party_name}: ${formatInr(b.total_amount)}`);
    if (hasPermission(user, 'voucher.create')) {
      actions.push({
        type: 'navigate',
        page: 'vouchers',
        label: `Receive ${top.bill_number} (${formatInr(top.total_amount)})`,
        prefill: {
          voucherType: 'Receipt',
          category: 'Freight Bill Receipt',
          amount: String(top.total_amount),
          partyName: top.party_name,
          billId: top.id,
          linkedLabel: `Bill ${top.bill_number}`,
          narration: `Received against Freight Bill ${top.bill_number}`,
        },
      });
    }
    actions.push({ type: 'navigate', page: 'billing', label: 'Open Billing Screen' });
    return {
      reply: `${res.pendingBills.length} pending Freight Bill(s) totalling ${formatInr(res.totalDue)}:\n${lines.join('\n')}`,
      actions,
    };
  }

  // 5. Track LR
  if (/\b(track|lr|status|where|parcel|consignment)\b/i.test(lower)) {
    const lrMatch = text.match(/(?:lr|track|status|of|no\.?|number)\s*[:#-]?\s*([A-Za-z0-9/-]{3,30})/i);
    const numOnly = text.match(/\b([A-Za-z]*\d{3,}[A-Za-z0-9-]*)\b/);
    const lrNumber = lrMatch?.[1] && !/^(lr|status|track|where|parcel)$/i.test(lrMatch[1])
      ? lrMatch[1]
      : numOnly?.[1] || '';

    const res = await execTrackLr(user, orgId, { lrNumber });
    if (res.error) return { reply: res.error, actions: [] };

    if (lrNumber && res.matches?.length > 0) {
      const lr = res.matches[0];
      actions.push({ type: 'navigate', page: 'track', label: `Open Track (${lr.lr_number})` });
      return {
        reply: `LR ${lr.lr_number} is currently "${lr.status}".\n• Route: ${lr.from_city} → ${lr.to_city}\n• Sender: ${lr.consigner_name} → Receiver: ${lr.consignee_name}\n• Cargo: ${lr.packages} ${lr.package_type} • Vehicle: ${lr.vehicle_number || 'Unassigned'} • Total: ${formatInr(lr.total_amount)} (${lr.billing_type})`,
        actions,
      };
    }

    if (lrNumber) {
      return {
        reply: `No LR found matching "${lrNumber}". Try checking the LR Register.`,
        actions: [{ type: 'navigate', page: 'lr', label: 'Open LR Register' }],
      };
    }

    const recentLines = (res.recent || []).map(
      (r) => `• ${r.lr_number} (${r.to_city}) — ${r.status} • ${formatInr(r.total_amount)}`
    );
    return {
      reply: recentLines.length
        ? `Recent LRs in your workspace:\n${recentLines.join('\n')}\nTip: Ask "Track LR 21817" for full details.`
        : 'No LRs booked yet.',
      actions: [{ type: 'navigate', page: 'track', label: 'Open Track Screen' }],
    };
  }

  // 6. Today's summary / Cashbook / Totals
  if (/\b(today|summary|cashbook|cash|total|report|dashboard|hisab)\b/i.test(lower)) {
    const res = await execDailySummary(user, orgId);
    const lines = [];
    if (res.lrStats) {
      lines.push(
        `Bookings: ${res.lrStats.total_lrs || 0} total (${res.lrStats.booked || 0} Booked, ${res.lrStats.in_transit || 0} In Transit, ${res.lrStats.delivered || 0} Delivered) • Freight: ${formatInr(res.lrStats.total_freight)}`
      );
    }
    if (res.cashbook) {
      lines.push(
        `Cashbook: Receipts ${formatInr(res.cashbook.receipts)} − Payments ${formatInr(res.cashbook.payments)} = Net ${formatInr(res.cashbook.net)}`
      );
    }
    if (hasPermission(user, 'reports.view')) {
      actions.push({ type: 'navigate', page: 'reports', label: 'Open Reports' });
    }
    if (hasPermission(user, 'voucher.view')) {
      actions.push({ type: 'navigate', page: 'vouchers', label: 'Open Cashbook' });
    }
    return {
      reply: lines.length ? lines.join('\n') : 'No summary data accessible for your role.',
      actions,
    };
  }

  // 7. Master search fallback for vehicle/party name
  if (text.length >= 3 && hasPermission(user, 'master.view')) {
    const masterRes = await execLookupMaster(user, orgId, { query: text });
    if ((masterRes.vehicles?.length || 0) > 0 || (masterRes.consigners?.length || 0) > 0) {
      const foundLines = [
        ...(masterRes.vehicles || []).map(
          (v) => `• Vehicle ${v.vehicle_number} (${v.ownership}) • Agent: ${v.agent_name || '—'} • Driver: ${v.driver_name || '—'}`
        ),
        ...(masterRes.consigners || []).map(
          (c) => `• Consigner: ${c.name} (${c.billing_type}) • Ph: ${c.mobile} • ${c.city || ''}`
        ),
      ];
      return {
        reply: `Matching Master records:\n${foundLines.join('\n')}`,
        actions: [{ type: 'navigate', page: 'master', label: 'Open MasterHub' }],
      };
    }
  }

  return {
    reply: `Here are quick things you can ask me:\n• "Track LR 21817"\n• "Which bills are pending?"\n• "Pending challan balance"\n• "Today's cashbook summary"\n• "Book LR for Bisleri to Bhiwandi 100 boxes freight 5000"\n• "Paid 2000 diesel in cash for KA-01-AB-4521"`,
    actions: [],
  };
}

// ---------------------------------------------------------------------------
// Optional Gemini API Tool-Calling Mode (Free Tier via GEMINI_API_KEY)
// ---------------------------------------------------------------------------
const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'track_lr',
        description: 'Look up status and details of an LR consignment by LR number, or list recent LRs.',
        parameters: {
          type: 'OBJECT',
          properties: {
            lrNumber: { type: 'STRING', description: 'Optional LR number to search' },
          },
        },
      },
      {
        name: 'get_pending_challan_balances',
        description: 'Get challans with unpaid lorry hire balance (BLHPV pending).',
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'get_pending_bills',
        description: 'Get unpaid TBB freight bills, optionally filtered by party name.',
        parameters: {
          type: 'OBJECT',
          properties: {
            partyName: { type: 'STRING', description: 'Optional customer/party name filter' },
          },
        },
      },
      {
        name: 'get_daily_summary',
        description: 'Get booking counts, total freight, and daily cashbook receipts/payments summary.',
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'lookup_master',
        description: 'Search vehicles, drivers, agents, or consigners by name, number, or city.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Search keyword' },
          },
          required: ['query'],
        },
      },
      {
        name: 'prepare_lr_draft',
        description: 'Extract LR booking details from natural language and create a pre-filled UI draft (never auto-saves).',
        parameters: {
          type: 'OBJECT',
          properties: {
            text: { type: 'STRING', description: 'Original user booking instruction' },
            consignerName: { type: 'STRING' },
            fromCity: { type: 'STRING' },
            toCity: { type: 'STRING' },
            packages: { type: 'NUMBER' },
            vehicleNumber: { type: 'STRING' },
            freight: { type: 'NUMBER' },
            description: { type: 'STRING' },
          },
          required: ['text'],
        },
      },
      {
        name: 'prepare_voucher_draft',
        description: 'Extract payment or receipt voucher details from natural language and create a pre-filled UI draft.',
        parameters: {
          type: 'OBJECT',
          properties: {
            text: { type: 'STRING', description: 'Original user expense/receipt instruction' },
            voucherType: { type: 'STRING', description: 'Payment or Receipt' },
            category: { type: 'STRING' },
            amount: { type: 'NUMBER' },
            partyName: { type: 'STRING' },
            vehicleNumber: { type: 'STRING' },
            paymentMode: { type: 'STRING' },
          },
          required: ['text'],
        },
      },
      {
        name: 'navigate_screen',
        description: 'Navigate the user directly to a screen when they ask to go to, open, or take them to a page.',
        parameters: {
          type: 'OBJECT',
          properties: {
            page: {
              type: 'STRING',
              description: 'Target screen ID: home, track, lr, dispatch, billing, vouchers, reports, master, or users',
            },
          },
          required: ['page'],
        },
      },
    ],
  },
];

async function runGeminiAssistant(message, user, orgId) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemInstruction = {
    parts: [
      {
        text: `You are EasyCargo AI, a friendly transport office assistant helping non-technical clerks, managers, and owners. Keep answers short, clear, in plain simple English (use ₹ for currency). Always call tools to fetch live data or prepare form drafts — never invent numbers. Current user role: ${user.role_name} (${user.role_code}).`,
      },
    ],
  };

  const contents = [{ role: 'user', parts: [{ text: message }] }];
  const actions = [];

  for (let step = 0; step < 3; step += 1) {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction,
        contents,
        tools: GEMINI_TOOLS,
      }),
    });

    if (!resp.ok) {
      throw new Error(`Gemini API returned ${resp.status}`);
    }

    const data = await resp.json();
    const candidate = data?.candidates?.[0]?.content;
    if (!candidate?.parts) break;

    contents.push(candidate);

    const fnCalls = candidate.parts.filter((p) => p.functionCall);
    if (fnCalls.length === 0) {
      const textReply = candidate.parts
        .map((p) => p.text || '')
        .join('\n')
        .trim();
      return { reply: textReply || 'Done.', actions, mode: 'gemini' };
    }

    const fnResponses = [];
    for (const part of fnCalls) {
      const { name, args } = part.functionCall;
      let toolResult = { error: 'Unknown tool' };

      if (name === 'track_lr') {
        toolResult = await execTrackLr(user, orgId, args);
        if (toolResult.matches?.[0]) {
          actions.push({
            type: 'navigate',
            page: 'track',
            label: `Open Track (${toolResult.matches[0].lr_number})`,
          });
        }
      } else if (name === 'get_pending_challan_balances') {
        toolResult = await execPendingChallans(user, orgId);
        const top = toolResult.pendingChallans?.[0];
        if (top && hasPermission(user, 'voucher.create')) {
          actions.push({
            type: 'navigate',
            page: 'vouchers',
            label: `Pay Challan ${top.challan_number} (${formatInr(top.balance)})`,
            prefill: {
              voucherType: 'Payment',
              category: 'Lorry Hire Balance (BLHPV)',
              amount: String(top.balance),
              partyName: top.owner_agent_name || top.driver_name || 'Lorry Owner',
              vehicleNumber: top.vehicle_number,
              challanId: top.id,
              linkedLabel: `Challan ${top.challan_number} (${top.from_city} → ${top.to_city})`,
              narration: `Final lorry hire balance paid for Challan ${top.challan_number} (${top.vehicle_number})`,
            },
          });
        }
      } else if (name === 'get_pending_bills') {
        toolResult = await execPendingBills(user, orgId, args);
        const top = toolResult.pendingBills?.[0];
        if (top && hasPermission(user, 'voucher.create')) {
          actions.push({
            type: 'navigate',
            page: 'vouchers',
            label: `Receive ${top.bill_number} (${formatInr(top.total_amount)})`,
            prefill: {
              voucherType: 'Receipt',
              category: 'Freight Bill Receipt',
              amount: String(top.total_amount),
              partyName: top.party_name,
              billId: top.id,
              linkedLabel: `Bill ${top.bill_number}`,
              narration: `Received against Freight Bill ${top.bill_number}`,
            },
          });
        }
      } else if (name === 'get_daily_summary') {
        toolResult = await execDailySummary(user, orgId);
      } else if (name === 'lookup_master') {
        toolResult = await execLookupMaster(user, orgId, args);
      } else if (name === 'prepare_lr_draft') {
        toolResult = await execPrepareLrDraft(user, orgId, args);
        if (toolResult.prefill) {
          actions.push({
            type: 'navigate',
            page: 'lr',
            label: 'Open LR Booking (Pre-filled)',
            prefill: toolResult.prefill,
          });
        }
      } else if (name === 'prepare_voucher_draft') {
        toolResult = await execPrepareVoucherDraft(user, orgId, args);
        if (toolResult.prefill) {
          actions.push({
            type: 'navigate',
            page: 'vouchers',
            label: `Open ${toolResult.prefill.voucherType} Voucher (Pre-filled)`,
            prefill: toolResult.prefill,
          });
        }
      } else if (name === 'navigate_screen') {
        toolResult = execNavigateScreen(user, args);
        if (toolResult.action) {
          actions.push(toolResult.action);
        }
      }

      fnResponses.push({
        functionResponse: {
          name,
          response: toolResult,
        },
      });
    }

    contents.push({ role: 'user', parts: fnResponses });
  }

  return null;
}

export async function processAssistantChat({ message, user, orgId }) {
  if (process.env.GEMINI_API_KEY) {
    try {
      const geminiResult = await runGeminiAssistant(message, user, orgId);
      if (geminiResult) return geminiResult;
    } catch (err) {
      console.warn('[AI Assistant] Falling back to local mode:', err.message);
    }
  }

  const localResult = await runLocalAssistant(message, user, orgId);
  return { ...localResult, mode: 'local' };
}
