import type { FleetState, StaffPage, StaffRole } from '../../types/fleet';
import {
  getActiveLogForVehicle,
  getEffectiveVehicleStatus,
  getOverdueMinutes,
  roundCurrency,
} from '../../utils/fleetLogic';
import { formatCurrency, formatDateTime, formatOverdueDuration } from '../../utils/format';
import { StatusBox, ticketStatusTone, urgencyTone, vehicleStatusTone } from '../StatusBox';

interface DashboardViewProps {
  state: FleetState;
  role: StaffRole;
  nowMs: number;
  onNavigate: (page: StaffPage) => void;
}

export function DashboardView({ state, role, nowMs, onNavigate }: DashboardViewProps) {
  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));
  const vehicleMap = new Map(state.vehicles.map((v) => [v.id, v]));

  let inGarage = 0;
  let out = 0;
  let overdue = 0;

  const overdueRows: {
    vehicleId: string;
    unitId: string;
    plateNumber: string;
    driverName: string;
    driverPhone: string;
    dueAt: string;
    overdueMins: number;
  }[] = [];

  for (const v of state.vehicles) {
    const activeLog = getActiveLogForVehicle(state.logs, v.id);
    const status = getEffectiveVehicleStatus(activeLog, nowMs);
    if (status === 'In Garage') inGarage++;
    else if (status === 'Out') out++;
    else {
      overdue++;
      if (activeLog) {
        const drv = driverMap.get(activeLog.driverId);
        overdueRows.push({
          vehicleId: v.id,
          unitId: v.unitId,
          plateNumber: v.plateNumber,
          driverName: drv ? drv.fullName : '—',
          driverPhone: drv ? drv.phone : '—',
          dueAt: activeLog.dueAt,
          overdueMins: getOverdueMinutes(activeLog, nowMs),
        });
      }
    }
  }

  const openTickets = state.tickets
    .filter((t) => t.status !== 'Resolved')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const pendingVerify = state.payments.filter(
    (p) => p.verificationStatus === 'Pending Verification',
  ).length;

  const pendingPayoutTotal = roundCurrency(
    state.payments
      .filter((p) => p.payoutStatus === 'Pending')
      .reduce((sum, p) => sum + p.netOwnerPayout, 0),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">{role} Dashboard</h1>
        <div className="text-xs text-[#5B2C6F]">
          Fleet overview &mdash; vehicle usage, overdue alerts, and driver repair notices
        </div>
      </div>

      {/* Summary Boxes */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">Total Vehicles</div>
          <div className="text-2xl font-bold text-[#1F122B] tabular-nums mt-1">
            {state.vehicles.length}
          </div>
        </div>
        <div className="bg-[#D4EFDF] border border-[#1E8449] p-3">
          <div className="text-[11px] font-bold text-[#145A32]">In Garage</div>
          <div className="text-2xl font-bold text-[#145A32] tabular-nums mt-1">{inGarage}</div>
        </div>
        <div className="bg-[#D6EAF8] border border-[#2874A6] p-3">
          <div className="text-[11px] font-bold text-[#1B4F72]">Out</div>
          <div className="text-2xl font-bold text-[#1B4F72] tabular-nums mt-1">{out}</div>
        </div>
        <div className="bg-[#FADBD8] border border-[#C0392B] p-3">
          <div className="text-[11px] font-bold text-[#78281F]">Overdue</div>
          <div className="text-2xl font-bold text-[#78281F] tabular-nums mt-1">{overdue}</div>
        </div>
        <div className="bg-[#FCF3CF] border border-[#B7950B] p-3">
          <div className="text-[11px] font-bold text-[#7D6608]">Repair Notices</div>
          <div className="text-2xl font-bold text-[#7D6608] tabular-nums mt-1">
            {openTickets.length}
          </div>
        </div>
        <div className="box-panel p-3">
          <div className="text-[11px] font-bold text-[#5B2C6F]">
            {role === 'Super Admin' ? 'Pending Payouts' : 'Unverified Pays'}
          </div>
          <div className="text-lg font-bold text-[#6A0DAD] tabular-nums mt-1.5">
            {role === 'Super Admin' ? formatCurrency(pendingPayoutTotal) : pendingVerify}
          </div>
        </div>
      </div>

      {/* Overdue Alerts Table */}
      <section className="box-panel">
        <div className="bg-[#922B21] text-white font-bold px-3 py-2 text-xs flex items-center justify-between gap-2">
          <span>Overdue Vehicle Alerts ({overdueRows.length})</span>
          <button
            type="button"
            className="bg-white text-[#78281F] border border-[#78281F] px-2 py-0.5 text-[11px] font-bold cursor-pointer"
            onClick={() => onNavigate('overdue')}
          >
            Open Overdue Management
          </button>
        </div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Unit ID</th>
                <th>Plate Number</th>
                <th>Driver</th>
                <th>Contact</th>
                <th>Expected Return</th>
                <th>Overdue By</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {overdueRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-[#145A32] py-3">
                    No overdue vehicles at the moment.
                  </td>
                </tr>
              ) : (
                overdueRows.map((row) => (
                  <tr key={row.vehicleId} className="bg-[#FADBD8]">
                    <td className="font-code font-bold">{row.unitId}</td>
                    <td className="font-code">{row.plateNumber}</td>
                    <td className="font-bold">{row.driverName}</td>
                    <td className="font-code">{row.driverPhone}</td>
                    <td className="tabular-nums whitespace-nowrap">
                      {formatDateTime(row.dueAt)}
                    </td>
                    <td className="font-bold text-[#78281F]">
                      {formatOverdueDuration(row.overdueMins)}
                    </td>
                    <td>
                      <StatusBox label="Overdue" tone="red" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* Quick Live Fleet */}
        <section className="box-panel">
          <div className="box-header-secondary flex items-center justify-between gap-2">
            <span>Live Fleet Summary</span>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onNavigate('live-fleet')}
            >
              View All
            </button>
          </div>
          <div className="p-3 overflow-x-auto">
            <table className="text-xs">
              <thead>
                <tr>
                  <th>Unit ID</th>
                  <th>Plate No.</th>
                  <th>Assigned Driver</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.vehicles.map((v, idx) => {
                  const drv = v.assignedDriverId ? driverMap.get(v.assignedDriverId) : null;
                  const activeLog = getActiveLogForVehicle(state.logs, v.id);
                  const status = getEffectiveVehicleStatus(activeLog, nowMs);
                  return (
                    <tr
                      key={v.id}
                      className={
                        status === 'Overdue'
                          ? 'bg-[#FADBD8]'
                          : idx % 2 === 1
                            ? 'bg-[#F4ECF7]'
                            : 'bg-white'
                      }
                    >
                      <td className="font-code font-bold">{v.unitId}</td>
                      <td className="font-code">{v.plateNumber}</td>
                      <td>{drv ? drv.fullName : 'Unassigned'}</td>
                      <td>
                        <StatusBox label={status} tone={vehicleStatusTone(status)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Active Repair Notices */}
        <section className="box-panel">
          <div className="box-header-secondary flex items-center justify-between gap-2">
            <span>Active Repair Notices ({openTickets.length})</span>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onNavigate('tickets')}
            >
              View Notices
            </button>
          </div>
          <div className="p-3 overflow-x-auto">
            <table className="text-xs">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Unit</th>
                  <th>Issue</th>
                  <th>Urgency</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {openTickets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-[#5B2C6F] py-3">
                      No active repair notices.
                    </td>
                  </tr>
                ) : (
                  openTickets.slice(0, 5).map((t, idx) => {
                    const v = vehicleMap.get(t.vehicleId);
                    return (
                      <tr key={t.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                        <td className="font-code font-bold">{t.id}</td>
                        <td className="font-code">{v ? v.unitId : '—'}</td>
                        <td>{t.issueType}</td>
                        <td>
                          <StatusBox label={t.urgency} tone={urgencyTone(t.urgency)} />
                        </td>
                        <td>
                          <StatusBox label={t.status} tone={ticketStatusTone(t.status)} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
