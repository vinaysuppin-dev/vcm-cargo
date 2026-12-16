const ONES = [
  "",
  "ONE",
  "TWO",
  "THREE",
  "FOUR",
  "FIVE",
  "SIX",
  "SEVEN",
  "EIGHT",
  "NINE",
  "TEN",
  "ELEVEN",
  "TWELVE",
  "THIRTEEN",
  "FOURTEEN",
  "FIFTEEN",
  "SIXTEEN",
  "SEVENTEEN",
  "EIGHTEEN",
  "NINETEEN",
];

const TENS = [
  "",
  "",
  "TWENTY",
  "THIRTY",
  "FORTY",
  "FIFTY",
  "SIXTY",
  "SEVENTY",
  "EIGHTY",
  "NINETY",
];

function twoDigitsToWords(num) {
  if (num === 0) return "";
  if (num < 20) return ONES[num];
  const ten = Math.floor(num / 10);
  const one = num % 10;
  return `${TENS[ten]}${one ? ` ${ONES[one]}` : ""}`.trim();
}

function threeDigitsToWords(num) {
  const hundred = Math.floor(num / 100);
  const rem = num % 100;
  const parts = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} HUNDRED`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(" ");
}

export function numberToIndianWords(amount) {
  const value = Math.round(Math.max(0, Number(amount) || 0));
  if (value === 0) return "ZERO ONLY";

  const crores = Math.floor(value / 10000000);
  const lakhs = Math.floor((value % 10000000) / 100000);
  const thousands = Math.floor((value % 100000) / 1000);
  const rest = value % 1000;

  const parts = [];
  if (crores > 0) parts.push(`${twoDigitsToWords(crores)} CRORE`);
  if (lakhs > 0) parts.push(`${twoDigitsToWords(lakhs)} LAKH`);
  if (thousands > 0) parts.push(`${twoDigitsToWords(thousands)} THOUSAND`);
  if (rest > 0) parts.push(threeDigitsToWords(rest));

  return `${parts.join(" ")} ONLY`;
}
