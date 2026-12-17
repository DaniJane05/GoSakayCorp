import { useEffect, useRef, useState } from 'react';
import type { GpsLocation, VehicleStatus } from '../types/fleet';
import { GARAGE_COORDS } from '../utils/fleetLogic';
import { formatDateTime } from '../utils/format';

interface SimulatedGpsMapProps {
  plateNumber: string;
  unitId: string;
  status: VehicleStatus;
  gps: GpsLocation;
  onRefreshGps: () => void;
}

const MIN_LAT = 14.515;
const MAX_LAT = 14.695;
const MIN_LNG = 120.965;
const MAX_LNG = 121.105;

export const SVG_W = 640;
export const SVG_H = 380;

export function projectMapCoord(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * SVG_W;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * SVG_H;
  return { x, y };
}

const DISTRICTS = [
  { name: 'QUEZON CITY', lat: 14.655, lng: 121.045 },
  { name: 'COMMONWEALTH', lat: 14.678, lng: 121.078 },
  { name: 'MANILA', lat: 14.602, lng: 120.99 },
  { name: 'MANDALUYONG', lat: 14.581, lng: 121.036 },
  { name: 'ORTIGAS / PASIG', lat: 14.586, lng: 121.074 },
  { name: 'MAKATI', lat: 14.557, lng: 121.022 },
  { name: 'BGC / TAGUIG', lat: 14.548, lng: 121.058 },
  { name: 'PASAY', lat: 14.535, lng: 120.998 },
];

const ZOOM_LEVELS = [1, 1.4, 1.9, 2.5];

export function MetroManilaLayers() {
  const garagePt = projectMapCoord(GARAGE_COORDS.lat, GARAGE_COORDS.lng);
  return (
    <>
      <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="#F2EEF7" />
      <polygon points="0,120 95,180 120,300 100,380 0,380" fill="#D4E6F1" />
      <text x="16" y="290" fontSize="11" fill="#2E86C1" fontWeight="bold">
        MANILA BAY
      </text>
      {[80, 160, 240, 320, 400, 480, 560].map((gx) => (
        <line key={`gx-${gx}`} x1={gx} y1={0} x2={gx} y2={SVG_H} stroke="#DDD2E8" strokeWidth="1" />
      ))}
      {[60, 120, 180, 240, 300].map((gy) => (
        <line key={`gy-${gy}`} x1={0} y1={gy} x2={SVG_W} y2={gy} stroke="#DDD2E8" strokeWidth="1" />
      ))}
      <rect x="355" y="74" width="46" height="32" fill="#D5F5E3" stroke="#82E0AA" />
      <polyline
        points="90,210 185,205 265,220 355,215 445,240 545,255"
        fill="none"
        stroke="#A9CCE3"
        strokeWidth="8"
      />
      <polyline
        points="142,336 215,318 320,285 370,255 415,215 405,155 375,105 310,60"
        fill="none"
        stroke="#F7DC6F"
        strokeWidth="7"
      />
      <polyline
        points="142,336 215,318 320,285 370,255 415,215 405,155 375,105 310,60"
        fill="none"
        stroke="#B7950B"
        strokeWidth="1"
      />
      <polyline
        points="465,360 515,305 550,240 545,160 515,90"
        fill="none"
        stroke="#F9E79F"
        strokeWidth="5"
      />
      <polyline points="385,95 480,55 560,22" fill="none" stroke="#FFFFFF" strokeWidth="5" />
      <polyline points="280,218 415,215 585,210" fill="none" stroke="#FFFFFF" strokeWidth="4" />
      <polyline
        points="115,205 215,175 315,125 385,95"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4"
      />
      <polyline points="220,280 285,305 355,280" fill="none" stroke="#FFFFFF" strokeWidth="4" />
      <text x="378" y="182" fontSize="9" fill="#7D6608" fontWeight="bold">
        EDSA
      </text>
      <text x="530" y="190" fontSize="9" fill="#7D6608" fontWeight="bold">
        C-5
      </text>
      <text x="455" y="205" fontSize="8" fill="#566573">
        Ortigas Ave
      </text>
      <text x="235" y="152" fontSize="8" fill="#566573">
        Quezon Ave
      </text>
      {DISTRICTS.map((d) => {
        const pt = projectMapCoord(d.lat, d.lng);
        return (
          <text
            key={d.name}
            x={pt.x}
            y={pt.y}
            textAnchor="middle"
            fontSize="9"
            fill="#5B2C6F"
            fontWeight="bold"
          >
            {d.name}
          </text>
        );
      })}
      <g transform={`translate(${garagePt.x}, ${garagePt.y})`}>
        <rect x="-8" y="-8" width="16" height="16" fill="#6A0DAD" stroke="#FFFFFF" strokeWidth="2" />
        <text x="0" y="4" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="bold">
          G
        </text>
        <text x="12" y="4" fontSize="8" fill="#3B185F" fontWeight="bold">
          Garage
        </text>
      </g>
    </>
  );
}

