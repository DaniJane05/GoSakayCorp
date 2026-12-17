import { useEffect, useRef, useState } from 'react';
import type { Driver, Vehicle, VehicleStatus } from '../../types/fleet';
import { formatDateTime } from '../../utils/format';
import { MetroManilaLayers, projectMapCoord, SVG_H, SVG_W } from '../SimulatedGpsMap';
import { StatusBox, vehicleStatusTone } from '../StatusBox';

export interface FleetMapItem {
  vehicle: Vehicle;
  driver: Driver | null;
  status: VehicleStatus;
}

interface FleetGpsMapProps {
  items: FleetMapItem[];
  selectedVehicleId: string | null;
  centerRequestKey: number;
  onSelectVehicle: (vehicleId: string) => void;
  onRefreshAllGps: () => void;
}

const ZOOM_LEVELS = [1, 1.4, 1.9, 2.5];

const GARAGE_OFFSETS = [
  { dx: -24, dy: 24 },
  { dx: 24, dy: 24 },
  { dx: -24, dy: -26 },
  { dx: 24, dy: -26 },
  { dx: 0, dy: 42 },
  { dx: 0, dy: -42 },
];

export function FleetGpsMap({
  items,
  selectedVehicleId,
  centerRequestKey,
  onSelectVehicle,
  onRefreshAllGps,
}: FleetGpsMapProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [centered, setCentered] = useState(false);
  const [autoUpdate, setAutoUpdate] = useState(true);
  const refreshRef = useRef(onRefreshAllGps);

  useEffect(() => {
    refreshRef.current = onRefreshAllGps;
  }, [onRefreshAllGps]);

  useEffect(() => {
    if (!autoUpdate || collapsed) return;
    const timer = window.setInterval(() => {
      refreshRef.current();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoUpdate, collapsed]);

  useEffect(() => {
    if (centerRequestKey === 0) return;
    setCollapsed(false);
    setCentered(true);
    setZoomIdx((prev) => (prev === 0 ? 1 : prev));
  }, [centerRequestKey]);

  const selected =
    items.find((i) => i.vehicle.id === selectedVehicleId) ??
    items.find((i) => i.status === 'Overdue') ??
    items.find((i) => i.status === 'Out') ??
    items[0] ??
    null;

  // Offset parked vehicles sharing the garage coordinates so all markers stay clickable
  let garageCounter = 0;
  const positioned = items.map((item) => {
    const base = projectMapCoord(item.vehicle.gps.lat, item.vehicle.gps.lng);
    if (item.status === 'In Garage') {
      const off = GARAGE_OFFSETS[garageCounter % GARAGE_OFFSETS.length];
      garageCounter += 1;
      return { ...item, x: base.x + off.dx, y: base.y + off.dy };
    }
    return { ...item, x: base.x, y: base.y };
  });

  // Render non-selected first so the selected marker always sits on top
  const orderedMarkers = [...positioned].sort((a, b) => {
    if (selected && a.vehicle.id === selected.vehicle.id) return 1;
    if (selected && b.vehicle.id === selected.vehicle.id) return -1;
    return 0;
  });

  const selectedPos = selected
    ? positioned.find((p) => p.vehicle.id === selected.vehicle.id) ?? null
    : null;

  const zoom = ZOOM_LEVELS[zoomIdx];
  const viewW = SVG_W / zoom;
  const viewH = SVG_H / zoom;
  const targetX = centered && selectedPos ? selectedPos.x : SVG_W / 2;
  const targetY = centered && selectedPos ? selectedPos.y : SVG_H / 2;
  const vbX = Math.max(0, Math.min(SVG_W - viewW, targetX - viewW / 2));
  const vbY = Math.max(0, Math.min(SVG_H - viewH, targetY - viewH / 2));

  const outCount = items.filter((i) => i.status === 'Out').length;
  const overdueCount = items.filter((i) => i.status === 'Overdue').length;
  const garageCount = items.filter((i) => i.status === 'In Garage').length;

  return (
    <section className="box-panel" aria-label="Live Fleet GPS Map Tracking">
      <div className="box-header flex flex-wrap items-center justify-between gap-2">
        <span>
          Live Fleet GPS Map Tracking (Simulated) &mdash; {items.length} Vehicle
          {items.length === 1 ? '' : 's'}
        </span>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
        >
          {collapsed ? 'Show Map' : 'Hide Map'}
        </button>
      </div>

      {!collapsed && (
        <div className="p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4ECF7] border border-[#D2B4DE] p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <label htmlFor="map-select-vehicle" className="text-xs font-bold text-[#3B185F] mr-1">
                Focus Unit:
              </label>
              <select
                id="map-select-vehicle"
                className="field-input w-auto text-xs py-1 pr-6"
                value={selected?.vehicle.id ?? ''}
                onChange={(e) => {
                  if (!e.target.value) return;
                  onSelectVehicle(e.target.value);
                  setCentered(true);
                  setZoomIdx((prev) => (prev === 0 ? 1 : prev));
                }}
              >
                {items.length === 0 ? (
                  <option value="">No vehicles</option>
                ) : (
                  items.map((item) => (
                    <option key={item.vehicle.id} value={item.vehicle.id}>
                      {item.vehicle.unitId} ({item.status})
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  setZoomIdx((prev) => Math.min(ZOOM_LEVELS.length - 1, prev + 1));
                  if (selected) setCentered(true);
                }}
                disabled={zoomIdx === ZOOM_LEVELS.length - 1}
              >
                Zoom In (+)
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() =>
                  setZoomIdx((prev) => {
                    const next = Math.max(0, prev - 1);
                    if (next === 0) setCentered(false);
                    return next;
                  })
                }
                disabled={zoomIdx === 0}
              >
                Zoom Out (-)
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  setCentered(true);
                  setZoomIdx((prev) => (prev === 0 ? 1 : prev));
                }}
                disabled={!selected}
              >
                Center Selected
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  setZoomIdx(0);
                  setCentered(false);
                }}
              >
                Full Map
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-[#3B185F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoUpdate}
                  onChange={(e) => setAutoUpdate(e.target.checked)}
                />
                Auto-update (5s)
              </label>
              <button type="button" className="btn-primary btn-sm" onClick={onRefreshAllGps}>
                Refresh All GPS
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-8 border-2 border-[#5B2C6F] bg-[#F2EEF7] overflow-hidden">
              <svg
                viewBox={`${vbX} ${vbY} ${viewW} ${viewH}`}
                preserveAspectRatio="xMidYMid slice"
                className="w-full aspect-[640/380] block"
                role="img"
                aria-label={`Live fleet GPS map displaying ${items.length} vehicles across Metro Manila`}
              >
                <MetroManilaLayers />

                {orderedMarkers.map((item) => {
                  const isSelected = selected?.vehicle.id === item.vehicle.id;
                  const fill =
                    item.status === 'Overdue'
                      ? '#C0392B'
                      : item.status === 'Out'
                        ? '#1F618D'
                        : '#1E8449';
                  return (
                    <g
                      key={item.vehicle.id}
                      transform={`translate(${item.x}, ${item.y})`}
                      onClick={() => onSelectVehicle(item.vehicle.id)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${item.vehicle.unitId} on map (${item.status})`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectVehicle(item.vehicle.id);
                        }
                      }}
                    >
                      {isSelected && (
                        <rect
                          x="-14"
                          y="-14"
                          width="28"
                          height="28"
                          fill="none"
                          stroke="#F1C40F"
                          strokeWidth="3"
                        />
                      )}
                      <rect
                        x="-10"
                        y="-10"
                        width="20"
                        height="20"
                        fill={fill}
                        stroke="#FFFFFF"
                        strokeWidth={isSelected ? '2.5' : '1.5'}
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fontSize="9"
                        fill="#FFFFFF"
                        fontWeight="bold"
                      >
                        V
                      </text>
                      <rect
                        x="-32"
                        y="-27"
                        width="64"
                        height="14"
                        fill={isSelected ? '#6A0DAD' : '#1F122B'}
                        stroke={isSelected ? '#F1C40F' : '#FFFFFF'}
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="-17"
                        textAnchor="middle"
                        fontSize="8"
                        fill="#FFFFFF"
                        fontWeight="bold"
                      >
                        {item.vehicle.unitId}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="bg-white border-t border-[#BB8FCE] px-2.5 py-1.5 text-[11px] text-[#4A235A] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-3">
                  <span>
                    <strong className="inline-block w-3 h-3 bg-[#6A0DAD] align-middle mr-1" />
                    G = Main Garage
                  </span>
                  <span>
                    <strong className="inline-block w-3 h-3 bg-[#1E8449] align-middle mr-1" />
                    In Garage ({garageCount})
                  </span>
                  <span>
                    <strong className="inline-block w-3 h-3 bg-[#1F618D] align-middle mr-1" />
                    Out ({outCount})
                  </span>
                  <span>
                    <strong className="inline-block w-3 h-3 bg-[#C0392B] align-middle mr-1" />
                    Overdue ({overdueCount})
                  </span>
                </div>
                <span className="text-[#5B2C6F]">Zoom: {zoom.toFixed(1)}x</span>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-2">
              {selected ? (
                <table className="text-xs">
                  <thead>
                    <tr>
                      <th colSpan={2}>Selected Vehicle GPS Readout</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F] w-2/5">Unit ID</td>
                      <td className="font-code font-bold">{selected.vehicle.unitId}</td>
                    </tr>
                    <tr className="bg-[#F4ECF7]">
                      <td className="font-bold text-[#3B185F]">Plate Number</td>
                      <td className="font-code">{selected.vehicle.plateNumber}</td>
                    </tr>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F]">Driver</td>
                      <td>
                        {selected.driver ? (
                          <div>
                            <div className="font-bold">{selected.driver.fullName}</div>
                            <div className="font-code text-[11px] text-[#5B2C6F]">
                              {selected.driver.phone}
                            </div>
                          </div>
                        ) : (
                          'Unassigned'
                        )}
                      </td>
                    </tr>
                    <tr className={selected.status === 'Overdue' ? 'bg-[#FADBD8]' : 'bg-[#F4ECF7]'}>
                      <td className="font-bold text-[#3B185F]">Status</td>
                      <td>
                        <StatusBox
                          label={selected.status}
                          tone={vehicleStatusTone(selected.status)}
                        />
                      </td>
                    </tr>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F]">Location</td>
                      <td>{selected.vehicle.gps.locationLabel}</td>
                    </tr>
                    <tr className="bg-[#F4ECF7]">
                      <td className="font-bold text-[#3B185F]">Coordinates</td>
                      <td className="font-code tabular-nums">
                        {selected.vehicle.gps.lat.toFixed(5)}, {selected.vehicle.gps.lng.toFixed(5)}
                      </td>
                    </tr>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F]">Speed / Heading</td>
                      <td className="font-code tabular-nums font-bold">
                        {selected.vehicle.gps.speedKmh} km/h ({selected.vehicle.gps.heading})
                      </td>
                    </tr>
                    <tr className="bg-[#F4ECF7]">
                      <td className="font-bold text-[#3B185F]">Last Updated</td>
                      <td className="tabular-nums">
                        {formatDateTime(selected.vehicle.gps.updatedAt)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="bg-[#F4ECF7] border border-[#D2B4DE] p-3 text-xs text-[#4A235A]">
                  No vehicles match the active filter.
                </div>
              )}
              <p className="text-[11px] text-[#5B2C6F]">
                Tip: Click any vehicle marker on the map or click <strong>Locate</strong> in the
                table below to inspect its live coordinates.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
