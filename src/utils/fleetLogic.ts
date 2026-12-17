import type {
  CarOwner,
  Driver,
  FleetLog,
  GpsLocation,
  PaymentMethod,
  PayoutStatus,
  RentalPayment,
  StaffUser,
  SystemSettings,
  Vehicle,
  VehicleStatus,
  VerificationStatus,
} from '../types/fleet';

export interface CommissionBreakdown {
  grossAmount: number;
  commissionAmount: number;
  netOwnerPayout: number;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateCommission(
  grossAmount: number,
  settings: Pick<SystemSettings, 'commissionType' | 'commissionValue'>,
): CommissionBreakdown {
  const safeGross = Math.max(0, roundCurrency(Number.isFinite(grossAmount) ? grossAmount : 0));
  const safeValue = Math.max(0, Number.isFinite(settings.commissionValue) ? settings.commissionValue : 0);

  let rawCommission = 0;
  if (settings.commissionType === 'percentage') {
    const clampedPct = Math.min(100, safeValue);
    rawCommission = (safeGross * clampedPct) / 100;
  } else {
    rawCommission = Math.min(safeGross, safeValue);
  }

  const commissionAmount = roundCurrency(rawCommission);
  const netOwnerPayout = roundCurrency(Math.max(0, safeGross - commissionAmount));
  return {
    grossAmount: safeGross,
    commissionAmount,
    netOwnerPayout,
  };
}

export function normalizePlate(plate: string): string {
  return plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export function normalizeUnitId(unitId: string): string {
  return unitId.trim().toUpperCase();
}

export function authenticateStaff(
  staffUsers: StaffUser[],
  username: string,
  password: string,
): { ok: true; user: StaffUser } | { ok: false; error: string } {
  const cleanUser = username.trim().toLowerCase();
  if (!cleanUser || !password) {
    return { ok: false, error: 'Please enter both username and password.' };
  }
  const found = staffUsers.find(
    (u) => u.username.toLowerCase() === cleanUser && u.password === password,
  );
  if (!found) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  if (!found.active) {
    return { ok: false, error: 'This staff account has been deactivated. Contact the Super Admin.' };
  }
  return { ok: true, user: found };
}

export function authenticateDriver(
  vehicles: Vehicle[],
  drivers: Driver[],
  unitId: string,
  pin: string,
): { ok: true; vehicle: Vehicle; driver: Driver } | { ok: false; error: string } {
  const cleanUnit = normalizeUnitId(unitId);
  const cleanPin = pin.trim();
  if (!cleanUnit || !cleanPin) {
    return { ok: false, error: 'Please enter both your assigned Unit ID and PIN.' };
  }
  const vehicle = vehicles.find((v) => normalizeUnitId(v.unitId) === cleanUnit);
  if (!vehicle) {
    return { ok: false, error: 'Unit ID not found.' };
  }
  if (!vehicle.assignedDriverId) {
    return { ok: false, error: 'This vehicle currently has no assigned driver. Contact dispatch.' };
  }
  const driver = drivers.find((d) => d.id === vehicle.assignedDriverId);
  if (!driver || !driver.active) {
    return { ok: false, error: 'Assigned driver record is inactive or unavailable.' };
  }
  if (driver.pin !== cleanPin) {
    return { ok: false, error: 'Incorrect PIN for this Unit ID.' };
  }
  return { ok: true, vehicle, driver };
}

export function authenticateOwner(
  vehicles: Vehicle[],
  owners: CarOwner[],
  plateNumber: string,
  pin: string,
): { ok: true; vehicle: Vehicle; owner: CarOwner } | { ok: false; error: string } {
  const cleanPlate = normalizePlate(plateNumber);
  const cleanPin = pin.trim();
  if (!cleanPlate || !cleanPin) {
    return { ok: false, error: 'Please enter both the vehicle Plate Number and PIN.' };
  }
  const vehicle = vehicles.find((v) => normalizePlate(v.plateNumber) === cleanPlate);
  if (!vehicle) {
    return { ok: false, error: 'Plate Number not found.' };
  }
  if (vehicle.ownerPin !== cleanPin) {
    return { ok: false, error: 'Incorrect PIN for this Plate Number.' };
  }
  const owner = owners.find((o) => o.id === vehicle.ownerId);
  if (!owner) {
    return { ok: false, error: 'Car Owner profile not found for this vehicle.' };
  }
  return { ok: true, vehicle, owner };
}

export function getActiveLogForVehicle(logs: FleetLog[], vehicleId: string): FleetLog | null {
  const active = logs.filter((l) => l.vehicleId === vehicleId && l.timeOut === null);
  if (active.length === 0) return null;
  return active.sort((a, b) => Date.parse(b.timeIn) - Date.parse(a.timeIn))[0];
}

export function getLastLogForVehicle(logs: FleetLog[], vehicleId: string): FleetLog | null {
  const matching = logs.filter((l) => l.vehicleId === vehicleId);
  if (matching.length === 0) return null;
  return matching.sort((a, b) => Date.parse(b.timeIn) - Date.parse(a.timeIn))[0];
}

export function getUnusedPaymentForVehicle(
  payments: RentalPayment[],
  vehicleId: string,
  driverId: string,
): RentalPayment | null {
  const unused = payments.filter(
    (p) => p.vehicleId === vehicleId && p.driverId === driverId && p.usedForLogId === null,
  );
  if (unused.length === 0) return null;
  return unused.sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt))[0];
}

