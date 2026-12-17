import type { CarOwner, Driver, FleetLog, RentalPayment, Vehicle } from '../types/fleet';
import {
  getActiveLogForVehicle,
  getEffectiveVehicleStatus,
  getLastLogForVehicle,
  getOverdueMinutes,
  roundCurrency,
} from '../utils/fleetLogic';
import { formatCurrency, formatDateTime, formatOverdueDuration } from '../utils/format';
import { SimulatedGpsMap } from './SimulatedGpsMap';
import { maintenanceTone, StatusBox, vehicleStatusTone } from './StatusBox';

interface OwnerPortalProps {
  vehicle: Vehicle;
  owner: CarOwner;
  assignedDriver: Driver | null;
  drivers: Driver[];
  logs: FleetLog[];
  payments: RentalPayment[];
  nowMs: number;
  onRefreshGps: () => void;
  onLogout: () => void;
}

export function OwnerPortal({
  vehicle,
  owner,
  assignedDriver,
  drivers,
  logs,
  payments,
  nowMs,
  onRefreshGps,
  onLogout,
}: OwnerPortalProps) {
  const activeLog = getActiveLogForVehicle(logs, vehicle.id);
  const lastLog = getLastLogForVehicle(logs, vehicle.id);
  const status = getEffectiveVehicleStatus(activeLog, nowMs);
  const overdueMins = getOverdueMinutes(activeLog, nowMs);

  const driverMap = new Map(drivers.map((d) => [d.id, d]));

  const vehiclePayments = payments
    .filter((p) => p.vehicleId === vehicle.id)
    .sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));

  let totalGross = 0;
  let totalCommission = 0;
  let pendingNet = 0;
  let remittedNet = 0;

  for (const p of vehiclePayments) {
    totalGross += p.grossAmount;
    totalCommission += p.commissionAmount;
    if (p.payoutStatus === 'Remitted') {
      remittedNet += p.netOwnerPayout;
    } else {
      pendingNet += p.netOwnerPayout;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4ECF7]">
      <header className="bg-[#5B2C6F] text-white border-b-4 border-[#3B185F] px-4 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold">
              GoSakay Corp PH &mdash; Car Owner Portal
            </h1>
            <p className="text-xs text-[#E8DAEF]">
              Owner: <strong>{owner.fullName}</strong> &middot; Plate Number:{' '}
              <strong className="font-code">{vehicle.plateNumber}</strong>
            </p>
          </div>
          <button type="button" className="btn-secondary btn-sm" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 space-y-5">
        {status === 'Overdue' && activeLog && (
          <div
            role="alert"
            className="bg-[#FADBD8] border-2 border-[#C0392B] text-[#78281F] px-3 py-2.5 text-xs"
          >
            <strong>OVERDUE ALERT:</strong> Your vehicle was expected back at{' '}
            <strong>{formatDateTime(activeLog.dueAt)}</strong> ({formatOverdueDuration(overdueMins)}
            ).{' '}
            {assignedDriver
              ? `Assigned driver: ${assignedDriver.fullName} (${assignedDriver.phone}).`
              : 'Please contact fleet dispatch.'}
          </div>
        )}

        {/* Vehicle & Current Driver Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <section className="box-panel">
            <div className="box-header-secondary">Enrolled Vehicle Information</div>
            <div className="p-3 overflow-x-auto">
              <table className="text-xs">
                <tbody>
                  <tr className="bg-white">
                    <td className="font-bold text-[#3B185F] w-2/5">Plate Number</td>
                    <td className="font-code font-bold">{vehicle.plateNumber}</td>
                  </tr>
                  <tr className="bg-[#F4ECF7]">
                    <td className="font-bold text-[#3B185F]">Unit ID</td>
                    <td className="font-code">{vehicle.unitId}</td>
                  </tr>
                  <tr className="bg-white">
                    <td className="font-bold text-[#3B185F]">Vehicle</td>
                    <td>
                      {vehicle.year} {vehicle.model} ({vehicle.color})
                    </td>
                  </tr>
                  <tr className={status === 'Overdue' ? 'bg-[#FADBD8]' : 'bg-[#F4ECF7]'}>
                    <td className="font-bold text-[#3B185F]">Current Status</td>
                    <td>
                      <StatusBox label={status} tone={vehicleStatusTone(status)} />
                    </td>
                  </tr>
                  <tr className="bg-white">
                    <td className="font-bold text-[#3B185F]">Maintenance Status</td>
                    <td>
                      <StatusBox
                        label={vehicle.maintenanceStatus}
                        tone={maintenanceTone(vehicle.maintenanceStatus)}
                      />
                    </td>
                  </tr>
                  <tr className="bg-[#F4ECF7]">
                    <td className="font-bold text-[#3B185F]">Rental Rate</td>
                    <td className="tabular-nums">
                      {formatCurrency(vehicle.rentalRate)} / {vehicle.allowedHours} hrs
                    </td>
                  </tr>
                  <tr className="bg-white">
                    <td className="font-bold text-[#3B185F]">Last Time In</td>
                    <td className="tabular-nums">{formatDateTime(lastLog?.timeIn)}</td>
                  </tr>
                  <tr className="bg-[#F4ECF7]">
                    <td className="font-bold text-[#3B185F]">Last Time Out</td>
                    <td className="tabular-nums">
                      {activeLog ? 'Currently Out' : formatDateTime(lastLog?.timeOut)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="box-panel">
            <div className="box-header-secondary">Currently Assigned Driver</div>
            <div className="p-3 space-y-3">
              {assignedDriver ? (
                <table className="text-xs">
                  <tbody>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F] w-2/5">Driver Full Name</td>
                      <td className="font-bold">{assignedDriver.fullName}</td>
                    </tr>
                    <tr className="bg-[#F4ECF7]">
                      <td className="font-bold text-[#3B185F]">Contact Number</td>
                      <td className="font-code">{assignedDriver.phone}</td>
                    </tr>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F]">License Number</td>
                      <td className="font-code">{assignedDriver.licenseNumber}</td>
                    </tr>
                    <tr className="bg-[#F4ECF7]">
                      <td className="font-bold text-[#3B185F]">Assigned Schedule</td>
                      <td>{assignedDriver.schedule}</td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="bg-[#F4ECF7] border border-[#D2B4DE] p-3 text-xs text-[#4A235A]">
                  No driver is currently assigned to this vehicle.
                </div>
              )}

              <table className="text-xs">
                <thead>
                  <tr>
                    <th colSpan={2}>Owner Payout Account on File</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white">
                    <td className="font-bold text-[#3B185F] w-2/5">Owner Name</td>
                    <td>{owner.fullName}</td>
                  </tr>
                  <tr className="bg-[#F4ECF7]">
                    <td className="font-bold text-[#3B185F]">Contact</td>
                    <td>{owner.phone}</td>
                  </tr>
                  <tr className="bg-white">
                    <td className="font-bold text-[#3B185F]">Payout Account</td>
                    <td className="font-code">{owner.payoutAccount}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Live GPS Map Box */}
        <section>
          <SimulatedGpsMap
            plateNumber={vehicle.plateNumber}
            unitId={vehicle.unitId}
            status={status}
            gps={vehicle.gps}
            onRefreshGps={onRefreshGps}
          />
        </section>

        {/* Earnings & Payouts */}
        <section className="box-panel">
          <div className="box-header">Vehicle Earnings &amp; Payouts</div>
          <div className="p-3 space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#F4ECF7] border border-[#8E44AD] p-2.5">
                <div className="text-[11px] font-bold text-[#4A235A]">Total Gross Rental</div>
                <div className="text-base font-bold text-[#1F122B] tabular-nums mt-0.5">
                  {formatCurrency(roundCurrency(totalGross))}
                </div>
              </div>
              <div className="bg-[#F4ECF7] border border-[#8E44AD] p-2.5">
                <div className="text-[11px] font-bold text-[#4A235A]">Company Commission</div>
                <div className="text-base font-bold text-[#5B2C6F] tabular-nums mt-0.5">
                  {formatCurrency(roundCurrency(totalCommission))}
                </div>
              </div>
              <div className="bg-[#FCF3CF] border border-[#B7950B] p-2.5">
                <div className="text-[11px] font-bold text-[#7D6608]">Pending Net Payout</div>
                <div className="text-base font-bold text-[#7D6608] tabular-nums mt-0.5">
                  {formatCurrency(roundCurrency(pendingNet))}
                </div>
              </div>
              <div className="bg-[#D4EFDF] border border-[#1E8449] p-2.5">
                <div className="text-[11px] font-bold text-[#145A32]">Total Remitted</div>
                <div className="text-base font-bold text-[#145A32] tabular-nums mt-0.5">
                  {formatCurrency(roundCurrency(remittedNet))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="text-xs">
                <thead>
                  <tr>
                    <th>Date Paid</th>
                    <th>Driver</th>
                    <th>Payment Method</th>
                    <th>Reference No.</th>
                    <th className="text-right">Gross Paid</th>
                    <th className="text-right">Commission</th>
                    <th className="text-right">Net Payout</th>
                    <th>Payout Status</th>
                    <th>Remitted Date</th>
                  </tr>
                </thead>
                <tbody>
                  {vehiclePayments.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center text-[#5B2C6F] py-3">
                        No rental payments recorded for this vehicle yet.
                      </td>
                    </tr>
                  ) : (
                    vehiclePayments.map((p, idx) => {
                      const drv = driverMap.get(p.driverId);
                      return (
                        <tr key={p.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                          <td className="tabular-nums whitespace-nowrap">
                            {formatDateTime(p.paidAt)}
                          </td>
                          <td>{drv ? drv.fullName : '—'}</td>
                          <td>{p.method}</td>
                          <td className="font-code">{p.referenceNumber}</td>
                          <td className="text-right tabular-nums">
                            {formatCurrency(p.grossAmount)}
                          </td>
                          <td className="text-right tabular-nums text-[#5B2C6F]">
                            {formatCurrency(p.commissionAmount)}
                          </td>
                          <td className="text-right tabular-nums font-bold">
                            {formatCurrency(p.netOwnerPayout)}
                          </td>
                          <td>
                            <StatusBox
                              label={p.payoutStatus}
                              tone={p.payoutStatus === 'Remitted' ? 'green' : 'yellow'}
                            />
                          </td>
                          <td className="tabular-nums whitespace-nowrap">
                            {formatDateTime(p.remittedAt)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
