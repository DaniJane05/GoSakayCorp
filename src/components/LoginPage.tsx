import { useState, type FormEvent } from 'react';

type PortalTab = 'staff' | 'driver' | 'owner';

interface LoginPageProps {
  onStaffLogin: (username: string, password: string) => string | null;
  onDriverLogin: (unitId: string, pin: string) => string | null;
  onOwnerLogin: (plateNumber: string, pin: string) => string | null;
  onResetDemo: () => void;
}

export function LoginPage({
  onStaffLogin,
  onDriverLogin,
  onOwnerLogin,
  onResetDemo,
}: LoginPageProps) {
  const [tab, setTab] = useState<PortalTab>('staff');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [unitId, setUnitId] = useState('');
  const [driverPin, setDriverPin] = useState('');

  const [plateNumber, setPlateNumber] = useState('');
  const [ownerPin, setOwnerPin] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const switchTab = (next: PortalTab) => {
    setTab(next);
    setError(null);
  };

  const handleStaffSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = onStaffLogin(username, password);
    setError(err);
  };

  const handleDriverSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = onDriverLogin(unitId, driverPin);
    setError(err);
  };

  const handleOwnerSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = onOwnerLogin(plateNumber, ownerPin);
    setError(err);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4ECF7]">
      <header className="bg-[#5B2C6F] text-white border-b-4 border-[#3B185F] px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight">GoSakay Corp PH</h1>
            <p className="text-xs text-[#E8DAEF]">
              Rental Fleet Management &amp; Vehicle Usage Tracking Portal
            </p>
          </div>
          <div className="text-xs text-[#E8DAEF]">
            Vehicle Status &middot; Pre-Rental Payments &middot; Owner Payouts
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch w-full">
          {/* Login Box */}
          <section className="lg:col-span-7 box-panel" aria-label="Portal Access">
            <div className="box-header">Portal Access</div>

            <div
              role="tablist"
              aria-label="Login Portal Type"
              className="grid grid-cols-3 border-b border-[#8E44AD] bg-[#E8DAEF]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'staff'}
                onClick={() => switchTab('staff')}
                className={`py-2.5 px-2 text-xs font-bold border-r border-[#8E44AD] cursor-pointer ${
                  tab === 'staff'
                    ? 'bg-white text-[#4A235A] underline'
                    : 'bg-[#E8DAEF] text-[#3B185F] hover:bg-[#D2B4DE]'
                }`}
              >
                Staff Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'driver'}
                onClick={() => switchTab('driver')}
                className={`py-2.5 px-2 text-xs font-bold border-r border-[#8E44AD] cursor-pointer ${
                  tab === 'driver'
                    ? 'bg-white text-[#4A235A] underline'
                    : 'bg-[#E8DAEF] text-[#3B185F] hover:bg-[#D2B4DE]'
                }`}
              >
                Driver Quick Access
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'owner'}
                onClick={() => switchTab('owner')}
                className={`py-2.5 px-2 text-xs font-bold cursor-pointer ${
                  tab === 'owner'
                    ? 'bg-white text-[#4A235A] underline'
                    : 'bg-[#E8DAEF] text-[#3B185F] hover:bg-[#D2B4DE]'
                }`}
              >
                Car Owner Quick Access
              </button>
            </div>

            <div className="p-4">
              {error && (
                <div
                  role="alert"
                  className="mb-4 bg-[#FADBD8] border border-[#C0392B] text-[#78281F] px-3 py-2 text-xs font-bold"
                >
                  {error}
                </div>
              )}

              {tab === 'staff' && (
                <form onSubmit={handleStaffSubmit} className="space-y-3" noValidate>
                  <p className="text-xs text-[#4A235A] bg-[#F4ECF7] border border-[#D2B4DE] p-2">
                    For <strong>Super Admin</strong>, <strong>Admin</strong>, and{' '}
                    <strong>Accounting</strong> employees only.
                  </p>
                  <div>
                    <label htmlFor="staff-username" className="field-label">
                      Username
                    </label>
                    <input
                      id="staff-username"
                      type="text"
                      className="field-input"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Enter username"
                      autoComplete="username"
                    />
                  </div>
                  <div>
                    <label htmlFor="staff-password" className="field-label">
                      Password
                    </label>
                    <input
                      id="staff-password"
                      type="password"
                      className="field-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      autoComplete="current-password"
                    />
                  </div>
                  <button type="submit" className="btn-primary w-full">
                    Log In to Staff Dashboard
                  </button>
                </form>
              )}

              {tab === 'driver' && (
                <form onSubmit={handleDriverSubmit} className="space-y-3" noValidate>
                  <p className="text-xs text-[#4A235A] bg-[#F4ECF7] border border-[#D2B4DE] p-2">
                    No password required. Enter your assigned <strong>Unit ID</strong> and{' '}
                    <strong>PIN</strong> to pay rental fees, Time In / Time Out, or report vehicle
                    issues.
                  </p>
                  <div>
                    <label htmlFor="driver-unit" className="field-label">
                      Assigned Unit ID
                    </label>
                    <input
                      id="driver-unit"
                      type="text"
                      className="field-input font-code"
                      value={unitId}
                      onChange={(e) => setUnitId(e.target.value)}
                      placeholder="Enter assigned Unit ID"
                    />
                  </div>
                  <div>
                    <label htmlFor="driver-pin" className="field-label">
                      Driver PIN
                    </label>
                    <input
                      id="driver-pin"
                      type="password"
                      inputMode="numeric"
                      className="field-input font-code"
                      value={driverPin}
                      onChange={(e) => setDriverPin(e.target.value)}
                      placeholder="Enter driver PIN"
                    />
                  </div>
                  <button type="submit" className="btn-primary w-full">
                    Open Driver Portal
                  </button>
                </form>
              )}

              {tab === 'owner' && (
                <form onSubmit={handleOwnerSubmit} className="space-y-3" noValidate>
                  <p className="text-xs text-[#4A235A] bg-[#F4ECF7] border border-[#D2B4DE] p-2">
                    No password required. Enter your vehicle&apos;s <strong>Plate Number</strong>{' '}
                    and company-provided <strong>PIN</strong> to view live GPS tracking, assigned
                    driver, and rental payouts.
                  </p>
                  <div>
                    <label htmlFor="owner-plate" className="field-label">
                      Vehicle Plate Number
                    </label>
                    <input
                      id="owner-plate"
                      type="text"
                      className="field-input font-code"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value)}
                      placeholder="Enter vehicle Plate Number"
                    />
                  </div>
                  <div>
                    <label htmlFor="owner-pin" className="field-label">
                      Car Owner PIN
                    </label>
                    <input
                      id="owner-pin"
                      type="password"
                      inputMode="numeric"
                      className="field-input font-code"
                      value={ownerPin}
                      onChange={(e) => setOwnerPin(e.target.value)}
                      placeholder="Enter car owner PIN"
                    />
                  </div>
                  <button type="submit" className="btn-primary w-full">
                    Open Car Owner Portal
                  </button>
                </form>
              )}
            </div>
          </section>

          <section className="lg:col-span-5 box-panel" aria-label="How the System Works">
            <div className="box-header-secondary">System Workflow &amp; Rules</div>
            <div className="p-4 text-xs text-[#2E1049] space-y-2.5">
              <ol className="list-decimal pl-4 space-y-2 m-0">
                <li>
                  <strong>Vehicle Usage Only:</strong> Tracks enrolled car owners&apos; vehicles via{' '}
                  <strong>Time In / Time Out</strong> and status (<em>In Garage</em>, <em>Out</em>,{' '}
                  <em>Overdue</em>). No passenger or trip tracking.
                </li>
                <li>
                  <strong>Pay Before Time In:</strong> Drivers submit their rental fee (GCash, Maya,
                  GoTyme Bank, QR Ph, Cards, Bank Transfer, or Cash) to unlock <strong>Time In</strong>.
                </li>
                <li>
                  <strong>Commission &amp; Payouts:</strong> The system automatically deducts the
                  company commission and computes the net payout due to the car owner.
                </li>
                <li>
                  <strong>Role Portals:</strong> Staff manage operations or accounting, Drivers
                  notify Admin of vehicle breakdowns (repairs are arranged and covered by the
                  driver, not the company), and Car Owners monitor live simulated GPS and payouts.
                </li>
              </ol>
              <p className="pt-2 border-t border-[#D2B4DE] text-[11px] text-[#5B2C6F]">
                Need an account, Unit ID, or PIN? Contact your GoSakay Corp PH administrator or
                fleet dispatcher.
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="bg-[#E8DAEF] border-t border-[#8E44AD] px-4 py-2.5 text-xs text-[#3B185F]">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            GoSakay Corp PH &mdash; All changes are saved automatically in your browser.
          </span>
          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setConfirmReset(true)}
              >
                Reset Sample Data
              </button>
            ) : (
              <>
                <span className="font-bold text-[#78281F]">Restore default records?</span>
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
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
