import { numberToIndianWords } from "../utils/numberToWords";

function formatDateDdMmYyyy(isoDate) {
  if (!isoDate) return "";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export default function VoucherPrint({ voucher, activeOrg, onClose }) {
  const org = activeOrg || {};
  const orgUpper = (org.orgName || "").toUpperCase();
  const isReceipt = voucher.voucherType === "Receipt";
  const refBadge = voucher.challanNumber
    ? `Challan No.: ${voucher.challanNumber}`
    : voucher.billNumber
      ? `Bill No.: ${voucher.billNumber}`
      : voucher.lrNumber
        ? `LR No.: ${voucher.lrNumber}`
        : "General Cashbook Entry";

  return (
    <div className="print-modal-overlay" role="dialog" aria-modal="true" aria-label="Voucher Print">
      <div className="print-modal-container">
        <div className="print-modal-toolbar no-print">
          <div>
            <strong>
              {voucher.voucherType} Voucher — {voucher.voucherNumber}
            </strong>
            <span className="sub-text">
              {voucher.partyName} • ₹{Number(voucher.amount || 0).toLocaleString("en-IN")}
            </span>
          </div>

          <div className="print-toolbar-actions">
            <button type="button" className="primary-btn inline-primary" onClick={() => window.print()}>
              Print Voucher
            </button>
            <button type="button" className="secondary-btn compact-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div className="challan-print-area">
          <div className="challan-print-sheet">
            <div className="challan-print-head">
              <div className="challan-print-logo">
                {org.logoDataUrl ? (
                  <img src={org.logoDataUrl} alt="" className="challan-logo-img" />
                ) : (
                  org.shortCode || ""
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
                <div className="challan-print-title">
                  {isReceipt ? "CASH / BANK RECEIPT VOUCHER" : "PAYMENT / EXPENSE VOUCHER"}
                </div>
              </div>
            </div>

            <table className="challan-print-grid">
              <tbody>
                <tr>
                  <td>
                    <strong>Voucher No.:</strong> {voucher.voucherNumber}
                  </td>
                  <td>
                    <strong>Date:</strong> {formatDateDdMmYyyy(voucher.date)}
                  </td>
                  <td>
                    <strong>Payment Mode:</strong> {voucher.paymentMode}
                  </td>
                </tr>
                <tr>
                  <td colSpan={2}>
                    <strong>{isReceipt ? "Received From:" : "Paid To:"}</strong> {voucher.partyName}
                  </td>
                  <td>
                    <strong>Category:</strong> {voucher.category}
                  </td>
                </tr>
                <tr>
                  <td colSpan={2}>
                    <strong>Reference:</strong> {refBadge}
                  </td>
                  <td>
                    <strong>Vehicle:</strong> {voucher.vehicleNumber || "—"}
                  </td>
                </tr>
                <tr>
                  <td colSpan={3}>
                    <strong>Particulars / Narration:</strong>{" "}
                    {voucher.narration || `${voucher.category} (${voucher.partyName})`}
                  </td>
                </tr>
                <tr>
                  <td colSpan={2}>
                    <strong>Amount in words:</strong> {numberToIndianWords(voucher.amount)}
                  </td>
                  <td className="num">
                    <strong style={{ fontSize: "14px" }}>
                      ₹{Number(voucher.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="challan-print-sign-row" style={{ marginTop: "24px" }}>
              <span>{isReceipt ? "Deposited By" : "Receiver Signature"}</span>
              <span>Cashier / Accounts</span>
              <span>for {orgUpper || "AUTHORISED"} • MANAGER</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
