import { useState, type FormEvent } from 'react';
import {
  PAYMENT_METHODS,
  type FleetState,
  type PaymentMethod,
  type PayoutStatus,
  type StaffRole,
  type VerificationStatus,
} from '../../types/fleet';
import {
  calculateCommission,
  filterPayments,
  roundCurrency,
} from '../../utils/fleetLogic';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { StatusBox } from '../StatusBox';

interface PaymentsViewProps {
  state: FleetState;
  role: StaffRole;
  onLogPayment: (
    vehicleId: string,
    driverId: string,
    method: PaymentMethod,
    referenceNumber: string,
    grossAmount: number,
  ) => void;
  onVerifyPayment: (paymentId: string) => void;
  onMarkRemitted: (paymentId: string) => void;
}

export function PaymentsView({
  state,
  role,
  onLogPayment,
  onVerifyPayment,
  onMarkRemitted,
}: PaymentsViewProps) {
  const canLogOrVerify = role === 'Super Admin' || role === 'Admin';
  const canRemit = role === 'Super Admin' || role === 'Accounting';

  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'All'>('All');
  const [payoutFilter, setPayoutFilter] = useState<PayoutStatus | 'All'>('All');
  const [verifyFilter, setVerifyFilter] = useState<VerificationStatus | 'All'>('All');
  const [search, setSearch] = useState('');

  // Log payment form state
  const [showLogForm, setShowLogForm] = useState(false);
  const firstVehicle = state.vehicles[0];
  const [formVehicleId, setFormVehicleId] = useState(firstVehicle?.id ?? '');
  const [formDriverId, setFormDriverId] = useState(firstVehicle?.assignedDriverId ?? '');
  const [formMethod, setFormMethod] = useState<PaymentMethod>('Cash');
  const [formRef, setFormRef] = useState('');
  const [formAmount, setFormAmount] = useState(String(firstVehicle?.rentalRate ?? 1200));
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const vehicleMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));
  const ownerMap = new Map(state.owners.map((o) => [o.id, o]));

  const filtered = filterPayments(
    state.payments,
    state.vehicles,
    state.drivers,
    state.owners,
    {
      method: methodFilter,
      payoutStatus: payoutFilter,
      verificationStatus: verifyFilter,
      search,
    },
  );

  const totalGross = roundCurrency(filtered.reduce((s, p) => s + p.grossAmount, 0));
  const totalCommission = roundCurrency(filtered.reduce((s, p) => s + p.commissionAmount, 0));
  const totalNet = roundCurrency(filtered.reduce((s, p) => s + p.netOwnerPayout, 0));
  const totalPendingRemit = roundCurrency(
    filtered
      .filter((p) => p.payoutStatus === 'Pending')
      .reduce((s, p) => s + p.netOwnerPayout, 0),
  );

  const parsedAmount = Number(formAmount);
  const preview = calculateCommission(Number.isFinite(parsedAmount) ? parsedAmount : 0, state.settings);

  const handleVehicleChange = (nextId: string) => {
    setFormVehicleId(nextId);
    const v = vehicleMap.get(nextId);
    if (v) {
      setFormDriverId(v.assignedDriverId ?? '');
      setFormAmount(String(v.rentalRate));
    }
  };

  const handleLogSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!formVehicleId) {
      setFormError('Please select a vehicle.');
      return;
    }
    if (!formDriverId) {
      setFormError('Please select a driver.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid rental amount greater than zero.');
      return;
    }
    const cleanRef = formRef.trim();
    if (formMethod !== 'Cash' && cleanRef.length < 4) {
      setFormError(`Please enter a ${formMethod} reference number (at least 4 characters).`);
      return;
    }
    const finalRef = cleanRef || `CASH-${Date.now().toString().slice(-6)}`;
    onLogPayment(formVehicleId, formDriverId, formMethod, finalRef, parsedAmount);
    setFormError(null);
    setFormRef('');
    setShowLogForm(false);
    setNotice(`Verified rental payment recorded (${formMethod}, Ref: ${finalRef}).`);
  };

  const pageTitle =
    role === 'Accounting'
      ? 'Financial Ledger (Driver Rental Payments)'
      : role === 'Admin'
        ? 'Verify & Log Rental Payments'
        : 'Payments & Financial Ledger';

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-[#3B185F]">{pageTitle}</h1>
          <p className="text-xs text-[#5B2C6F]">
            Current commission setting:{' '}
            <strong>
              {state.settings.commissionType === 'percentage'
                ? `${state.settings.commissionValue}% of gross rental`
                : `${formatCurrency(state.settings.commissionValue)} fixed per rental`}
            </strong>
          </p>
        </div>
        {canLogOrVerify && (
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => setShowLogForm((prev) => !prev)}
          >
            {showLogForm ? 'Hide Payment Form' : '+ Log Rental Payment'}
          </button>
        )}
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

      {canLogOrVerify && showLogForm && (
        <section className="box-panel">
          <div className="box-header-secondary">Record &amp; Verify Rental Payment for Driver</div>
          <form onSubmit={handleLogSubmit} className="p-3 space-y-3" noValidate>
            {formError && (
              <div
                role="alert"
                className="bg-[#FADBD8] border border-[#C0392B] text-[#78281F] px-2.5 py-2 text-xs font-bold"
              >
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="log-pay-vehicle" className="field-label">
                  Vehicle
                </label>
                <select
                  id="log-pay-vehicle"
                  className="field-input"
                  value={formVehicleId}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                >
                  <option value="">-- Select --</option>
                  {state.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.unitId} ({v.plateNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="log-pay-driver" className="field-label">
                  Driver
                </label>
                <select
                  id="log-pay-driver"
                  className="field-input"
                  value={formDriverId}
                  onChange={(e) => setFormDriverId(e.target.value)}
                >
                  <option value="">-- Select --</option>
                  {state.drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="log-pay-method" className="field-label">
                  Payment Method
                </label>
                <select
                  id="log-pay-method"
                  className="field-input"
                  value={formMethod}
                  onChange={(e) => setFormMethod(e.target.value as PaymentMethod)}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="log-pay-amount" className="field-label">
                  Gross Rental Paid (₱)
                </label>
                <input
                  id="log-pay-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  className="field-input tabular-nums"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="log-pay-ref" className="field-label">
                  {formMethod === 'Cash' ? 'Receipt No. (Optional)' : 'Reference Number'}
                </label>
                <input
                  id="log-pay-ref"
                  type="text"
                  className="field-input font-code"
                  value={formRef}
                  onChange={(e) => setFormRef(e.target.value)}
                  placeholder="e.g. GC-123456"
                />
              </div>
            </div>

            <div className="bg-[#F4ECF7] border border-[#D2B4DE] p-2 text-xs flex flex-wrap gap-4">
              <span>
                Gross: <strong className="tabular-nums">{formatCurrency(preview.grossAmount)}</strong>
              </span>
              <span>
                Company Commission:{' '}
                <strong className="tabular-nums text-[#5B2C6F]">
                  {formatCurrency(preview.commissionAmount)}
                </strong>
              </span>
              <span>
                Net Payout to Owner:{' '}
                <strong className="tabular-nums text-[#145A32]">
                  {formatCurrency(preview.netOwnerPayout)}
                </strong>
              </span>
            </div>

            <div className="flex gap-2">
              <button type="submit" className="btn-primary btn-sm">
                Save Verified Payment
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setShowLogForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Summary Boxes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">Filtered Gross Paid</div>
          <div className="text-lg font-bold text-[#1F122B] tabular-nums mt-0.5">
            {formatCurrency(totalGross)}
          </div>
        </div>
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">Company Commission</div>
          <div className="text-lg font-bold text-[#6A0DAD] tabular-nums mt-0.5">
            {formatCurrency(totalCommission)}
          </div>
        </div>
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">Net Owner Earnings</div>
          <div className="text-lg font-bold text-[#145A32] tabular-nums mt-0.5">
            {formatCurrency(totalNet)}
          </div>
        </div>
        <div className="bg-[#FCF3CF] border border-[#B7950B] p-3">
          <div className="text-[11px] font-bold text-[#7D6608]">Pending Remittance</div>
          <div className="text-lg font-bold text-[#7D6608] tabular-nums mt-0.5">
            {formatCurrency(totalPendingRemit)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="box-panel p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label htmlFor="pay-filter-method" className="field-label">
            Payment Method
          </label>
          <select
            id="pay-filter-method"
            className="field-input"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as PaymentMethod | 'All')}
          >
            <option value="All">All Payment Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pay-filter-payout" className="field-label">
            Owner Payout Status
          </label>
          <select
            id="pay-filter-payout"
            className="field-input"
            value={payoutFilter}
            onChange={(e) => setPayoutFilter(e.target.value as PayoutStatus | 'All')}
          >
            <option value="All">All Payout Statuses</option>
            <option value="Pending">Pending Remittance</option>
            <option value="Remitted">Remitted</option>
          </select>
        </div>
        <div>
          <label htmlFor="pay-filter-verify" className="field-label">
            Verification Status
          </label>
          <select
            id="pay-filter-verify"
            className="field-input"
            value={verifyFilter}
            onChange={(e) => setVerifyFilter(e.target.value as VerificationStatus | 'All')}
          >
            <option value="All">All</option>
            <option value="Pending Verification">Pending Verification</option>
            <option value="Verified">Verified</option>
          </select>
        </div>
        <div>
          <label htmlFor="pay-filter-search" className="field-label">
            Search Ref / Unit / Driver / Owner
          </label>
          <input
            id="pay-filter-search"
            type="text"
            className="field-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. GC-802 or UNIT-101"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <div className="box-panel">
        <div className="box-header-secondary">
          Rental Payment Transactions ({filtered.length})
        </div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Date Paid</th>
                <th>Unit / Plate</th>
                <th>Driver</th>
                <th>Car Owner</th>
                <th>Method</th>
                <th>Reference No.</th>
                <th className="text-right">Gross Paid</th>
                <th className="text-right">Commission</th>
                <th className="text-right">Net Payout</th>
                <th>Verification</th>
                <th>Owner Payout</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="text-center text-[#5B2C6F] py-4">
                    No payments match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((p, idx) => {
                  const v = vehicleMap.get(p.vehicleId);
                  const d = driverMap.get(p.driverId);
                  const o = ownerMap.get(p.ownerId);
                  return (
                    <tr key={p.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(p.paidAt)}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="font-code font-bold">{v?.unitId ?? '—'}</div>
                        <div className="font-code text-[11px] text-[#5B2C6F]">
                          {v?.plateNumber ?? ''}
                        </div>
                      </td>
                      <td>{d?.fullName ?? '—'}</td>
                      <td>{o?.fullName ?? '—'}</td>
                      <td className="whitespace-nowrap">{p.method}</td>
                      <td className="font-code whitespace-nowrap">{p.referenceNumber}</td>
                      <td className="text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(p.grossAmount)}
                      </td>
                      <td className="text-right tabular-nums text-[#5B2C6F] whitespace-nowrap">
                        {formatCurrency(p.commissionAmount)}
                        <div className="text-[10px]">
                          {p.commissionType === 'percentage'
                            ? `(${p.commissionRate}%)`
                            : '(fixed)'}
                        </div>
                      </td>
                      <td className="text-right tabular-nums font-bold whitespace-nowrap">
                        {formatCurrency(p.netOwnerPayout)}
                      </td>
                      <td>
                        <StatusBox
                          label={p.verificationStatus}
                          tone={p.verificationStatus === 'Verified' ? 'green' : 'yellow'}
                        />
                      </td>
                      <td>
                        <StatusBox
                          label={p.payoutStatus}
                          tone={p.payoutStatus === 'Remitted' ? 'green' : 'yellow'}
                        />
                        {p.remittedAt && (
                          <div className="text-[10px] text-[#5B2C6F] tabular-nums mt-0.5">
                            {formatDateTime(p.remittedAt)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          {canLogOrVerify && p.verificationStatus === 'Pending Verification' && (
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => {
                                onVerifyPayment(p.id);
                                setNotice(`Payment ${p.referenceNumber} marked as Verified.`);
                              }}
                              aria-label={`Verify payment ${p.referenceNumber}`}
                            >
                              Verify
                            </button>
                          )}
                          {canRemit && p.payoutStatus === 'Pending' && (
                            <button
                              type="button"
                              className="btn-success btn-sm"
                              onClick={() => {
                                onMarkRemitted(p.id);
                                setNotice(`Owner payout for ${p.referenceNumber} marked as Remitted.`);
                              }}
                              aria-label={`Mark payment ${p.referenceNumber} as Remitted`}
                            >
                              Mark Remitted
                            </button>
                          )}
                          {((!canLogOrVerify || p.verificationStatus === 'Verified') &&
                            (!canRemit || p.payoutStatus === 'Remitted')) && (
                            <span className="text-[#6C5B7B]">Done</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
