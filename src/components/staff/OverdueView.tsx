import { useState } from 'react';
import type { FleetState } from '../../types/fleet';
import {
  getActiveLogForVehicle,
  getEffectiveVehicleStatus,
  getOverdueMinutes,
} from '../../utils/fleetLogic';
import { formatDateTime, formatOverdueDuration } from '../../utils/format';
import { StatusBox } from '../StatusBox';

interface OverdueViewProps {
  state: FleetState;
  nowMs: number;
  onUpdateOverdueNote: (logId: string, note: string) => void;
  onForceTimeOut: (vehicleId: string) => void;
}

export function OverdueView({
  state,
  nowMs,
  onUpdateOverdueNote,
  onForceTimeOut,
}: OverdueViewProps) {
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [confirmVehicleId, setConfirmVehicleId] = useState<string | null>(null);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);

  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));
  const vehicleMap = new Map(state.vehicles.map((v) => [v.id, v]));

  const overdueActive = state.vehicles
    .map((v) => {
      const activeLog = getActiveLogForVehicle(state.logs, v.id);
      if (!activeLog) return null;
      if (getEffectiveVehicleStatus(activeLog, nowMs) !== 'Overdue') return null;
      return {
        vehicle: v,
        log: activeLog,
        driver: driverMap.get(activeLog.driverId) ?? null,
        overdueMins: getOverdueMinutes(activeLog, nowMs),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.overdueMins - a.overdueMins);

  const lateHistory = state.logs
    .filter((l) => l.timeOut !== null && l.wasOverdue)
    .sort((a, b) => Date.parse(b.timeOut!) - Date.parse(a.timeOut!));

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#C0392B] pb-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[#78281F]">Overdue Management</h1>
        <span className="text-xs font-bold text-[#922B21]">
          Active Overdue Vehicles: {overdueActive.length}
        </span>
      </div>

      <section className="box-panel border-[#C0392B]">
        <div className="bg-[#922B21] text-white font-bold px-3 py-2 text-xs">
          Currently Overdue Vehicles (Action Required)
        </div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Unit ID</th>
                <th>Plate No.</th>
                <th>Driver &amp; Contact</th>
                <th>Time In</th>
                <th>Due Return</th>
                <th>Overdue Duration</th>
                <th>Follow-up Note</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {overdueActive.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-[#145A32] py-4 font-bold">
                    All checked-out vehicles are currently within their allowed rental duration.
                  </td>
                </tr>
              ) : (
                overdueActive.map((item) => {
                  const draft = noteDrafts[item.log.id] ?? item.log.overdueNote ?? '';
                  return (
                    <tr key={item.log.id} className="bg-[#FADBD8]">
                      <td className="font-code font-bold">{item.vehicle.unitId}</td>
                      <td className="font-code">{item.vehicle.plateNumber}</td>
                      <td>
                        <div className="font-bold">{item.driver?.fullName ?? '—'}</div>
                        <div className="font-code text-[11px]">{item.driver?.phone ?? '—'}</div>
                      </td>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(item.log.timeIn)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap font-bold text-[#78281F]">
                        {formatDateTime(item.log.dueAt)}
                      </td>
                      <td>
                        <StatusBox label={formatOverdueDuration(item.overdueMins)} tone="red" />
                      </td>
                      <td className="min-w-[200px]">
                        <div className="flex gap-1">
                          <input
                            type="text"
                            aria-label={`Follow-up note for ${item.vehicle.unitId}`}
                            className="field-input text-xs py-1"
                            value={draft}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [item.log.id]: e.target.value }))
                            }
                            placeholder="Add dispatch note..."
                          />
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => {
                              onUpdateOverdueNote(item.log.id, draft);
                              setSavedLogId(item.log.id);
                              window.setTimeout(() => setSavedLogId(null), 2000);
                            }}
                          >
                            Save
                          </button>
                        </div>
                        {savedLogId === item.log.id && (
                          <div className="text-[10px] font-bold text-[#145A32] mt-0.5">
                            Note saved.
                          </div>
                        )}
                      </td>
                      <td>
                        {confirmVehicleId === item.vehicle.id ? (
                          <div className="flex flex-col gap-1">
                            <button
                              type="button"
                              className="btn-danger btn-sm"
                              onClick={() => {
                                onForceTimeOut(item.vehicle.id);
                                setConfirmVehicleId(null);
                              }}
                            >
                              Confirm Time Out
                            </button>
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => setConfirmVehicleId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-danger btn-sm"
                            onClick={() => setConfirmVehicleId(item.vehicle.id)}
                          >
                            Mark Returned
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="box-panel">
        <div className="box-header-secondary">Past Overdue / Late Return Logs ({lateHistory.length})</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Unit ID</th>
                <th>Driver</th>
                <th>Due Return</th>
                <th>Actual Time Out</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {lateHistory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-[#5B2C6F] py-3">
                    No past late returns recorded.
                  </td>
                </tr>
              ) : (
                lateHistory.map((log, idx) => {
                  const v = vehicleMap.get(log.vehicleId);
                  const d = driverMap.get(log.driverId);
                  return (
                    <tr key={log.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                      <td className="font-code font-bold">{v ? v.unitId : '—'}</td>
                      <td>{d ? d.fullName : '—'}</td>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(log.dueAt)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(log.timeOut)}
                      </td>
                      <td>{log.overdueNote || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
