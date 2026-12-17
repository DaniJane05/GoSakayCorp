import { useState } from 'react';
import type { FleetState } from '../../types/fleet';
import { getEffectiveVehicleStatus } from '../../utils/fleetLogic';
import { formatDateTime, formatDurationBetween } from '../../utils/format';
import { StatusBox, vehicleStatusTone } from '../StatusBox';

interface FleetLogsViewProps {
  state: FleetState;
  nowMs: number;
}

export function FleetLogsView({ state, nowMs }: FleetLogsViewProps) {
  const [vehicleFilter, setVehicleFilter] = useState('All');
  const [logFilter, setLogFilter] = useState<'All' | 'Active' | 'Overdue' | 'Completed'>('All');

  const vehicleMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));

  const logs = [...state.logs]
    .sort((a, b) => Date.parse(b.timeIn) - Date.parse(a.timeIn))
    .filter((log) => {
      if (vehicleFilter !== 'All' && log.vehicleId !== vehicleFilter) return false;
      const isActive = log.timeOut === null;
      const isOverdue = isActive
        ? getEffectiveVehicleStatus(log, nowMs) === 'Overdue'
        : log.wasOverdue;
      if (logFilter === 'Active') return isActive;
      if (logFilter === 'Overdue') return isOverdue;
      if (logFilter === 'Completed') return !isActive;
      return true;
    });

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">Fleet Usage Logs (Time In / Time Out)</h1>
      </div>

      <div className="box-panel p-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-56">
          <label htmlFor="log-vehicle" className="field-label">
            Filter by Vehicle
          </label>
          <select
            id="log-vehicle"
            className="field-input"
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
          >
            <option value="All">All Vehicles</option>
            {state.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.unitId} ({v.plateNumber})
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-52">
          <label htmlFor="log-status" className="field-label">
            Log Status
          </label>
          <select
            id="log-status"
            className="field-input"
            value={logFilter}
            onChange={(e) =>
              setLogFilter(e.target.value as 'All' | 'Active' | 'Overdue' | 'Completed')
            }
          >
            <option value="All">All Logs</option>
            <option value="Active">Currently Active</option>
            <option value="Overdue">Overdue / Returned Late</option>
            <option value="Completed">Completed Shifts</option>
          </select>
        </div>
      </div>

      <div className="box-panel">
        <div className="box-header-secondary">Usage Log Records ({logs.length})</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Log ID</th>
                <th>Unit ID</th>
                <th>Plate No.</th>
                <th>Driver</th>
                <th>Time In</th>
                <th>Expected Return</th>
                <th>Time Out</th>
                <th>Duration</th>
                <th>Status</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-[#5B2C6F] py-4">
                    No usage logs found.
                  </td>
                </tr>
              ) : (
                logs.map((log, idx) => {
                  const v = vehicleMap.get(log.vehicleId);
                  const d = driverMap.get(log.driverId);
                  const isActive = log.timeOut === null;
                  const liveStatus = isActive ? getEffectiveVehicleStatus(log, nowMs) : null;
                  return (
                    <tr
                      key={log.id}
                      className={
                        liveStatus === 'Overdue'
                          ? 'bg-[#FADBD8]'
                          : idx % 2 === 1
                            ? 'bg-[#F4ECF7]'
                            : 'bg-white'
                      }
                    >
                      <td className="font-code">{log.id}</td>
                      <td className="font-code font-bold">{v ? v.unitId : '—'}</td>
                      <td className="font-code">{v ? v.plateNumber : '—'}</td>
                      <td>{d ? d.fullName : '—'}</td>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(log.timeIn)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(log.dueAt)}
                      </td>
                      <td className="tabular-nums whitespace-nowrap">
                        {formatDateTime(log.timeOut)}
                      </td>
                      <td className="tabular-nums">
                        {formatDurationBetween(log.timeIn, log.timeOut)}
                      </td>
                      <td>
                        {liveStatus ? (
                          <StatusBox label={liveStatus} tone={vehicleStatusTone(liveStatus)} />
                        ) : (
                          <StatusBox
                            label={log.wasOverdue ? 'Returned Late' : 'Returned On Time'}
                            tone={log.wasOverdue ? 'yellow' : 'green'}
                          />
                        )}
                      </td>
                      <td>{log.overdueNote || '—'}</td>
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
