import { useState, type FormEvent } from 'react';
import type { CommissionType, SystemSettings } from '../../types/fleet';
import { calculateCommission } from '../../utils/fleetLogic';
import { formatCurrency } from '../../utils/format';

interface SettingsViewProps {
  settings: SystemSettings;
  onSaveSettings: (next: SystemSettings, applyToVehicles: boolean) => void;
  onResetDemo: () => void;
}

export function SettingsView({ settings, onSaveSettings, onResetDemo }: SettingsViewProps) {
  const [commissionType, setCommissionType] = useState<CommissionType>(settings.commissionType);
  const [commissionValue, setCommissionValue] = useState(String(settings.commissionValue));
  const [defaultRentalRate, setDefaultRentalRate] = useState(String(settings.defaultRentalRate));
  const [defaultAllowedHours, setDefaultAllowedHours] = useState(
    String(settings.defaultAllowedHours),
  );
  const [applyToVehicles, setApplyToVehicles] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const valNum = Number(commissionValue);
  const rateNum = Number(defaultRentalRate);
  const hoursNum = Number(defaultAllowedHours);

  const preview = calculateCommission(
    Number.isFinite(rateNum) && rateNum > 0 ? rateNum : 1200,
    {
      commissionType,
      commissionValue: Number.isFinite(valNum) ? valNum : 0,
    },
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!Number.isFinite(valNum) || valNum < 0) {
      setError('Commission value must be zero or greater.');
      return;
    }
    if (commissionType === 'percentage' && valNum > 100) {
      setError('Percentage commission cannot exceed 100%.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      setError('Default rental rate must be greater than zero.');
      return;
    }
    if (!Number.isFinite(hoursNum) || hoursNum <= 0) {
      setError('Default allowed rental hours must be greater than zero.');
      return;
    }

    onSaveSettings(
      {
        commissionType,
        commissionValue: valNum,
        defaultRentalRate: rateNum,
        defaultAllowedHours: hoursNum,
      },
      applyToVehicles,
    );
    setApplyToVehicles(false);
    setNotice('System settings saved successfully.');
  };

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">System Settings</h1>
        <p className="text-xs text-[#5B2C6F]">
          Configure company commission rates, default rental fees, and allowed rental duration
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-[#FADBD8] border border-[#C0392B] text-[#78281F] px-3 py-2 text-xs font-bold"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="bg-[#D4EFDF] border border-[#1E8449] text-[#145A32] px-3 py-2 text-xs font-bold"
        >
          {notice}
        </div>
      )}

      <section className="box-panel max-w-3xl">
        <div className="box-header-secondary">Commission &amp; Rental Rate Configuration</div>
        <form onSubmit={handleSubmit} className="p-4 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-comm-type" className="field-label">
                Commission Type
              </label>
              <select
                id="set-comm-type"
                className="field-input"
                value={commissionType}
                onChange={(e) => setCommissionType(e.target.value as CommissionType)}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Fee (₱)</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-comm-val" className="field-label">
                {commissionType === 'percentage' ? 'Commission Rate (%)' : 'Fixed Commission (₱)'}
              </label>
              <input
                id="set-comm-val"
                type="number"
                step="0.01"
                min="0"
                className="field-input tabular-nums"
                value={commissionValue}
                onChange={(e) => setCommissionValue(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="set-rate" className="field-label">
                Default Rental Rate (₱)
              </label>
              <input
                id="set-rate"
                type="number"
                step="1"
                min="1"
                className="field-input tabular-nums"
                value={defaultRentalRate}
                onChange={(e) => setDefaultRentalRate(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="set-hours" className="field-label">
                Default Allowed Duration (Hours)
              </label>
              <input
                id="set-hours"
                type="number"
                step="1"
                min="1"
                className="field-input tabular-nums"
                value={defaultAllowedHours}
                onChange={(e) => setDefaultAllowedHours(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#3B185F] cursor-pointer">
            <input
              type="checkbox"
              checked={applyToVehicles}
              onChange={(e) => setApplyToVehicles(e.target.checked)}
            />
            Also update all existing vehicles to use the new default rental rate and allowed hours
          </label>

          <div className="bg-[#F4ECF7] border border-[#8E44AD] p-3 text-xs space-y-1">
            <div className="font-bold text-[#4A235A]">Sample Calculation Preview (New Payments)</div>
            <div>
              Gross Rental Paid:{' '}
              <strong className="tabular-nums">{formatCurrency(preview.grossAmount)}</strong>
            </div>
            <div>
              Company Commission Deducted:{' '}
              <strong className="tabular-nums text-[#6A0DAD]">
                {formatCurrency(preview.commissionAmount)}
              </strong>
            </div>
            <div>
              Net Payout to Car Owner:{' '}
              <strong className="tabular-nums text-[#145A32]">
                {formatCurrency(preview.netOwnerPayout)}
              </strong>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            Save System Settings
          </button>
        </form>
      </section>

      <section className="box-panel max-w-3xl border-[#C0392B]">
        <div className="bg-[#922B21] text-white font-bold px-3 py-2 text-xs">
          Reset Demo Data
        </div>
        <div className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            Restore all accounts, vehicles, logs, payments, and tickets back to the initial sample
            records.
          </span>
          {!confirmReset ? (
            <button
              type="button"
              className="btn-danger btn-sm"
              onClick={() => setConfirmReset(true)}
            >
              Reset Sample Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-danger btn-sm"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                }}
              >
                Confirm Reset
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
