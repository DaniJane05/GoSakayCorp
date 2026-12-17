import { useState } from 'react';
import type { FleetState } from '../../types/fleet';
import { computeOwnerPayoutSummaries, roundCurrency } from '../../utils/fleetLogic';
import { formatCurrency } from '../../utils/format';
import { StatusBox } from '../StatusBox';

interface OwnerPayoutsViewProps {
  state: FleetState;
  onRemitAllForOwner: (ownerId: string) => void;
}

export function OwnerPayoutsView({ state, onRemitAllForOwner }: OwnerPayoutsViewProps) {
  const [confirmOwnerId, setConfirmOwnerId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const summaries = computeOwnerPayoutSummaries(state.owners, state.vehicles, state.payments);

  const grandGross = roundCurrency(summaries.reduce((s, r) => s + r.totalGross, 0));
  const grandCommission = roundCurrency(summaries.reduce((s, r) => s + r.totalCommission, 0));
  const grandPending = roundCurrency(summaries.reduce((s, r) => s + r.pendingNet, 0));
  const grandRemitted = roundCurrency(summaries.reduce((s, r) => s + r.remittedNet, 0));

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">Car Owner Payouts &amp; Remittances</h1>
        <p className="text-xs text-[#5B2C6F]">
          Automated breakdown of Gross Rental Paid, Company Commission Deducted, and Net Payout Due
          per Car Owner
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="bg-[#D4EFDF] border border-[#1E8449] text-[#145A32] px-3 py-2 text-xs font-bold flex items-center justify-between"
        >
          <span>{notice}</span>
          <button type="button" className="underline cursor-pointer" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">Total Gross Collected</div>
          <div className="text-lg font-bold text-[#1F122B] tabular-nums mt-0.5">
            {formatCurrency(grandGross)}
          </div>
        </div>
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">Total Company Commission</div>
          <div className="text-lg font-bold text-[#6A0DAD] tabular-nums mt-0.5">
            {formatCurrency(grandCommission)}
          </div>
        </div>
        <div className="bg-[#FCF3CF] border border-[#B7950B] p-3">
          <div className="text-[11px] font-bold text-[#7D6608]">Total Net Due (Pending)</div>
          <div className="text-lg font-bold text-[#7D6608] tabular-nums mt-0.5">
            {formatCurrency(grandPending)}
          </div>
        </div>
        <div className="bg-[#D4EFDF] border border-[#1E8449] p-3">
          <div className="text-[11px] font-bold text-[#145A32]">Total Remitted to Owners</div>
          <div className="text-lg font-bold text-[#145A32] tabular-nums mt-0.5">
            {formatCurrency(grandRemitted)}
          </div>
        </div>
      </div>

      <section className="box-panel">
        <div className="box-header-secondary">Payout Summary by Car Owner</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Car Owner</th>
                <th>Contact</th>
                <th>Payout Account</th>
                <th className="text-right">Vehicles</th>
                <th className="text-right">Gross Rental</th>
                <th className="text-right">Commission</th>
                <th className="text-right">Remitted</th>
                <th className="text-right">Pending Net Due</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((row, idx) => (
                <tr key={row.owner.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                  <td className="font-bold">{row.owner.fullName}</td>
                  <td className="font-code">{row.owner.phone}</td>
                  <td className="font-code">{row.owner.payoutAccount}</td>
                  <td className="text-right tabular-nums">{row.vehicleCount}</td>
                  <td className="text-right tabular-nums">{formatCurrency(row.totalGross)}</td>
                  <td className="text-right tabular-nums text-[#5B2C6F]">
                    {formatCurrency(row.totalCommission)}
                  </td>
                  <td className="text-right tabular-nums text-[#145A32]">
                    {formatCurrency(row.remittedNet)}
                  </td>
                  <td className="text-right tabular-nums font-bold">
                    {formatCurrency(row.pendingNet)}
                    {row.pendingCount > 0 && (
                      <div className="text-[10px] font-normal text-[#7D6608]">
                        ({row.pendingCount} pending)
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {row.pendingCount === 0 ? (
                      <StatusBox label="All Remitted" tone="green" />
                    ) : confirmOwnerId === row.owner.id ? (
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          className="btn-success btn-sm"
                          onClick={() => {
                            onRemitAllForOwner(row.owner.id);
                            setConfirmOwnerId(null);
                            setNotice(
                              `Marked all pending payouts (${formatCurrency(row.pendingNet)}) for ${row.owner.fullName} as Remitted.`,
                            );
                          }}
                        >
                          Confirm Remit
                        </button>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => setConfirmOwnerId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => setConfirmOwnerId(row.owner.id)}
                      >
                        Remit Pending
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
