import { useState } from "react";

const LR_COPIES = [
  { id: "consignor", label: "CONSIGNOR COPY" },
  { id: "driver", label: "DRIVER / OFFICE COPY" },
];

function formatDate(isoDate) {
  if (!isoDate) return "";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function LrCopySheet({ lr, org, copyLabel, startNewPage }) {
  const orgUpper = (org?.orgName || "").toUpperCase();
  const shortCode = org?.shortCode || "";

  return (
    <div className={`challan-print-sheet ${startNewPage ? "page-break-before" : ""}`}>
      <div className="challan-print-head">
        <div className="challan-print-logo">
          {org.logoDataUrl ? (
            <img src={org.logoDataUrl} alt="" className="challan-logo-img" />
          ) : (
            shortCode
          )}
        </div>
        <div className="challan-print-company">
          <strong>{orgUpper}</strong>
          {org.address && <span>{org.address}</span>}
          <span>
            {[
              org.mobile ? `Phone: ${org.mobile}` : "",
              org.email ? `Email: ${org.email}` : "",
              org.gstin ? `GSTIN: ${org.gstin}` : "",
            ]
              .filter(Boolean)
              .join(" • ")}
          </span>
          <div className="challan-print-title">CONSIGNMENT NOTE (LR)</div>
        </div>
      </div>

      <table className="challan-print-grid">
        <tbody>
          <tr>
            <td><strong>LR No.:</strong> {lr.lrNumber}</td>
            <td><strong>Date:</strong> {formatDate(lr.date)}</td>
            <td><strong>Payment Mode:</strong> {(lr.billingType || "Paid").toUpperCase()}</td>
          </tr>
          <tr>
            <td><strong>From:</strong> {(lr.fromCity || "").toUpperCase()}</td>
            <td><strong>To:</strong> {(lr.toCity || "").toUpperCase()}</td>
            <td><strong>Vehicle:</strong> {lr.vehicleNumber || "Unassigned"}</td>
          </tr>
          <tr>
            <td colSpan={2}>
              <strong>Consignor (Sender):</strong> {lr.consignerName} (Ph: {lr.consignerMobile})
            </td>
            <td>
              <strong>Agent:</strong> {lr.agentName || "—"}
            </td>
          </tr>
          <tr>
            <td colSpan={3}>
              <strong>Consignee (Receiver):</strong> {lr.consigneeName} (Ph: {lr.consigneeMobile})
            </td>
          </tr>
          {(lr.ewayBillNumber || lr.ewayBillValidUpto) && (
            <tr>
              <td colSpan={2}><strong>E-Waybill No.:</strong> {lr.ewayBillNumber || "—"}</td>
              <td><strong>Valid Upto:</strong> {lr.ewayBillValidUpto ? formatDate(lr.ewayBillValidUpto) : "—"}</td>
            </tr>
          )}
        </tbody>
      </table>

      <table className="challan-print-cargo">
        <thead>
          <tr>
            <th>Qty</th>
            <th>Package Type</th>
            <th>Contents / Description</th>
            <th>Weight</th>
            <th>Freight (₹)</th>
            <th>Hamali (₹)</th>
            <th>GST ({lr.gstRate})</th>
            <th>Total (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{lr.packages}</td>
            <td>{lr.packageType || "Box"}</td>
            <td>{lr.description || "General Goods"}</td>
            <td>{lr.weightKg ? `${lr.weightKg} kg` : "—"}</td>
            <td>{Number(lr.freight || 0).toFixed(2)}</td>
            <td>{Number(lr.hamali || 0).toFixed(2)}</td>
            <td>{Number(lr.gstAmount || 0).toFixed(2)}</td>
            <td><strong>{Number(lr.totalAmount || 0).toFixed(2)}</strong></td>
          </tr>
        </tbody>
      </table>

      <div className="challan-print-notes">
        <div>
          <strong>CAUTION:</strong> The consignment will not be detained, diverted, re-routed, or
          re-booked without Consignee&apos;s written permission.
        </div>
        <div>
          1) Subject to {org.jurisdiction || lr.fromCity || "Local"} Jurisdiction.<br />
          2) Carrier not responsible for leakage or breakage of fragile items.
        </div>
      </div>

      <div className="challan-print-footer">
        <span>Sign of Consignor</span>
        <strong>{copyLabel}</strong>
        <span>For {orgUpper}</span>
      </div>
    </div>
  );
}

export default function LrSlipPrint({ lr, activeOrg, onClose }) {
  const [selectedCopy, setSelectedCopy] = useState("all");
  const org = activeOrg || {};

  const visibleCopies =
    selectedCopy === "all"
      ? LR_COPIES
      : LR_COPIES.filter((c) => c.id === selectedCopy);

  return (
    <div className="print-modal-overlay" role="dialog" aria-modal="true" aria-label="Print LR Slip">
      <div className="print-modal-container">
        <div className="print-modal-toolbar no-print">
          <div>
            <strong>Consignment Note — {lr.lrNumber}</strong>
            <span className="sub-text">2 copies: Consignor Copy &amp; Driver / Office Copy</span>
          </div>

          <div className="print-toolbar-actions">
            <div className="choice-pills">
              <button
                type="button"
                className={`choice-pill ${selectedCopy === "all" ? "active" : ""}`}
                onClick={() => setSelectedCopy("all")}
              >
                Both Copies
              </button>
              {LR_COPIES.map((copy) => (
                <button
                  key={copy.id}
                  type="button"
                  className={`choice-pill ${selectedCopy === copy.id ? "active" : ""}`}
                  onClick={() => setSelectedCopy(copy.id)}
                >
                  {copy.label}
                </button>
              ))}
            </div>

            <button type="button" className="primary-btn inline-primary" onClick={() => window.print()}>
              Print LR Slip
            </button>
            <button type="button" className="secondary-btn compact-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div className="challan-print-area">
          {visibleCopies.map((copy) => (
            <LrCopySheet
              key={copy.id}
              lr={lr}
              org={org}
              copyLabel={copy.label}
              startNewPage={false}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
