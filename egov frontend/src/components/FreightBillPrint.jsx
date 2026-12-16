import { numberToIndianWords } from "../utils/numberToWords";

function formatDateDdMmYyyy(isoDate) {
  if (!isoDate) return "";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function toTitleCase(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function FreightBillPrint({ bill, activeOrg, onClose }) {
  const org = activeOrg || {};
  const orgUpper = (org.orgName || "").toUpperCase();
  const derivedPan = org.panNo || (org.gstin && org.gstin.length >= 12 ? org.gstin.slice(2, 12) : "—");

  const grandTotal = bill.items.reduce((sum, item) => sum + item.rowTotal, 0);

  return (
    <div className="print-modal-overlay" role="dialog" aria-modal="true" aria-label="Freight Bill Print">
      <div className="print-modal-container bill-modal-wide">
        <div className="print-modal-toolbar no-print">
          <div>
            <strong>Freight Bill — {bill.billNumber}</strong>
            <span className="sub-text">
              Party: {bill.partyName} • {bill.items.length} LR(s)
            </span>
          </div>

          <div className="print-toolbar-actions">
            <button type="button" className="primary-btn inline-primary" onClick={() => window.print()}>
              Print Bill
            </button>
            <button type="button" className="secondary-btn compact-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div className="challan-print-area">
          <div className="freight-bill-sheet">
            {/* Top Header */}
            <div className="bill-head-row">
              <div className="challan-print-logo bill-logo-oval">
                {org.logoDataUrl ? (
                  <img src={org.logoDataUrl} alt="" className="challan-logo-img" />
                ) : (
                  org.shortCode || "EC"
                )}
              </div>

              <div className="bill-company-block">
                <h1>{orgUpper}</h1>
                {org.address && <p>{org.address}</p>}
                <p>
                  {[
                    org.mobile ? `Phone No : ${org.mobile}` : "",
                    org.email ? `Email: ${org.email}` : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </p>
              </div>
            </div>

            {/* Party & Bill Number Row */}
            <div className="bill-party-row">
              <div className="bill-party-left">
                <strong>M/S, {bill.partyName.toUpperCase()}</strong>
                {bill.partyAddress && <span>{bill.partyAddress}</span>}
                <span>GSTIN: {bill.partyGstin || "N/A"}</span>
              </div>

              <div className="bill-meta-right">
                <div><strong>Date :</strong> {formatDateDdMmYyyy(bill.billDate)}</div>
                <div><strong>BILL NO. :</strong> {bill.billNumber}</div>
              </div>
            </div>

            <div className="bill-intro-line">
              Bill towards Freight and Other Charges of your consignments transported as under
            </div>

            {/* 13-Column Consignments Table */}
            <table className="bill-items-table">
              <thead>
                <tr>
                  <th>SrNo</th>
                  <th>LR Number</th>
                  <th>RFQ Number</th>
                  <th>LR Date</th>
                  <th>Qty.</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Truck No</th>
                  <th>Weight</th>
                  <th>Halting</th>
                  <th>Hamali</th>
                  <th>Freight</th>
                  <th>Total Amt.</th>
                </tr>
              </thead>
              <tbody>
                {bill.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="c">{idx + 1}</td>
                    <td>{item.lrNumber}</td>
                    <td>{item.rfqNumber || ""}</td>
                    <td>{formatDateDdMmYyyy(item.date)}</td>
                    <td className="r">{item.packages}</td>
                    <td>{(item.fromCity || "").toUpperCase()}</td>
                    <td>{(item.toCity || "").toUpperCase()}</td>
                    <td>{(item.vehicleNumber || "").toUpperCase()}</td>
                    <td className="r">{item.weightKg || 0}</td>
                    <td className="r">{item.halting}</td>
                    <td className="r">{item.hamali}</td>
                    <td className="r">{item.freight}</td>
                    <td className="r">{item.rowTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Amount in Words + Total */}
            <table className="bill-summary-table">
              <tbody>
                <tr>
                  <td className="words-cell">
                    <strong>Amount in words :</strong>{" "}
                    {toTitleCase(numberToIndianWords(grandTotal))}
                  </td>
                  <td className="total-label-cell">TOTAL</td>
                  <td className="total-val-cell">{grandTotal.toFixed(2)}</td>
                </tr>
                <tr>
                  <td colSpan={3}>
                    <strong>Remarks :</strong> {bill.remarks || ""}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Bottom 2x2 Bank + Declaration + Signature Grid */}
            <table className="bill-footer-grid">
              <tbody>
                <tr>
                  <td className="bill-bank-cell">
                    <div className="bill-bank-title">Bank Account Details.</div>
                    <div><strong>Account Name :</strong> {org.accountName || orgUpper}</div>
                    <div><strong>Bank Name :</strong> {org.bankName || "—"}</div>
                    <div><strong>Address :</strong> {org.bankAddress || "—"}</div>
                    <div><strong>IFSC Code :</strong> {org.ifscCode || "—"}</div>
                    <div><strong>Account No. :</strong> {org.accountNo || "—"}</div>
                  </td>
                  <td className="bill-ack-cell">
                    Enclosed acknowledgement dully attested with seal and signature which please
                    acknowledge and pass the same of payment at your earlier convenience.
                  </td>
                </tr>
                <tr>
                  <td className="bill-gst-cell">
                    <div><strong>GSTIN :</strong> {org.gstin || "—"}</div>
                    <div><strong>PAN NO. :</strong> {derivedPan}</div>
                    <p>
                      The Consignor / Consignee is registered under GST will be directly making the
                      payment of the GST on Transportation.
                    </p>
                  </td>
                  <td className="bill-sign-cell">
                    <div className="bill-for-line">FOR {orgUpper}</div>
                    <div className="bill-prop-line">PROPRIETOR</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
