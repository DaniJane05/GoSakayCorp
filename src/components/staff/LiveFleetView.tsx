import { useRef, useState } from 'react';
import type { FleetState, VehicleStatus } from '../../types/fleet';
import {
  getActiveLogForVehicle,
  getEffectiveVehicleStatus,
  getLastLogForVehicle,
  getOverdueMinutes,
} from '../../utils/fleetLogic';
import { formatDateTime, formatOverdueDuration } from '../../utils/format';
import { maintenanceTone, StatusBox, vehicleStatusTone } from '../StatusBox';
import { FleetGpsMap } from './FleetGpsMap';

interface LiveFleetViewProps {
  state: FleetState;
  nowMs: number;
  onForceTimeOut: (vehicleId: string) => void;
  onRefreshAllGps: () => void;
}

export function LiveFleetView({
  state,
  nowMs,
  onForceTimeOut,
  onRefreshAllGps,
}: LiveFleetViewProps) {
  const [statusFilter, setStatusFilter] = useState<VehicleStatus | 'All'>('All');
  const [search, setSearch] = useState('');
  const [confirmVehicleId, setConfirmVehicleId] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [centerRequestKey, setCenterRequestKey] = useState(0);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  const handleLocateVehicle = (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    setCenterRequestKey((prev) => prev + 1);
    mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));

  const rows = state.vehicles
    .map((v) => {
      const activeLog = getActiveLogForVehicle(state.logs, v.id);
      const lastLog = getLastLogForVehicle(state.logs, v.id);
      const status = getEffectiveVehicleStatus(activeLog, nowMs);
      const drv = v.assignedDriverId ? driverMap.get(v.assignedDriverId) : null;
      const activeDrv = activeLog ? driverMap.get(activeLog.driverId) : drv;
      return {
        vehicle: v,
        activeLog,
        lastLog,
        status,
        driver: activeDrv ?? null,
        overdueMins: getOverdueMinutes(activeLog, nowMs),
      };
    })
    .filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return [
        r.vehicle.unitId,
        r.vehicle.plateNumber,
        r.vehicle.model,
        r.driver?.fullName ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">Live Fleet Monitoring</h1>
        <span className="text-xs text-[#5B2C6F]">
          Showing {rows.length} of {state.vehicles.length} enrolled vehicles
        </span>
      </div>

      <div className="box-panel p-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <label htmlFor="fleet-search" className="field-label">
            Search Unit / Plate / Driver
          </label>
          <input
            id="fleet-search"
            type="text"
            className="field-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. UNIT-103 or Carlo"
          />
        </div>
        <div className="w-full sm:w-48">
          <label htmlFor="fleet-status" className="field-label">
            Filter by Status
          </label>
          <select
            id="fleet-status"
            className="field-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as VehicleStatus | 'All')}
          >
            <option value="All">All Statuses</option>
            <option value="In Garage">In Garage</option>
            <option value="Out">Out</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>
      </div>

      <div ref={mapContainerRef}>
        <FleetGpsMap
          items={rows.map((r) => ({
            vehicle: r.vehicle,
            driver: r.driver,
            status: r.status,
          }))}
          selectedVehicleId={selectedVehicleId}
          centerRequestKey={centerRequestKey}
          onSelectVehicle={setSelectedVehicleId}
          onRefreshAllGps={onRefreshAllGps}
        />
      </div>

      <div className="box-panel">
        <div className="box-header-secondary">Live Vehicle Status Table</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Unit ID</th>
                <th>Plate Number</th>
                <th>Vehicle Model</th>
                <th>Assigned Driver</th>
                <th>Time In</th>
                <th>Expected Return</th>
                <th>Time Out</th>
                <th>Status</th>
                <th>Maintenance</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-[#5B2C6F] py-4">
                    No vehicles match the selected filter.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr
                    key={r.vehicle.id}
                    className={
                      r.status === 'Overdue'
                        ? 'bg-[#FADBD8]'
                        : idx % 2 === 1
                          ? 'bg-[#F4ECF7]'
                          : 'bg-white'
                    }
                  >
                    <td className="font-code font-bold whitespace-nowrap">{r.vehicle.unitId}</td>
                    <td className="font-code whitespace-nowrap">{r.vehicle.plateNumber}</td>
                    <td>{r.vehicle.model}</td>
                    <td>
                      {r.driver ? (
                        <div>
                          <div className="font-bold">{r.driver.fullName}</div>
                          <div className="text-[11px] text-[#5B2C6F] font-code whitespace-nowrap">
                            {r.driver.phone}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#6C5B7B]">Unassigned</span>
                      )}
                    </td>
                    <td className="tabular-nums whitespace-nowrap">
                      {formatDateTime(r.lastLog?.timeIn)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap">
                      {r.activeLog ? formatDateTime(r.activeLog.dueAt) : '—'}
                    </td>
                    <td className="tabular-nums whitespace-nowrap">
                      {r.activeLog ? '—' : formatDateTime(r.lastLog?.timeOut)}
                    </td>
                    <td>
                      <StatusBox label={r.status} tone={vehicleStatusTone(r.status)} />
                      {r.status === 'Overdue' && (
                        <div className="text-[11px] font-bold text-[#78281F] mt-0.5">
                          {formatOverdueDuration(r.overdueMins)}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBox
                        label={r.vehicle.maintenanceStatus}
                        tone={maintenanceTone(r.vehicle.maintenanceStatus)}
                      />
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          onClick={() => handleLocateVehicle(r.vehicle.id)}
                          aria-label={`Locate ${r.vehicle.unitId} on GPS map`}
                        >
                          Locate
                        </button>
                        {r.activeLog ? (
                          confirmVehicleId === r.vehicle.id ? (
                            <>
                              <button
                                type="button"
                                className="btn-danger btn-sm"
                                onClick={() => {
                                  onForceTimeOut(r.vehicle.id);
                                  setConfirmVehicleId(null);
                                }}
                              >
                                Confirm Return
                              </button>
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => setConfirmVehicleId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => setConfirmVehicleId(r.vehicle.id)}
                            >
                              Record Time Out
                            </button>
                          )
                        ) : (
                          <span className="text-[11px] text-[#6C5B7B] text-center">In Garage</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
