export type GstSupplyType = 'INTRA_DELHI' | 'INTER_STATE';

export interface GstBreakdown {
  grossAmountInr: number;
  taxableValueInr: number;
  gstRatePercent: number;
  totalGstInr: number;
  cgstRatePercent: number;
  cgstAmountInr: number;
  sgstRatePercent: number;
  sgstAmountInr: number;
  igstRatePercent: number;
  igstAmountInr: number;
  supplyType: GstSupplyType;
  placeOfSupply: string;
  placeOfSupplyCode: string;
  sacCode: string;
  sacDescription: string;
}

export const GST_SUPPLIER_PLACEHOLDERS = {
  legalEntityName: '[LEGAL ENTITY NAME — MARUTI DREAMKITS]',
  registeredAddress: '[REGISTERED OFFICE ADDRESS, NEW DELHI — 1100XX, INDIA]',
  gstin: '[07XXXXX0000X1ZX — 15-DIGIT GSTIN]',
  supplierState: 'Delhi',
  supplierStateCode: '07',
  supportEmail: '[SUPPORT EMAIL — support@marutidreamkits.com]',
  supportPhone: '[SUPPORT PHONE — +91-XXXXXXXXXX]',
  grievanceOfficerName: '[GRIEVANCE OFFICER NAME — TO BE UPDATED]',
  grievanceOfficerEmail: '[GRIEVANCE EMAIL — grievance@marutidreamkits.com]',
  grievanceOfficerPhone: '[GRIEVANCE PHONE — +91-XXXXXXXXXX]',
  privacyEmail: '[PRIVACY / DATA ERASURE EMAIL — privacy@marutidreamkits.com]',
} as const;

export const SAC_CODES = {
  NURSE_PRO_PLAN: {
    code: '998314',
    title: 'Nurse Pro Monthly Subscription Plan',
    description: 'Digital network subscription & expanded monthly care opportunity access (Inclusive of 18% GST)',
    grossInr: 299,
  },
  VERIFIED_BADGE: {
    code: '998519',
    title: 'Maruti Dreamkits Verified Badge Assessment',
    description: 'In-person credential verification & practical clinical competency assessment fee (Inclusive of 18% GST)',
    grossInr: 500,
  },
} as const;

export const STATE_GST_CODES: Record<string, string> = {
  'Delhi': '07',
  'Delhi NCR': '07',
  'Andhra Pradesh': '37',
  'Assam': '18',
  'Bihar': '10',
  'Chhattisgarh': '22',
  'Goa': '30',
  'Gujarat': '24',
  'Haryana': '06',
  'Himachal Pradesh': '02',
  'Jharkhand': '20',
  'Karnataka': '29',
  'Kerala': '32',
  'Madhya Pradesh': '23',
  'Maharashtra': '27',
  'Odisha': '21',
  'Punjab': '03',
  'Rajasthan': '08',
  'Tamil Nadu': '33',
  'Telangana': '36',
  'Uttar Pradesh': '09',
  'Uttarakhand': '05',
  'West Bengal': '19',
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function isDelhiPlaceOfSupply(stateName?: string | null): boolean {
  const normalized = String(stateName || '').trim().toLowerCase();
  return normalized === 'delhi' || normalized === 'delhi ncr' || normalized === 'new delhi' || normalized === '07';
}

/**
 * Splits a GST-inclusive INR price (18% GST) into exact Taxable Value + CGST/SGST (Delhi) or IGST (Outside Delhi).
 */
export function calculateInclusiveGst(params: {
  grossAmountInr: number;
  placeOfSupplyState?: string | null;
  sacCode: '998314' | '998519' | string;
  sacDescription?: string;
}): GstBreakdown {
  const gross = round2(Math.max(0, Number(params.grossAmountInr) || 0));
  const taxable = round2(gross / 1.18);
  const totalGst = round2(gross - taxable);

  const delhi = isDelhiPlaceOfSupply(params.placeOfSupplyState);
  const placeOfSupply = (params.placeOfSupplyState || 'Delhi').trim() || 'Delhi';
  const placeOfSupplyCode = STATE_GST_CODES[placeOfSupply] || (delhi ? '07' : '99');

  if (delhi) {
    const cgst = round2(totalGst / 2);
    const sgst = round2(totalGst - cgst);
    return {
      grossAmountInr: gross,
      taxableValueInr: taxable,
      gstRatePercent: 18,
      totalGstInr: totalGst,
      cgstRatePercent: 9,
      cgstAmountInr: cgst,
      sgstRatePercent: 9,
      sgstAmountInr: sgst,
      igstRatePercent: 0,
      igstAmountInr: 0,
      supplyType: 'INTRA_DELHI',
      placeOfSupply: 'Delhi',
      placeOfSupplyCode: '07',
      sacCode: params.sacCode,
      sacDescription: params.sacDescription || '',
    };
  }

  return {
    grossAmountInr: gross,
    taxableValueInr: taxable,
    gstRatePercent: 18,
    totalGstInr: totalGst,
    cgstRatePercent: 0,
    cgstAmountInr: 0,
    sgstRatePercent: 0,
    sgstAmountInr: 0,
    igstRatePercent: 18,
    igstAmountInr: totalGst,
    supplyType: 'INTER_STATE',
    placeOfSupply,
    placeOfSupplyCode,
    sacCode: params.sacCode,
    sacDescription: params.sacDescription || '',
  };
}

export function formatInr(amount: number): string {
  return `₹${amount.toFixed(2)}`;
}
