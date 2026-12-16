import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService } from "../services/erpService";
import FreightBillPrint from "./FreightBillPrint.jsx";

function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function escapeCsv(value) {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export default function BillingScreen({ activeOrg: activeOrgProp, appCodes = {} }) {
  const activeOrg = activeOrgProp || {};
  const billingOptions = useMemo(
    () => (appCodes.BILLING_TYPE || []).map((c) => c.label),
    [appCodes]
  );

  const [consigners, setConsigners] = useState([]);
  const [lrs, setLrs] = useState([]);
  const [bills, setBills] = useState([]);
  const [billingFilter, setBillingFilter] = useState("All");
  const [exportNotice, setExportNotice] = useState("");
  const [showBillBuilder, setShowBillBuilder] = useState(false);

  const [selectedPartyName, setSelectedPartyName] = useState("");
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [billRemarks, setBillRemarks] = useState("");
  const [selectedLrIds, setSelectedLrIds] = useState([]);
  const [rfqByLr, setRfqByLr] = useState({});
  const [haltingByLr, setHaltingByLr] = useState({});
  const [billFeedback, setBillFeedback] = useState(null);
  const [activeBill, setActiveBill] = useState(null);

  async function loadAll() {
    try {
      const [conRows, lrRows, billData] = await Promise.all([
        erpService.consigners.list().catch(() => []),
        erpService.lrs.list(),
        erpService.bills.list(),
      ]);
      setConsigners(conRows);
      setLrs(lrRows);
      setBills(billData.bills || []);
      if (!selectedPartyName && lrRows[0]?.consignerName) {
        const defaultParty = lrRows[0].consignerName;
        setSelectedPartyName(defaultParty);
        setSelectedLrIds(
          lrRows.filter((lr) => lr.consignerName === defaultParty).map((lr) => lr.id)
        );
      }
    } catch (err) {
      setBillFeedback({ type: "error", message: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const partyOptions = useMemo(() => {
    const names = new Set([
      ...consigners.map((c) => c.name),
      ...lrs.map((lr) => lr.consignerName),
    ]);
    return Array.from(names).filter(Boolean);
  }, [consigners, lrs]);

  const partyLrs = useMemo(
    () => lrs.filter((lr) => !selectedPartyName || lr.consignerName === selectedPartyName),
    [lrs, selectedPartyName]
  );

  const summary = useMemo(() => {
    const paid = lrs
      .filter((lr) => lr.billingType === "Paid")
      .reduce((sum, lr) => sum + (Number(lr.totalAmount) || 0), 0);
    const toPay = lrs
      .filter((lr) => lr.billingType === "To-Pay")
      .reduce((sum, lr) => sum + (Number(lr.totalAmount) || 0), 0);
    const tbb = lrs
      .filter((lr) => lr.billingType === "TBB")
      .reduce((sum, lr) => sum + (Number(lr.totalAmount) || 0), 0);
    const gstTotal = lrs.reduce((sum, lr) => sum + (Number(lr.gstAmount) || 0), 0);

    return {
      paid,
      toPay,
      tbb,
      gstTotal,
      grandTotal: paid + toPay + tbb,
    };
  }, [lrs]);

  const tbbByParty = useMemo(() => {
    const grouped = new Map();
    lrs
      .filter((lr) => lr.billingType === "TBB")
      .forEach((lr) => {
        const key = lr.consignerName;
        const current = grouped.get(key) || {
          party: key,
          mobile: lr.consignerMobile,
          lrCount: 0,
          packages: 0,
          total: 0,
        };
        current.lrCount += 1;
        current.packages += Number(lr.packages) || 0;
        current.total += Number(lr.totalAmount) || 0;
        grouped.set(key, current);
      });
    return Array.from(grouped.values());
  }, [lrs]);

  const filteredLrs = useMemo(() => {
    if (billingFilter === "All") return lrs;
    return lrs.filter((lr) => lr.billingType === billingFilter);
  }, [lrs, billingFilter]);

  function openBillForParty(partyName) {
    setBillFeedback(null);
    setSelectedPartyName(partyName);
    const matchingIds = lrs
      .filter((lr) => lr.consignerName === partyName)
      .map((lr) => lr.id);
    setSelectedLrIds(matchingIds);
    setShowBillBuilder(true);
  }

  function handleChangeParty(nextParty) {
    setSelectedPartyName(nextParty);
    setSelectedLrIds(
      lrs
        .filter((lr) => !nextParty || lr.consignerName === nextParty)
        .map((lr) => lr.id)
    );
  }

  function toggleLrSelection(lrId) {
    setSelectedLrIds((prev) =>
      prev.includes(lrId) ? prev.filter((id) => id !== lrId) : [...prev, lrId]
    );
  }

  async function handleGenerateBill(event) {
    event.preventDefault();
    setBillFeedback(null);

    const chosenLrs = partyLrs.filter((lr) => selectedLrIds.includes(lr.id));
    if (chosenLrs.length === 0) {
      setBillFeedback({ type: "error", message: "Select at least one LR to generate the bill." });
      return;
    }

    const partyMaster = consigners.find(
      (c) => c.name.toLowerCase() === (selectedPartyName || chosenLrs[0].consignerName).toLowerCase()
    );
    const partyName = selectedPartyName || chosenLrs[0].consignerName;
    const partyAddress = partyMaster
      ? [partyMaster.address, partyMaster.city].filter(Boolean).join(", ")
      : chosenLrs[0].fromCity;

    const items = chosenLrs.map((lr) => {
      const halting = Math.max(0, Number.parseFloat(haltingByLr[lr.id]) || 0);
      const hamali = Number(lr.hamali) || 0;
      const freight = Number(lr.freight) || 0;
      return {
        lrId: lr.id,
        rfqNumber: (rfqByLr[lr.id] || "").trim(),
        halting,
        hamali,
        freight,
        rowTotal: freight + hamali + halting,
      };
    });

    try {
      const createdBill = await erpService.bills.create({
        billDate,
        consignerId: partyMaster?.id || null,
        partyName,
        partyAddress,
        partyGstin: partyMaster?.gstin || "",
        remarks: billRemarks.trim(),
        items,
      });

      setActiveBill(createdBill);
      setBillRemarks("");
      setShowBillBuilder(false);
      setExportNotice(`Generated Bill ${createdBill.billNumber} for ${partyName}.`);
      await loadAll();
    } catch (err) {
      setBillFeedback({ type: "error", message: err.message });
    }
  }

  async function handleToggleBillPayment(bill) {
    const nextStatus = bill.paymentStatus === "Settled" ? "Pending" : "Settled";
    try {
      await erpService.bills.setPaymentStatus(bill.id, nextStatus);
      setExportNotice(`Bill ${bill.billNumber} marked ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setBillFeedback({ type: "error", message: err.message });
    }
  }

  async function handleDeleteBill(bill) {
    try {
      await erpService.bills.remove(bill.id);
      if (activeBill?.id === bill.id) setActiveBill(null);
      setExportNotice(`Removed Bill ${bill.billNumber} from history.`);
      await loadAll();
    } catch (err) {
      setBillFeedback({ type: "error", message: err.message });
    }
  }

  function handleExportCsv() {
    const headers = [
      "LR Number",
      "Date",
      "Consigner",
      "Consignee",
      "From",
      "To",
      "Packages",
      "Billing Type",
      "Freight",
      "Hamali",
      "GST",
      "Total Amount",
      "Status",
    ];
    const rows = filteredLrs.map((lr) => [
      lr.lrNumber,
      lr.date,
      lr.consignerName,
      lr.consigneeName,
      lr.fromCity,
      lr.toCity,
      lr.packages,
      lr.billingType,
      lr.freight,
      lr.hamali,
      lr.gstAmount,
      lr.totalAmount,
      lr.status,
    ]);
    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `easycargo-billing-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setExportNotice("Exported CSV file for Tally / Excel.");
  }

  return (
    <section className="workspace-container" aria-label="Billing and summary">
      <header className="section-header no-print">
        <div>
          <span className="eyebrow">Accounts • {activeOrg.orgName}</span>
          <h1>Billing &amp; Daily Summary</h1>
          <p className="muted">
            {activeOrg.gstin ? `GSTIN: ${activeOrg.gstin} • ` : ""}
            {activeOrg.address} • Ph: {activeOrg.mobile}
          </p>
        </div>

        <div className="row-actions">
          <button
            type="button"
            className="primary-btn inline-primary"
            onClick={() => setShowBillBuilder((prev) => !prev)}
          >
            {showBillBuilder ? "Close Bill Builder" : "+ Create & Print Bill"}
          </button>
          <button type="button" className="secondary-btn" onClick={handleExportCsv}>
            Export CSV
          </button>
        </div>
      </header>

      {exportNotice && (
        <div className="feedback success no-print" role="status">
          {exportNotice}
        </div>
      )}

      {/* Create & Print Freight Bill Builder (Bill No. auto-generated) */}
      {showBillBuilder && (
        <section
          className="panel-card focus-form-card no-print"
          style={{ marginBottom: 20 }}
          aria-label="Bill builder"
        >
          <div className="panel-head">
            <div>
              <h3>Generate Freight Bill</h3>
              <p>Bill Number is generated automatically from the system/database sequence.</p>
            </div>
            <button
              type="button"
              className="secondary-btn compact-btn"
              onClick={() => setShowBillBuilder(false)}
            >
              Close
            </button>
          </div>

          <form onSubmit={handleGenerateBill}>
            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="bill-party">Party / Consigner (M/S)</label>
                <select
                  id="bill-party"
                  value={selectedPartyName}
                  onChange={(e) => handleChangeParty(e.target.value)}
                >
                  <option value="">All Parties</option>
                  {partyOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="bill-date">Bill Date</label>
                <input
                  id="bill-date"
                  type="date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="bill-remarks">Remarks</label>
                <input
                  id="bill-remarks"
                  type="text"
                  placeholder="Optional bill remark"
                  value={billRemarks}
                  onChange={(e) => setBillRemarks(e.target.value)}
                />
              </div>
            </div>

            {partyLrs.length === 0 ? (
              <div className="empty-box">No LRs found for this party.</div>
            ) : (
              <div className="table-wrap" style={{ marginBottom: 14 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Include</th>
                      <th>LR Number</th>
                      <th>Route &amp; Truck</th>
                      <th>RFQ Number</th>
                      <th>Halting (₹)</th>
                      <th className="align-right">Freight + Hamali</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partyLrs.map((lr) => (
                      <tr key={lr.id}>
                        <td>
                          <input
                            type="checkbox"
                            style={{ width: 18, height: 18 }}
                            checked={selectedLrIds.includes(lr.id)}
                            onChange={() => toggleLrSelection(lr.id)}
                          />
                        </td>
                        <td>
                          <strong>{lr.lrNumber}</strong>
                          <span className="sub-text">{lr.date}</span>
                        </td>
                        <td>
                          <span>
                            {lr.fromCity} → {lr.toCity}
                          </span>
                          <span className="sub-text">{lr.vehicleNumber}</span>
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="Optional RFQ"
                            style={{ height: 34 }}
                            value={rfqByLr[lr.id] || ""}
                            onChange={(e) =>
                              setRfqByLr((prev) => ({ ...prev, [lr.id]: e.target.value }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            style={{ height: 34, width: 95 }}
                            value={haltingByLr[lr.id] || ""}
                            onChange={(e) =>
                              setHaltingByLr((prev) => ({ ...prev, [lr.id]: e.target.value }))
                            }
                          />
                        </td>
                        <td className="align-right">
                          <strong>
                            {formatMoney((Number(lr.freight) || 0) + (Number(lr.hamali) || 0))}
                          </strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {billFeedback && (
              <div className={`feedback ${billFeedback.type}`} role="alert">
                {billFeedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn inline-primary">
              Generate &amp; Print Bill
            </button>
          </form>
        </section>
      )}

      <div className="stats-strip billing-stats no-print">
        <div className="stat-box">
          <span className="stat-label">Total Freight Value</span>
          <strong className="stat-value">{formatMoney(summary.grandTotal)}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Paid Bookings</span>
          <strong className="stat-value text-success">{formatMoney(summary.paid)}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">To-Pay Freight</span>
          <strong className="stat-value text-warn">{formatMoney(summary.toPay)}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">TBB Credit &amp; GST</span>
          <strong className="stat-value text-info">
            {formatMoney(summary.tbb)} (GST {formatMoney(summary.gstTotal)})
          </strong>
        </div>
      </div>

      {/* Generated Bills History */}
      {bills.length > 0 && (
        <section className="panel-card no-print" style={{ marginBottom: 20 }} aria-label="Generated bills">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <div>
              <h3>Generated Bills ({bills.length})</h3>
              <p>
                Pending collection:{" "}
                <strong>
                  {formatMoney(
                    bills
                      .filter((b) => b.paymentStatus !== "Settled")
                      .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0)
                  )}
                </strong>
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill No. &amp; Date</th>
                  <th>Party (M/S)</th>
                  <th>LRs</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => {
                  const isSettled = bill.paymentStatus === "Settled";
                  return (
                    <tr key={bill.id}>
                      <td>
                        <strong className="veh-plate">{bill.billNumber}</strong>
                        <span className="sub-text">{bill.billDate}</span>
                      </td>
                      <td>
                        <span>{bill.partyName}</span>
                        <span className="sub-text">{bill.partyGstin || "No GSTIN"}</span>
                      </td>
                      <td>{bill.items.length} LR(s)</td>
                      <td>
                        <strong>{formatMoney(bill.totalAmount)}</strong>
                      </td>
                      <td>
                        <span className={`badge-btn ${isSettled ? "badge-active" : "badge-maint"}`}>
                          {isSettled ? "Settled" : "Pending"}
                        </span>
                      </td>
                      <td className="align-right">
                        <ActionMenu
                          items={[
                            { label: "View / Print Bill", onClick: () => setActiveBill(bill) },
                            {
                              label: isSettled ? "Mark Pending" : "Mark Settled (Paid)",
                              onClick: () => handleToggleBillPayment(bill),
                            },
                            { label: "Delete", danger: true, onClick: () => handleDeleteBill(bill) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="master-grid no-print">
        {/* Left: TBB Party Billing Summary */}
        <section className="panel-card" aria-label="TBB credit party summary">
          <div className="panel-head">
            <div>
              <h3>TBB Party Statement</h3>
              <p>Click Actions to generate a party invoice.</p>
            </div>
          </div>

          {tbbByParty.length === 0 ? (
            <div className="empty-state">
              <p>No TBB credit bookings yet.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Party</th>
                    <th>LRs</th>
                    <th>Billable</th>
                    <th className="align-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tbbByParty.map((row) => (
                    <tr key={row.party}>
                      <td>
                        <strong className="veh-plate">{row.party}</strong>
                        <span className="sub-text">+91 {row.mobile}</span>
                      </td>
                      <td>
                        <span>{row.lrCount} LR(s)</span>
                        <span className="sub-text">{row.packages} boxes</span>
                      </td>
                      <td>
                        <strong className="text-info">{formatMoney(row.total)}</strong>
                      </td>
                      <td className="align-right">
                        <ActionMenu
                          items={[
                            {
                              label: "Generate & Print Bill",
                              onClick: () => openBillForParty(row.party),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right: All Billable LRs Table */}
        <section className="panel-card" aria-label="Billing ledger">
          <div className="list-toolbar">
            <div>
              <h3 style={{ margin: "0 0 2px" }}>LR Billing Ledger</h3>
              <span className="sub-text">Showing {filteredLrs.length} LR(s)</span>
            </div>
            <select
              aria-label="Filter by billing mode"
              className="filter-select"
              value={billingFilter}
              onChange={(e) => setBillingFilter(e.target.value)}
            >
              <option value="All">All Modes</option>
              {billingOptions.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>

          {filteredLrs.length === 0 ? (
            <div className="empty-state">
              <p>No billing entries for this filter.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>LR &amp; Date</th>
                    <th>Consigner</th>
                    <th>Mode</th>
                    <th>Total</th>
                    <th className="align-right">Bill</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLrs.map((lr) => (
                    <tr key={lr.id}>
                      <td>
                        <strong className="veh-plate">{lr.lrNumber}</strong>
                        <span className="sub-text">{lr.date}</span>
                      </td>
                      <td>
                        <span>{lr.consignerName}</span>
                        <span className="sub-text">
                          {lr.fromCity} → {lr.toCity}
                        </span>
                      </td>
                      <td>
                        <span className="billing-pill">{lr.billingType}</span>
                      </td>
                      <td>
                        <strong>{formatMoney(lr.totalAmount)}</strong>
                      </td>
                      <td className="align-right">
                        <ActionMenu
                          items={[
                            {
                              label: "Generate & Print Bill",
                              onClick: () => openBillForParty(lr.consignerName),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {activeBill && (
        <FreightBillPrint
          bill={activeBill}
          activeOrg={activeOrg}
          onClose={() => setActiveBill(null)}
        />
      )}
    </section>
  );
}
