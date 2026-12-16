import { useState } from "react";
import { numberToIndianWords } from "../utils/numberToWords";

const COPY_TYPES = [
  { id: "advance", label: "ADVANCE COPY" },
  { id: "payment", label: "FINAL PAYMENT COPY" },
  { id: "ho", label: "HO COPY" },
];

function ChallanCopySheet({ trip, lrByNumber, appConfig, orgInfo, copyLabel, startNewPage }) {
  const hire = Number(trip.hire) || 0;
  const advance = Number(trip.advance) || 0;
  const balance = trip.balance !== undefined ? Number(trip.balance) : Math.max(0, hire - advance);
  const rows = (trip.lrNumbers || []).map((lrNum, idx) => {
    const lr = lrByNumber.get(lrNum);
    return {
      sr: idx + 1,
      lrNumber: lrNum,
      particular: lr ? `${lr.description || "General Goods"} (${lr.packageType || "Box"})` : "General Cargo",
      pkgsNum: Number(lr?.packages) || 0,
      pkgs: lr?.packages ?? "—",
      weightNum: Number(lr?.weightKg) || 0,
      weight: lr?.weightKg ? `${lr.weightKg} kg` : "—",
      destination: (lr?.toCity || trip.toCity || "").toUpperCase(),
    };
  });

  const totalPkgs = rows.reduce((sum, r) => sum + r.pkgsNum, 0);
  const totalWeight = rows.reduce((sum, r) => sum + r.weightNum, 0);
  const toDisplay = trip.viaCities
    ? `${(trip.toCity || "").toUpperCase()} (VIA: ${trip.viaCities.toUpperCase()})`
    : (trip.toCity || "").toUpperCase();

  const companyUpper = (orgInfo?.orgName || "").toUpperCase();
  const shortCode = orgInfo?.shortCode || appConfig?.appCode || "";
  const officePhone = orgInfo?.mobile || appConfig.supportPhone || "";
  const officeEmail = orgInfo?.email || "";
  const officeAddress = orgInfo?.address || "";
  const officeGstin = orgInfo?.gstin || "";
  const jurisdiction = orgInfo?.jurisdiction || trip.fromCity || "Local";
  const payableUpper = (trip.payableAt || trip.fromCity || "").toUpperCase();

  return (
    <div className={`challan-print-sheet ${startNewPage ? "page-break-before" : ""}`}>
      <div className="challan-print-head">
        <div className="challan-print-logo">
          {orgInfo?.logoDataUrl ? (
            <img src={orgInfo.logoDataUrl} alt="" className="challan-logo-img" />
          ) : (
            shortCode
          )}
        </div>
        <div className="challan-print-company">
          <strong>{companyUpper}</strong>
          {officeAddress && <span>{officeAddress}</span>}
          <span>
            {[
              officePhone ? `PH No : ${officePhone}` : "",
              officeEmail ? `Email : ${officeEmail}` : "",
              officeGstin ? `GSTIN : ${officeGstin}` : "",
            ]
              .filter(Boolean)
              .join(", ") || "Transport & Parcel Operations"}
          </span>
          <div className="challan-print-title">LORRY HIRE CHALLAN</div>
        </div>
      </div>

      <table className="challan-print-grid">
        <tbody>
          <tr>
            <td><strong>No:</strong> {trip.manifestNumber}</td>
            <td><strong>Date:</strong> {trip.date}</td>
            <td><strong>Vehicle No.:</strong> {trip.vehicleNumber}</td>
          </tr>
          <tr>
            <td colSpan={2}><strong>From:</strong> {(trip.fromCity || "").toUpperCase()}</td>
            <td><strong>To:</strong> {toDisplay}</td>
          </tr>
          <tr>
            <td><strong>Remark:</strong> {trip.remark || trip.viaCities || trip.date}</td>
            <td colSpan={2}>
              <strong>Owner / Agent Name:</strong> {(trip.ownerAgentName || "—").toUpperCase()}
            </td>
          </tr>
          <tr>
            <td colSpan={3}><strong>Driver Name:</strong> {(trip.driverName || "—").toUpperCase()}</td>
          </tr>
        </tbody>
      </table>

      <table className="challan-print-cargo">
        <thead>
          <tr>
            <th>SR No.</th>
            <th>Lr No.</th>
            <th>Particular</th>
            <th>Pkgs</th>
            <th>Weight</th>
            <th>Destination</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} style={{ textAlign: "center" }}>No LRs mapped</td>
            </tr>
          ) : (
            <>
              {rows.map((row) => (
                <tr key={row.lrNumber}>
                  <td>{row.sr}</td>
                  <td>{row.lrNumber}</td>
                  <td>{row.particular}</td>
                  <td>{row.pkgs}</td>
                  <td>{row.weight}</td>
                  <td>{row.destination}</td>
                </tr>
              ))}
              {rows.length > 1 && (
                <tr>
                  <td colSpan={3} style={{ textAlign: "right", fontWeight: 700 }}>
                    TOTAL ({rows.length} LRs)
                  </td>
                  <td style={{ fontWeight: 700 }}>{totalPkgs}</td>
                  <td style={{ fontWeight: 700 }}>{totalWeight > 0 ? `${totalWeight} kg` : "—"}</td>
                  <td>—</td>
                </tr>
              )}
            </>
          )}
        </tbody>
      </table>

      <div className="challan-print-notes">
        <div>
          <strong>NOTE :</strong> 1) Goods Loaded in Good Condition.<br />
          2) Goods should be delivered as per our office instructions.
        </div>
        <div>
          3) All relevant papers handed over to the driver.<br />
          4) No deliveries on Sunday &amp; Holidays.<br />
          5) Subject to {jurisdiction} Jurisdiction.
        </div>
      </div>

      <div className="challan-print-bottom">
        <div className="challan-undertaking">
          <strong>UNDERTAKING</strong>
          <p>
            The owner and the driver of the Public Carrier undertake to deliver the cargo to the
            right person at the destination and are responsible for its safety during transit &amp;
            indemnify the carrier against all claims, demands and losses.
          </p>
          <p className="words-line">
            <strong>Rupees in words:</strong> {numberToIndianWords(balance)}
          </p>
        </div>

        <div className="challan-received-note">
          Received full payment<br />against this challan
        </div>

        <div className="challan-amounts-wrap">
          <table className="challan-amounts-table">
            <tbody>
              <tr>
                <td>HIRE</td>
                <td>{hire}</td>
              </tr>
              <tr>
                <td>ADVANCE</td>
                <td>{advance}</td>
              </tr>
              <tr>
                <td>BALANCE</td>
                <td>{balance}</td>
              </tr>
              <tr>
                <td>PAYABLE AT</td>
                <td>{payableUpper}</td>
              </tr>
            </tbody>
          </table>
          <div className="challan-for-company">for {companyUpper}</div>
        </div>
      </div>

      <div className="challan-print-footer">
        <span>Sign of Broker / Driver</span>
        <strong>{copyLabel}</strong>
        <span>MANAGER</span>
      </div>
    </div>
  );
}

