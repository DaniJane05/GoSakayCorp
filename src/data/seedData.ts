import type { FleetState, Session } from '../types/fleet';
import { calculateCommission, GARAGE_COORDS } from '../utils/fleetLogic';

export const STORAGE_KEY = 'purplefleet_tnvs_state_v1';
export const SESSION_KEY = 'purplefleet_tnvs_session_v1';

function hoursAgo(nowMs: number, hours: number): string {
  return new Date(nowMs - hours * 3600 * 1000).toISOString();
}

function hoursFromNow(nowMs: number, hours: number): string {
  return new Date(nowMs + hours * 3600 * 1000).toISOString();
}

export function createSeedState(nowMs: number = Date.now()): FleetState {
  const settings = {
    commissionType: 'percentage' as const,
    commissionValue: 20,
    defaultRentalRate: 1200,
    defaultAllowedHours: 12,
  };

  const makePay = (
    id: string,
    vehicleId: string,
    driverId: string,
    ownerId: string,
    method: FleetState['payments'][number]['method'],
    referenceNumber: string,
    gross: number,
    paidHoursAgo: number,
    recordedBy: string,
    verificationStatus: FleetState['payments'][number]['verificationStatus'],
    payoutStatus: FleetState['payments'][number]['payoutStatus'],
    usedForLogId: string | null,
  ): FleetState['payments'][number] => {
    const calc = calculateCommission(gross, settings);
    const paidAt = hoursAgo(nowMs, paidHoursAgo);
    return {
      id,
      vehicleId,
      driverId,
      ownerId,
      method,
      referenceNumber,
      grossAmount: calc.grossAmount,
      commissionType: settings.commissionType,
      commissionRate: settings.commissionValue,
      commissionAmount: calc.commissionAmount,
      netOwnerPayout: calc.netOwnerPayout,
      paidAt,
      recordedBy,
      verificationStatus,
      verifiedBy: verificationStatus === 'Verified' ? 'Clarissa Santos (Admin)' : undefined,
      verifiedAt: verificationStatus === 'Verified' ? hoursAgo(nowMs, Math.max(0, paidHoursAgo - 0.1)) : undefined,
      payoutStatus,
      remittedBy: payoutStatus === 'Remitted' ? 'Marisol Villanueva (Accounting)' : undefined,
      remittedAt: payoutStatus === 'Remitted' ? hoursAgo(nowMs, Math.max(0, paidHoursAgo - 4)) : undefined,
      usedForLogId,
    };
  };

  return {
    settings,
    staffUsers: [
      {
        id: 'STF-1',
        username: 'superadmin',
        password: 'password123',
        fullName: 'Roberto Mendoza',
        role: 'Super Admin',
        active: true,
        createdAt: hoursAgo(nowMs, 720),
      },
      {
        id: 'STF-2',
        username: 'admin',
        password: 'password123',
        fullName: 'Clarissa Santos',
        role: 'Admin',
        active: true,
        createdAt: hoursAgo(nowMs, 600),
      },
      {
        id: 'STF-3',
        username: 'accounting',
        password: 'password123',
        fullName: 'Marisol Villanueva',
        role: 'Accounting',
        active: true,
        createdAt: hoursAgo(nowMs, 500),
      },
    ],
    owners: [
      {
        id: 'OWN-1',
        fullName: 'Eduardo Bautista',
        phone: '0917-201-4455',
        email: 'eduardo.bautista@example.com',
        payoutAccount: 'BPI 1234-5678-90',
        createdAt: hoursAgo(nowMs, 700),
      },
      {
        id: 'OWN-2',
        fullName: 'Teresita Aquino',
        phone: '0918-302-7788',
        email: 'teresita.aquino@example.com',
        payoutAccount: 'GCash 0918-302-7788',
        createdAt: hoursAgo(nowMs, 650),
      },
      {
        id: 'OWN-3',
        fullName: 'Fernando Ramos',
        phone: '0919-403-1122',
        email: 'fernando.ramos@example.com',
        payoutAccount: 'BDO 0045-8821-19',
        createdAt: hoursAgo(nowMs, 620),
      },
      {
        id: 'OWN-4',
        fullName: 'Lourdes Navarro',
        phone: '0920-504-6633',
        email: 'lourdes.navarro@example.com',
        payoutAccount: 'UnionBank 1094-2233-44',
        createdAt: hoursAgo(nowMs, 580),
      },
    ],
    drivers: [
      {
        id: 'DRV-1',
        fullName: 'Juan Dela Cruz',
        phone: '0917-811-2233',
        licenseNumber: 'N01-19-445210',
        pin: '1111',
        schedule: 'Day Shift (6:00 AM - 6:00 PM)',
        active: true,
        createdAt: hoursAgo(nowMs, 600),
      },
      {
        id: 'DRV-2',
        fullName: 'Mark Anthony Reyes',
        phone: '0918-822-3344',
        licenseNumber: 'N02-20-556321',
        pin: '2222',
        schedule: 'Day Shift (6:00 AM - 6:00 PM)',
        active: true,
        createdAt: hoursAgo(nowMs, 580),
      },
      {
        id: 'DRV-3',
        fullName: 'Carlo Garcia',
        phone: '0919-833-4455',
        licenseNumber: 'N03-18-667432',
        pin: '3333',
        schedule: 'Day Shift (6:00 AM - 6:00 PM)',
        active: true,
        createdAt: hoursAgo(nowMs, 560),
      },
      {
        id: 'DRV-4',
        fullName: 'Jerome Pascual',
        phone: '0920-844-5566',
        licenseNumber: 'N04-21-778543',
        pin: '4444',
        schedule: 'Night Shift (6:00 PM - 6:00 AM)',
        active: true,
        createdAt: hoursAgo(nowMs, 520),
      },
      {
        id: 'DRV-5',
        fullName: 'Dennis Castillo',
        phone: '0921-855-6677',
        licenseNumber: 'N05-22-889654',
        pin: '5555',
        schedule: '24-Hour Shift',
        active: true,
        createdAt: hoursAgo(nowMs, 480),
      },
    ],
    vehicles: [
      {
        id: 'VEH-1',
        unitId: 'UNIT-101',
        plateNumber: 'NGA 1014',
        model: 'Toyota Vios 1.3 XE',
        year: 2023,
        color: 'Alumina Jade',
        ownerId: 'OWN-1',
        ownerPin: '9101',
        assignedDriverId: 'DRV-1',
        rentalRate: 1200,
        allowedHours: 12,
        maintenanceStatus: 'Operational',
        gps: {
          lat: GARAGE_COORDS.lat,
          lng: GARAGE_COORDS.lng,
          speedKmh: 0,
          heading: 'N',
          locationLabel: GARAGE_COORDS.label,
          updatedAt: hoursAgo(nowMs, 0.2),
        },
        createdAt: hoursAgo(nowMs, 600),
      },
      {
        id: 'VEH-2',
        unitId: 'UNIT-102',
        plateNumber: 'NGA 2028',
        model: 'Mitsubishi Mirage G4 GLX',
        year: 2022,
        color: 'Cool Silver',
        ownerId: 'OWN-2',
        ownerPin: '9202',
        assignedDriverId: 'DRV-2',
        rentalRate: 1100,
        allowedHours: 12,
        maintenanceStatus: 'Operational',
        gps: {
          lat: 14.5662,
          lng: 121.0454,
          speedKmh: 38,
          heading: 'NW',
          locationLabel: 'Near EDSA Guadalupe, Makati City',
          updatedAt: hoursAgo(nowMs, 0.02),
        },
        createdAt: hoursAgo(nowMs, 580),
      },
      {
        id: 'VEH-3',
        unitId: 'UNIT-103',
        plateNumber: 'NGB 3035',
        model: 'Toyota Avanza 1.3 E',
        year: 2023,
        color: 'Purplish Silver',
        ownerId: 'OWN-3',
        ownerPin: '9303',
        assignedDriverId: 'DRV-3',
        rentalRate: 1500,
        allowedHours: 12,
        maintenanceStatus: 'Needs Repair',
        gps: {
          lat: 14.6684,
          lng: 121.0732,
          speedKmh: 14,
          heading: 'SW',
          locationLabel: 'Near Commonwealth Ave, Quezon City',
          updatedAt: hoursAgo(nowMs, 0.05),
        },
        createdAt: hoursAgo(nowMs, 560),
      },
      {
        id: 'VEH-4',
        unitId: 'UNIT-104',
        plateNumber: 'NGC 4042',
        model: 'Suzuki Dzire GL',
        year: 2024,
        color: 'Pearl Arctic White',
        ownerId: 'OWN-4',
        ownerPin: '9404',
        assignedDriverId: 'DRV-4',
        rentalRate: 1150,
        allowedHours: 12,
        maintenanceStatus: 'Operational',
        gps: {
          lat: GARAGE_COORDS.lat,
          lng: GARAGE_COORDS.lng,
          speedKmh: 0,
          heading: 'N',
          locationLabel: GARAGE_COORDS.label,
          updatedAt: hoursAgo(nowMs, 0.1),
        },
        createdAt: hoursAgo(nowMs, 500),
      },
      {
        id: 'VEH-5',
        unitId: 'UNIT-105',
        plateNumber: 'NGD 5059',
        model: 'Toyota Innova 2.8 J',
        year: 2022,
        color: 'Freedom White',
        ownerId: 'OWN-1',
        ownerPin: '9505',
        assignedDriverId: 'DRV-5',
        rentalRate: 1800,
        allowedHours: 24,
        maintenanceStatus: 'Operational',
        gps: {
          lat: 14.5514,
          lng: 121.0508,
          speedKmh: 26,
          heading: 'E',
          locationLabel: 'Near BGC High Street, Taguig City',
          updatedAt: hoursAgo(nowMs, 0.03),
        },
        createdAt: hoursAgo(nowMs, 480),
      },
    ],
    logs: [
      {
        id: 'LOG-1',
        vehicleId: 'VEH-1',
        driverId: 'DRV-1',
        paymentId: 'PAY-1',
        timeIn: hoursAgo(nowMs, 42),
        dueAt: hoursAgo(nowMs, 30),
        timeOut: hoursAgo(nowMs, 28.5),
        wasOverdue: true,
        overdueNote: 'Returned 1h 30m late due to heavy rain in Ortigas.',
      },
      {
        id: 'LOG-2',
        vehicleId: 'VEH-2',
        driverId: 'DRV-2',
        paymentId: 'PAY-2',
        timeIn: hoursAgo(nowMs, 36),
        dueAt: hoursAgo(nowMs, 24),
        timeOut: hoursAgo(nowMs, 25),
        wasOverdue: false,
      },
      {
        id: 'LOG-3',
        vehicleId: 'VEH-4',
        driverId: 'DRV-4',
        paymentId: 'PAY-3',
        timeIn: hoursAgo(nowMs, 30),
        dueAt: hoursAgo(nowMs, 18),
        timeOut: hoursAgo(nowMs, 19),
        wasOverdue: false,
      },
      {
        id: 'LOG-4',
        vehicleId: 'VEH-1',
        driverId: 'DRV-1',
        paymentId: 'PAY-4',
        timeIn: hoursAgo(nowMs, 22),
        dueAt: hoursAgo(nowMs, 10),
        timeOut: hoursAgo(nowMs, 11),
        wasOverdue: false,
      },
      {
        id: 'LOG-5',
        vehicleId: 'VEH-3',
        driverId: 'DRV-3',
        paymentId: 'PAY-5',
        timeIn: hoursAgo(nowMs, 18),
        dueAt: hoursAgo(nowMs, 6),
        timeOut: null,
        wasOverdue: true,
        overdueNote: 'Driver called about brake squeak; awaiting return to garage.',
      },
      {
        id: 'LOG-6',
        vehicleId: 'VEH-5',
        driverId: 'DRV-5',
        paymentId: 'PAY-6',
        timeIn: hoursAgo(nowMs, 5),
        dueAt: hoursFromNow(nowMs, 19),
        timeOut: null,
        wasOverdue: false,
      },
      {
        id: 'LOG-7',
        vehicleId: 'VEH-2',
        driverId: 'DRV-2',
        paymentId: 'PAY-7',
        timeIn: hoursAgo(nowMs, 3),
        dueAt: hoursFromNow(nowMs, 9),
        timeOut: null,
        wasOverdue: false,
      },
    ],
    payments: [
      makePay('PAY-1', 'VEH-1', 'DRV-1', 'OWN-1', 'GCash', 'GC-80214599', 1200, 42.2, 'Juan Dela Cruz (Driver)', 'Verified', 'Remitted', 'LOG-1'),
      makePay('PAY-2', 'VEH-2', 'DRV-2', 'OWN-2', 'Maya', 'MY-55190823', 1100, 36.3, 'Mark Anthony Reyes (Driver)', 'Verified', 'Remitted', 'LOG-2'),
      makePay('PAY-3', 'VEH-4', 'DRV-4', 'OWN-4', 'GoTyme Bank', 'GT-77412098', 1150, 30.2, 'Jerome Pascual (Driver)', 'Verified', 'Remitted', 'LOG-3'),
      makePay('PAY-4', 'VEH-1', 'DRV-1', 'OWN-1', 'Cash', 'CASH-10442', 1200, 22.1, 'Clarissa Santos (Admin)', 'Verified', 'Pending', 'LOG-4'),
      makePay('PAY-5', 'VEH-3', 'DRV-3', 'OWN-3', 'QR Ph', 'QRP-33091844', 1500, 18.2, 'Carlo Garcia (Driver)', 'Verified', 'Pending', 'LOG-5'),
      makePay('PAY-6', 'VEH-5', 'DRV-5', 'OWN-1', 'Bank Transfers', 'BPI-99201477', 1800, 5.3, 'Dennis Castillo (Driver)', 'Verified', 'Pending', 'LOG-6'),
      makePay('PAY-7', 'VEH-2', 'DRV-2', 'OWN-2', 'Credit & Debit Cards', 'CRD-66402911', 1100, 3.2, 'Mark Anthony Reyes (Driver)', 'Pending Verification', 'Pending', 'LOG-7'),
      makePay('PAY-8', 'VEH-4', 'DRV-4', 'OWN-4', 'GCash', 'GC-91204451', 1150, 0.5, 'Jerome Pascual (Driver)', 'Verified', 'Pending', null),
    ],
    tickets: [
      {
        id: 'TKT-101',
        vehicleId: 'VEH-3',
        driverId: 'DRV-3',
        issueType: 'Brake / Steering',
        urgency: 'High',
        message: 'Informing dispatch: hearing a loud squeaking noise from the front brake pads while slowing down along Commonwealth Ave. Heading back slowly and will have it checked at a shop.',
        repairShop: 'Nearby brake shop along Tandang Sora',
        status: 'Open',
        createdAt: hoursAgo(nowMs, 2.5),
        updatedAt: hoursAgo(nowMs, 2.5),
      },
      {
        id: 'TKT-102',
        vehicleId: 'VEH-2',
        driverId: 'DRV-2',
        issueType: 'Air Conditioning',
        urgency: 'Normal',
        message: 'Just informing Admin that the aircon blows slightly warm air in heavy traffic. I will bring it to my repair shop for freon recharge after this shift.',
        repairShop: 'Reyes Auto Aircon, Makati',
        status: 'In Progress',
        createdAt: hoursAgo(nowMs, 1.8),
        updatedAt: hoursAgo(nowMs, 1.0),
        adminReply: 'Noted, thank you for informing us. Please update the notice once you have had the AC repaired.',
        repliedBy: 'Clarissa Santos (Admin)',
        repliedAt: hoursAgo(nowMs, 1.0),
      },
      {
        id: 'TKT-103',
        vehicleId: 'VEH-1',
        driverId: 'DRV-1',
        issueType: 'Routine Maintenance',
        urgency: 'Normal',
        message: 'Odometer reached 20,000 km. Letting Admin know I am bringing the unit for its engine oil and filter change today.',
        repairShop: 'QuickLube Service Center, Mandaluyong',
        driverRepairDoneAt: hoursAgo(nowMs, 27),
        status: 'Resolved',
        createdAt: hoursAgo(nowMs, 48),
        updatedAt: hoursAgo(nowMs, 26),
        adminReply: 'Acknowledged. Marked as resolved after driver reported oil change completed.',
        repliedBy: 'Roberto Mendoza (Super Admin)',
        repliedAt: hoursAgo(nowMs, 26),
      },
    ],
  };
}