export function getEffectiveVehicleStatus(
  activeLog: FleetLog | null,
  nowMs: number,
): VehicleStatus {
  if (!activeLog) return 'In Garage';
  const dueMs = Date.parse(activeLog.dueAt);
  if (Number.isFinite(dueMs) && nowMs > dueMs) {
    return 'Overdue';
  }
  return 'Out';
}

export function getOverdueMinutes(activeLog: FleetLog | null, nowMs: number): number {
  if (!activeLog) return 0;
  const dueMs = Date.parse(activeLog.dueAt);
  if (!Number.isFinite(dueMs) || nowMs <= dueMs) return 0;
  return Math.floor((nowMs - dueMs) / 60000);
}

export function canDriverTimeIn(
  vehicle: Pick<Vehicle, 'maintenanceStatus'>,
  activeLog: FleetLog | null,
  unusedPayment: RentalPayment | null,
): { allowed: boolean; reason?: string } {
  if (activeLog) {
    return { allowed: false, reason: 'Vehicle is already checked out. Click Time Out when returning.' };
  }
  if (vehicle.maintenanceStatus === 'In Maintenance') {
    return {
      allowed: false,
      reason: 'Vehicle is currently marked Under Repair / In Maintenance. Report your repair as done below and inform Admin to unlock Time In.',
    };
  }
  if (!unusedPayment) {
    return { allowed: false, reason: 'Please pay your rental fee above before clicking Time In.' };
  }
  return { allowed: true };
}

export function validatePaymentSubmission(
  method: PaymentMethod,
  referenceNumber: string,
  confirmed: boolean,
  amount: number,
): { ok: true; referenceNumber: string } | { ok: false; error: string } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Rental fee amount must be greater than zero.' };
  }
  const trimmedRef = referenceNumber.trim();
  if (method !== 'Cash' && trimmedRef.length < 4) {
    return {
      ok: false,
      error: `Please enter a valid ${method} reference number (at least 4 characters).`,
    };
  }
  if (!confirmed) {
    return { ok: false, error: 'Please check the box to confirm your rental payment.' };
  }
  return {
    ok: true,
    referenceNumber: trimmedRef || `CASH-${Date.now().toString().slice(-6)}`,
  };
}

export interface PaymentFilterOptions {
  method: PaymentMethod | 'All';
  payoutStatus: PayoutStatus | 'All';
  verificationStatus: VerificationStatus | 'All';
  search: string;
}