export function SimulatedGpsMap({
  plateNumber,
  unitId,
  status,
  gps,
  onRefreshGps,
}: SimulatedGpsMapProps) {
  const [zoomIdx, setZoomIdx] = useState(0);
  const [centered, setCentered] = useState(false);
  const [autoUpdate, setAutoUpdate] = useState(status !== 'In Garage');
  const refreshRef = useRef(onRefreshGps);

  useEffect(() => {
    refreshRef.current = onRefreshGps;
  }, [onRefreshGps]);

  useEffect(() => {
    if (!autoUpdate) return;
    const timer = window.setInterval(() => {
      refreshRef.current();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoUpdate]);

  const zoom = ZOOM_LEVELS[zoomIdx];
  const carPt = projectMapCoord(gps.lat, gps.lng);

  const viewW = SVG_W / zoom;
  const viewH = SVG_H / zoom;
  const targetX = centered ? carPt.x : SVG_W / 2;
  const targetY = centered ? carPt.y : SVG_H / 2;
  const vbX = Math.max(0, Math.min(SVG_W - viewW, targetX - viewW / 2));
  const vbY = Math.max(0, Math.min(SVG_H - viewH, targetY - viewH / 2));

  const markerFill =
    status === 'Overdue' ? '#C0392B' : status === 'Out' ? '#1F618D' : '#1E8449';

  const handleZoomIn = () => {
    setZoomIdx((prev) => Math.min(ZOOM_LEVELS.length - 1, prev + 1));
    setCentered(true);
  };

  const handleZoomOut = () => {
    setZoomIdx((prev) => {
      const next = Math.max(0, prev - 1);
      if (next === 0) setCentered(false);
      return next;
    });
  };

  const handleCenter = () => {
    setCentered(true);
    if (zoomIdx === 0) setZoomIdx(1);
  };

  const handleResetView = () => {
    setZoomIdx(0);
    setCentered(false);
  };

  return (
    <div className="box-panel">
      <div className="box-header-secondary flex flex-wrap items-center justify-between gap-2">
        <span>Live GPS Tracking Map (Simulated) &mdash; Metro Manila</span>
        <span className="text-[11px] font-normal text-[#F4ECF7]">
          Zoom: {zoom.toFixed(1)}x
        </span>
      </div>

      <div className="p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4ECF7] border border-[#D2B4DE] p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleZoomIn}
              disabled={zoomIdx === ZOOM_LEVELS.length - 1}
            >
              Zoom In (+)
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleZoomOut}
              disabled={zoomIdx === 0}
            >
              Zoom Out (-)
            </button>
            <button type="button" className="btn-secondary btn-sm" onClick={handleCenter}>
              Center on Vehicle
            </button>
            <button type="button" className="btn-secondary btn-sm" onClick={handleResetView}>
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
            <button type="button" className="btn-primary btn-sm" onClick={onRefreshGps}>
              Refresh GPS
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
              aria-label={`Simulated GPS map showing vehicle ${plateNumber} at ${gps.locationLabel}`}
            >
              <MetroManilaLayers />

              {/* Tracked Vehicle Marker */}
              <g transform={`translate(${carPt.x}, ${carPt.y})`}>
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  fill={markerFill}
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />
                <text x="0" y="4" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="bold">
                  V
                </text>
                <rect
                  x="-40"
                  y="-30"
                  width="80"
                  height="16"
                  fill="#1F122B"
                  stroke="#FFFFFF"
                  strokeWidth="1"
                />
                <text x="0" y="-19" textAnchor="middle" fontSize="9" fill="#FFFFFF" fontWeight="bold">
                  {plateNumber}
                </text>
              </g>
            </svg>
            <div className="bg-white border-t border-[#BB8FCE] px-2.5 py-1 text-[11px] text-[#4A235A] flex flex-wrap gap-3">
              <span>
                <strong className="inline-block w-3 h-3 bg-[#6A0DAD] align-middle mr-1" />
                G = Main Garage
              </span>
              <span>
                <strong className="inline-block w-3 h-3 bg-[#1E8449] align-middle mr-1" />
                In Garage
              </span>
              <span>
                <strong className="inline-block w-3 h-3 bg-[#1F618D] align-middle mr-1" />
                Out
              </span>
              <span>
                <strong className="inline-block w-3 h-3 bg-[#C0392B] align-middle mr-1" />
                Overdue
              </span>
            </div>
          </div>

          <div className="lg:col-span-4">
            <table className="text-xs">
              <thead>
                <tr>
                  <th colSpan={2}>Current GPS Readout</th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-white">
                  <td className="font-bold text-[#3B185F] w-2/5">Unit ID</td>
                  <td className="font-code">{unitId}</td>
                </tr>
                <tr className="bg-[#F4ECF7]">
                  <td className="font-bold text-[#3B185F]">Location</td>
                  <td>{gps.locationLabel}</td>
                </tr>
                <tr className="bg-white">
                  <td className="font-bold text-[#3B185F]">Latitude</td>
                  <td className="font-code tabular-nums">{gps.lat.toFixed(5)}</td>
                </tr>
                <tr className="bg-[#F4ECF7]">
                  <td className="font-bold text-[#3B185F]">Longitude</td>
                  <td className="font-code tabular-nums">{gps.lng.toFixed(5)}</td>
                </tr>
                <tr className="bg-white">
                  <td className="font-bold text-[#3B185F]">Speed</td>
                  <td className="font-code tabular-nums font-bold">{gps.speedKmh} km/h</td>
                </tr>
                <tr className="bg-[#F4ECF7]">
                  <td className="font-bold text-[#3B185F]">Heading</td>
                  <td className="font-code">{gps.heading}</td>
                </tr>
                <tr className="bg-white">
                  <td className="font-bold text-[#3B185F]">Last Updated</td>
                  <td className="tabular-nums">{formatDateTime(gps.updatedAt)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
