import { useState } from 'react';
import { SHIFT_SCHEDULES, type FleetState } from '../../types/fleet';
import { getActiveLogForVehicle, getEffectiveVehicleStatus } from '../../utils/fleetLogic';
import { StatusBox, vehicleStatusTone } from '../StatusBox';

interface AssignmentsViewProps {
  state: FleetState;
  nowMs: number;
  onAssignDriver: (vehicleId: string, driverId: string | null) => void;
  onUpdateDriverSchedule: (driverId: string, schedule: string) => void;
}

export function AssignmentsView({
  state,
  nowMs,
  onAssignDriver,
  onUpdateDriverSchedule,
}: AssignmentsViewProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const activeDrivers = state.drivers.filter((d) => d.active);

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">Driver Assignments &amp; Schedules</h1>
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

      <section className="box-panel">
        <div className="box-header-secondary">Vehicle-to-Driver Assignments</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Unit ID</th>
                <th>Plate Number</th>
                <th>Model</th>
                <th>Status</th>
                <th>Assigned Driver</th>
              </tr>
            </thead>
            <tbody>
              {state.vehicles.map((v, idx) => {
                const activeLog = getActiveLogForVehicle(state.logs, v.id);
                const status = getEffectiveVehicleStatus(activeLog, nowMs);
                return (
                  <tr key={v.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                    <td className="font-code font-bold">{v.unitId}</td>
                    <td className="font-code">{v.plateNumber}</td>
                    <td>{v.model}</td>
                    <td>
                      <StatusBox label={status} tone={vehicleStatusTone(status)} />
                    </td>
                    <td>
                      <select
                        aria-label={`Assign driver for ${v.unitId}`}
                        className="field-input max-w-xs"
                        value={v.assignedDriverId ?? ''}
                        onChange={(e) => {
                          const nextId = e.target.value || null;
                          onAssignDriver(v.id, nextId);
                          setNotice(`Updated driver assignment for ${v.unitId}.`);
                        }}
                      >
                        <option value="">-- Unassigned --</option>
                        {activeDrivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.fullName} ({d.phone})
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="box-panel">
        <div className="box-header-secondary">Driver Shift Schedules</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Driver Name</th>
                <th>Contact</th>
                <th>License No.</th>
                <th>Assigned Unit</th>
                <th>Status</th>
                <th>Shift Schedule</th>
              </tr>
            </thead>
            <tbody>
              {state.drivers.map((d, idx) => {
                const unit = state.vehicles.find((v) => v.assignedDriverId === d.id);
                return (
                  <tr key={d.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                    <td className="font-bold">{d.fullName}</td>
                    <td className="font-code">{d.phone}</td>
                    <td className="font-code">{d.licenseNumber}</td>
                    <td className="font-code">{unit ? unit.unitId : 'None'}</td>
                    <td>
                      <StatusBox
                        label={d.active ? 'Active' : 'Inactive'}
                        tone={d.active ? 'green' : 'gray'}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`Shift schedule for ${d.fullName}`}
                        className="field-input max-w-xs"
                        value={d.schedule}
                        onChange={(e) => {
                          onUpdateDriverSchedule(d.id, e.target.value);
                          setNotice(`Updated schedule for ${d.fullName}.`);
                        }}
                      >
                        {SHIFT_SCHEDULES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
