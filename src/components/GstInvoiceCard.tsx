import { useState } from 'react';
import { FileText, Printer, Receipt } from 'lucide-react';
import {
  calculateInclusiveGst,
  formatInr,
  GST_SUPPLIER_PLACEHOLDERS,
  STATE_GST_CODES,
} from '@/lib/gst';

export interface GstInvoiceProps {
  planTitle: string;
  description: string;
  sacCode: '998314' | '998519';
  grossAmountInr: number;
  recipientName?: string;
  recipientEmail?: string;
  defaultState?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  paymentStatus?: string;
  transactionRef?: string;
  compactBreakdownOnly?: boolean;
}

const PLACE_OF_SUPPLY_OPTIONS = Object.keys(STATE_GST_CODES);

export function GstPriceBreakdownStrip({
  grossAmountInr,
  sacCode,
  placeOfSupplyState = 'Delhi',
  label,
}: {
  grossAmountInr: number;
  sacCode: '998314' | '998519';
  placeOfSupplyState?: string;
  label?: string;
}) {
  const gst = calculateInclusiveGst({
    grossAmountInr,
    placeOfSupplyState,
    sacCode,
  });

  return (
    <div className="rounded-xl border border-[#C5DEC9] bg-[#F8F7F1] p-3.5 text-xs text-[#29332D]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[#214C38]">
          {label ? `${label} — ` : ''}₹{grossAmountInr} (Inclusive of 18% GST)
        </span>
        <span className="rounded-md border border-[#DCE6DE] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#4C5D53]">
          SAC {gst.sacCode}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#DCE6DE] pt-2 sm:grid-cols-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[#5A6C62]">Taxable Value</p>
          <p className="font-mono font-bold text-[#29332D]">{formatInr(gst.taxableValueInr)}</p>
        </div>
        {gst.supplyType === 'INTRA_DELHI' ? (
          <>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#5A6C62]">9% CGST (Delhi)</p>
              <p className="font-mono font-bold text-[#29332D]">{formatInr(gst.cgstAmountInr)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#5A6C62]">9% SGST (Delhi)</p>
              <p className="font-mono font-bold text-[#29332D]">{formatInr(gst.sgstAmountInr)}</p>
            </div>
          </>
        ) : (
          <div className="col-span-2">
            <p className="text-[10px] uppercase tracking-wider text-[#5A6C62]">
              18% IGST (Inter-State · {gst.placeOfSupply})
            </p>
            <p className="font-mono font-bold text-[#29332D]">{formatInr(gst.igstAmountInr)}</p>
          </div>
        )}
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[#5A6C62]">Total Payable</p>
          <p className="font-mono font-extrabold text-[#214C38]">{formatInr(gst.grossAmountInr)}</p>
        </div>
      </div>
    </div>
  );
}

export function Rule46TaxInvoiceCard({
  planTitle,
  description,
  sacCode,
  grossAmountInr,
  recipientName = 'Registered Nurse',
  recipientEmail = '',
  defaultState = 'Delhi',
  invoiceNumber,
  invoiceDate,
  paymentStatus = 'Proforma / Tax Invoice Preview',
  transactionRef,
}: GstInvoiceProps) {
  const [selectedState, setSelectedState] = useState(
    PLACE_OF_SUPPLY_OPTIONS.includes(defaultState) ? defaultState : 'Delhi'
  );

  const gst = calculateInclusiveGst({
    grossAmountInr,
    placeOfSupplyState: selectedState,
    sacCode,
    sacDescription: description,
  });

  const displayInvNo = invoiceNumber || `MDK/${sacCode}/${new Date().getFullYear()}/0001`;
  const displayDate = invoiceDate || new Date().toISOString().slice(0, 10);

  return (
    <div className="rounded-2xl border border-[#DCE6DE] bg-white p-5 text-xs text-[#29332D] shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4F1E7] pb-3.5">
        <div>
          <div className="flex items-center gap-1.5 text-[#214C38]">
            <Receipt className="h-4 w-4" />
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Tax Invoice · Rule 46 CGST Rules, 2017
            </span>
          </div>
          <h3 className="mt-1 font-display text-base font-bold text-[#29332D]">
            {GST_SUPPLIER_PLACEHOLDERS.legalEntityName}
          </h3>
          <p className="text-[11px] text-[#4C5D53]">{GST_SUPPLIER_PLACEHOLDERS.registeredAddress}</p>
          <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#214C38]">
            Supplier GSTIN: {GST_SUPPLIER_PLACEHOLDERS.gstin} · State: Delhi (07)
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="text-left sm:text-right">
            <p className="font-mono font-bold text-[#29332D]">Invoice No: {displayInvNo}</p>
            <p className="text-[11px] text-[#4C5D53]">Date: {displayDate}</p>
            <p className="text-[11px] font-semibold text-[#214C38]">{paymentStatus}</p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE6DE] bg-[#F8F7F1] px-3 text-[11px] font-semibold text-[#214C38] hover:bg-[#E4F1E7] cursor-pointer print:hidden"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Recipient & Place of Supply Selector */}
      <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F8F7F1] p-3.5 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">Billed To (Recipient)</p>
          <p className="mt-1 font-bold text-[#29332D]">{recipientName}</p>
          {recipientEmail && <p className="text-[11px] text-[#4C5D53]">{recipientEmail}</p>}
          {transactionRef && <p className="mt-1 font-mono text-[11px] text-[#4C5D53]">Txn Ref: {transactionRef}</p>}
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A6C62]">
            Place of Supply (Determines CGST/SGST vs IGST)
          </label>
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-[#DCE6DE] bg-white px-2.5 text-xs font-semibold text-[#29332D] print:hidden"
          >
            {PLACE_OF_SUPPLY_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st} ({STATE_GST_CODES[st]}) {st === 'Delhi' || st === 'Delhi NCR' ? '— Intra-State 9%+9%' : '— Inter-State 18% IGST'}
              </option>
            ))}
          </select>
          <p className="mt-1 font-mono text-[11px] text-[#214C38]">
            Place of Supply: {gst.placeOfSupply} (Code {gst.placeOfSupplyCode}) ·{' '}
            {gst.supplyType === 'INTRA_DELHI' ? 'Intra-State (Delhi)' : 'Inter-State (Outside Delhi)'}
          </p>
        </div>
      </div>

      {/* Rule 46 Line Item Table */}
      <div className="overflow-x-auto rounded-xl border border-[#DCE6DE]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#E4F1E7]/70 text-[11px] font-bold text-[#214C38]">
            <tr>
              <th className="px-3 py-2">Service Description</th>
              <th className="px-3 py-2 font-mono">SAC</th>
              <th className="px-3 py-2 text-right">Taxable Value</th>
              {gst.supplyType === 'INTRA_DELHI' ? (
                <>
                  <th className="px-3 py-2 text-right">CGST (9%)</th>
                  <th className="px-3 py-2 text-right">SGST (9%)</th>
                </>
              ) : (
                <th className="px-3 py-2 text-right">IGST (18%)</th>
              )}
              <th className="px-3 py-2 text-right">Total (INR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF2EE]">
            <tr>
              <td className="px-3 py-2.5">
                <p className="font-bold text-[#29332D]">{planTitle}</p>
                <p className="text-[11px] text-[#4C5D53]">{description}</p>
              </td>
              <td className="px-3 py-2.5 font-mono font-semibold">{gst.sacCode}</td>
              <td className="px-3 py-2.5 text-right font-mono">{formatInr(gst.taxableValueInr)}</td>
              {gst.supplyType === 'INTRA_DELHI' ? (
                <>
                  <td className="px-3 py-2.5 text-right font-mono">{formatInr(gst.cgstAmountInr)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatInr(gst.sgstAmountInr)}</td>
                </>
              ) : (
                <td className="px-3 py-2.5 text-right font-mono">{formatInr(gst.igstAmountInr)}</td>
              )}
              <td className="px-3 py-2.5 text-right font-mono font-extrabold text-[#214C38]">
                {formatInr(gst.grossAmountInr)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#E4F1E7]/45 px-3.5 py-2.5 text-[11px] text-[#4C5D53]">
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-[#214C38]" />
          Tax payable under Reverse Charge: <strong>No</strong> · All prices are <strong>Inclusive of 18% GST</strong>.
        </span>
        <span className="font-mono font-bold text-[#214C38]">Grand Total: {formatInr(gst.grossAmountInr)}</span>
      </div>
    </div>
  );
}