export function filterPayments(
  payments: RentalPayment[],
  vehicles: Vehicle[],
  drivers: Driver[],
  owners: CarOwner[],
  filters: PaymentFilterOptions,
): RentalPayment[] {
  const q = filters.search.trim().toLowerCase();
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const driverMap = new Map(drivers.map((d) => [d.id, d]));
  const ownerMap = new Map(owners.map((o) => [o.id, o]));

  return payments
    .filter((p) => {
      if (filters.method !== 'All' && p.method !== filters.method) return false;
      if (filters.payoutStatus !== 'All' && p.payoutStatus !== filters.payoutStatus) return false;
      if (
        filters.verificationStatus !== 'All' &&
        p.verificationStatus !== filters.verificationStatus
      ) {
        return false;
      }
      if (!q) return true;
      const v = vehicleMap.get(p.vehicleId);
      const d = driverMap.get(p.driverId);
      const o = ownerMap.get(p.ownerId);
      const haystack = [
        p.referenceNumber,
        p.method,
        v?.unitId ?? '',
        v?.plateNumber ?? '',
        d?.fullName ?? '',
        o?.fullName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
}

export interface OwnerPayoutSummary {
  owner: CarOwner;
  vehicleCount: number;
  paymentCount: number;
  totalGross: number;
  totalCommission: number;
  pendingNet: number;
  remittedNet: number;
  pendingCount: number;
}

export function computeOwnerPayoutSummaries(
  owners: CarOwner[],
  vehicles: Vehicle[],
  payments: RentalPayment[],
): OwnerPayoutSummary[] {
  return owners.map((owner) => {
    const ownerVehicles = vehicles.filter((v) => v.ownerId === owner.id);
    const ownerPayments = payments.filter((p) => p.ownerId === owner.id);
    let totalGross = 0;
    let totalCommission = 0;
    let pendingNet = 0;
    let remittedNet = 0;
    let pendingCount = 0;

    for (const p of ownerPayments) {
      totalGross += p.grossAmount;
      totalCommission += p.commissionAmount;
      if (p.payoutStatus === 'Remitted') {
        remittedNet += p.netOwnerPayout;
      } else {
        pendingNet += p.netOwnerPayout;
        pendingCount += 1;
      }
    }

    return {
      owner,
      vehicleCount: ownerVehicles.length,
      paymentCount: ownerPayments.length,
      totalGross: roundCurrency(totalGross),
      totalCommission: roundCurrency(totalCommission),
      pendingNet: roundCurrency(pendingNet),
      remittedNet: roundCurrency(remittedNet),
      pendingCount,
    };
  });
}

export const GARAGE_COORDS = {
  lat: 14.5855,
  lng: 121.0565,
  label: 'GoSakay Corp PH Main Garage, Mandaluyong City',
};

const METRO_MANILA_ZONES = [
  { lat: 14.651, lng: 121.049, label: 'Quezon Memorial Circle, Quezon City' },
  { lat: 14.619, lng: 121.053, label: 'EDSA Cubao, Quezon City' },
  { lat: 14.587, lng: 121.061, label: 'Ortigas Center, Pasig City' },
  { lat: 14.566, lng: 121.045, label: 'EDSA Guadalupe, Makati City' },
  { lat: 14.555, lng: 121.024, label: 'Ayala Avenue, Makati City' },
  { lat: 14.551, lng: 121.051, label: 'BGC High Street, Taguig City' },
  { lat: 14.537, lng: 120.996, label: 'EDSA Pasay Rotonda, Pasay City' },
  { lat: 14.599, lng: 120.984, label: 'España Blvd, Manila' },
  { lat: 14.676, lng: 121.078, label: 'Commonwealth Ave, Quezon City' },
  { lat: 14.576, lng: 121.085, label: 'C-5 Road, Pasig City' },
];

const HEADINGS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function stepSimulatedGps(
  current: GpsLocation,
  status: VehicleStatus,
  nowIso: string,
  stepIndex: number,
): GpsLocation {
  if (status === 'In Garage') {
    return {
      lat: GARAGE_COORDS.lat,
      lng: GARAGE_COORDS.lng,
      speedKmh: 0,
      heading: 'N',
      locationLabel: GARAGE_COORDS.label,
      updatedAt: nowIso,
    };
  }

  const angle = ((stepIndex * 67 + 25) % 360) * (Math.PI / 180);
  const deltaLat = Math.sin(angle) * 0.0028;
  const deltaLng = Math.cos(angle) * 0.0028;

  const nextLat = Math.min(14.685, Math.max(14.525, roundCoord(current.lat + deltaLat)));
  const nextLng = Math.min(121.095, Math.max(120.975, roundCoord(current.lng + deltaLng)));

  let nearest = METRO_MANILA_ZONES[0];
  let bestDist = Infinity;
  for (const zone of METRO_MANILA_ZONES) {
    const d = (zone.lat - nextLat) ** 2 + (zone.lng - nextLng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      nearest = zone;
    }
  }

  const headingIdx = Math.abs(Math.round((Math.atan2(deltaLng, deltaLat) * 4) / Math.PI)) % 8;
  const baseSpeed = status === 'Overdue' ? 18 : 30;
  const speedVariation = ((stepIndex * 13) % 24) - 8;
  const speedKmh = Math.max(0, Math.min(68, baseSpeed + speedVariation));

  return {
    lat: nextLat,
    lng: nextLng,
    speedKmh,
    heading: HEADINGS[headingIdx],
    locationLabel: `Near ${nearest.label}`,
    updatedAt: nowIso,
  };
}

function roundCoord(val: number): number {
  return Math.round(val * 100000) / 100000;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