export default function LorryHireChallanPrint({ trip, lrByNumber, appConfig, activeOrg, onClose }) {
  const [selectedCopy, setSelectedCopy] = useState("all");
  const orgInfo = activeOrg || {};

  const visibleCopies =
    selectedCopy === "all"
      ? COPY_TYPES
      : COPY_TYPES.filter((copy) => copy.id === selectedCopy);

  return (
    <div className="print-modal-overlay" role="dialog" aria-modal="true" aria-label="Print Challan">
      <div className="print-modal-container">
        <div className="print-modal-toolbar no-print">
          <div>
            <strong>Lorry Hire Challan — {trip.manifestNumber}</strong>
            <span className="sub-text">
              3 copies: Advance Copy, Final Payment Copy, and HO Copy
            </span>
          </div>

          <div className="print-toolbar-actions">
            <div className="choice-pills">
              <button
                type="button"
                className={`choice-pill ${selectedCopy === "all" ? "active" : ""}`}
                onClick={() => setSelectedCopy("all")}
              >
                All 3 Copies
              </button>
              {COPY_TYPES.map((copy) => (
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
              Print Challan
            </button>
            <button type="button" className="secondary-btn compact-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div className="challan-print-area">
          {visibleCopies.map((copy, index) => (
            <ChallanCopySheet
              key={copy.id}
              trip={trip}
              lrByNumber={lrByNumber}
              appConfig={appConfig}
              orgInfo={orgInfo}
              copyLabel={copy.label}
              startNewPage={selectedCopy === "all" && index === 2}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