export function loadFleetState(): FleetState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveFleetState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<FleetState>;
    if (
      !Array.isArray(parsed.staffUsers) ||
      !Array.isArray(parsed.owners) ||
      !Array.isArray(parsed.drivers) ||
      !Array.isArray(parsed.vehicles) ||
      !Array.isArray(parsed.logs) ||
      !Array.isArray(parsed.payments) ||
      !Array.isArray(parsed.tickets) ||
      !parsed.settings
    ) {
      const seed = createSeedState();
      saveFleetState(seed);
      return seed;
    }
    const loaded = parsed as FleetState;
    return {
      ...loaded,
      vehicles: loaded.vehicles.map((v) =>
        v.gps?.locationLabel === 'PurpleFleet Main Garage, Mandaluyong City'
          ? { ...v, gps: { ...v.gps, locationLabel: GARAGE_COORDS.label } }
          : v,
      ),
      tickets: loaded.tickets.map((t) => {
        if (
          t.id === 'TKT-102' &&
          t.adminReply === 'Noted. Mechanic is scheduled to inspect the AC compressor when you Time Out tonight.'
        ) {
          return {
            ...t,
            message: 'Just informing Admin that the aircon blows slightly warm air in heavy traffic. I will bring it to my repair shop for freon recharge after this shift.',
            repairShop: 'Reyes Auto Aircon, Makati',
            adminReply: 'Noted, thank you for informing us. Please update the notice once you have had the AC repaired.',
          };
        }
        if (
          t.id === 'TKT-103' &&
          t.adminReply === 'Oil change and filter replacement completed at the garage bay.'
        ) {
          return {
            ...t,
            message: 'Odometer reached 20,000 km. Letting Admin know I am bringing the unit for its engine oil and filter change today.',
            repairShop: 'QuickLube Service Center, Mandaluyong',
            driverRepairDoneAt: t.driverRepairDoneAt ?? t.updatedAt,
            adminReply: 'Acknowledged. Marked as resolved after driver reported oil change completed.',
          };
        }
        return t;
      }),
    };
  } catch {
    return createSeedState();
  }
}

export function saveFleetState(state: FleetState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function loadSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed || typeof parsed !== 'object' || !('type' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null): void {
  try {
    if (session === null) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}
