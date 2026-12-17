import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateDriver,
  authenticateOwner,
  authenticateStaff,
  calculateCommission,
  canDriverTimeIn,
  computeOwnerPayoutSummaries,
  filterPayments,
  GARAGE_COORDS,
  getEffectiveVehicleStatus,
  getOverdueMinutes,
  normalizePlate,
  stepSimulatedGps,
  validatePaymentSubmission,
} from './fleetLogic';
import type { CarOwner, Driver, FleetLog, RentalPayment, StaffUser, Vehicle } from '../types/fleet';

const sampleStaff: StaffUser[] = [
  {
    id: 'st-1',
    username: 'admin',
    password: 'secret',
    fullName: 'Test Admin',
    role: 'Admin',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'st-2',
    username: 'disabled',
    password: 'secret',
    fullName: 'Old Staff',
    role: 'Accounting',
    active: false,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

const sampleOwners: CarOwner[] = [
  {
    id: 'o-1',
    fullName: 'Owner One',
    phone: '0917-111-1111',
    email: 'o1@example.com',
    payoutAccount: 'BPI 111',
    createdAt: '2026-01-01T00:00:00Z',
  },
];

const sampleDrivers: Driver[] = [
  {
    id: 'd-1',
    fullName: 'Driver One',
    phone: '0917-222-2222',
    licenseNumber: 'N01-11-111',
    pin: '1234',
    schedule: 'Day Shift',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

const sampleVehicles: Vehicle[] = [
  {
    id: 'v-1',
    unitId: 'UNIT-101',
    plateNumber: 'NGA 1014',
    model: 'Toyota Vios',
    year: 2023,
    color: 'White',
    ownerId: 'o-1',
    ownerPin: '9999',
    assignedDriverId: 'd-1',
    rentalRate: 1200,
    allowedHours: 12,
    maintenanceStatus: 'Operational',
    gps: {
      lat: GARAGE_COORDS.lat,
      lng: GARAGE_COORDS.lng,
      speedKmh: 0,
      heading: 'N',
      locationLabel: GARAGE_COORDS.label,
      updatedAt: '2026-01-01T00:00:00Z',
    },
    createdAt: '2026-01-01T00:00:00Z',
  },
];

test('calculateCommission computes percentage and fixed fees accurately', () => {
  const pct = calculateCommission(1200, { commissionType: 'percentage', commissionValue: 20 });
  assert.deepEqual(pct, { grossAmount: 1200, commissionAmount: 240, netOwnerPayout: 960 });

  const fixed = calculateCommission(1200, { commissionType: 'fixed', commissionValue: 250 });
  assert.deepEqual(fixed, { grossAmount: 1200, commissionAmount: 250, netOwnerPayout: 950 });

  const capped = calculateCommission(200, { commissionType: 'fixed', commissionValue: 500 });
  assert.deepEqual(capped, { grossAmount: 200, commissionAmount: 200, netOwnerPayout: 0 });
});

test('staff, driver, and owner authentication enforce active status and PINs', () => {
  const okStaff = authenticateStaff(sampleStaff, 'ADMIN', 'secret');
  assert.equal(okStaff.ok, true);

  const inactiveStaff = authenticateStaff(sampleStaff, 'disabled', 'secret');
  assert.equal(inactiveStaff.ok, false);

  const okDriver = authenticateDriver(sampleVehicles, sampleDrivers, 'unit-101', '1234');
  assert.equal(okDriver.ok, true);

  const badDriver = authenticateDriver(sampleVehicles, sampleDrivers, 'UNIT-101', '0000');
  assert.equal(badDriver.ok, false);

  assert.equal(normalizePlate('nga-1014'), 'NGA1014');
  const okOwner = authenticateOwner(sampleVehicles, sampleOwners, 'nga1014', '9999');
  assert.equal(okOwner.ok, true);
});

test('vehicle status transitions between In Garage, Out, and Overdue', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  assert.equal(getEffectiveVehicleStatus(null, now), 'In Garage');

  const activeOut: FleetLog = {
    id: 'l-1',
    vehicleId: 'v-1',
    driverId: 'd-1',
    paymentId: 'p-1',
    timeIn: '2026-12-16T08:00:00Z',
    dueAt: '2026-12-16T20:00:00Z',
    timeOut: null,
    wasOverdue: false,
  };
  assert.equal(getEffectiveVehicleStatus(activeOut, now), 'Out');
  assert.equal(getOverdueMinutes(activeOut, now), 0);

  const overdueLog: FleetLog = {
    ...activeOut,
    dueAt: '2026-12-16T10:30:00Z',
  };
  assert.equal(getEffectiveVehicleStatus(overdueLog, now), 'Overdue');
  assert.equal(getOverdueMinutes(overdueLog, now), 90);
});

test('canDriverTimeIn blocks without payment or when in maintenance', () => {
  const noPay = canDriverTimeIn({ maintenanceStatus: 'Operational' }, null, null);
  assert.equal(noPay.allowed, false);

  const payment: RentalPayment = {
    id: 'p-1',
    vehicleId: 'v-1',
    driverId: 'd-1',
    ownerId: 'o-1',
    method: 'GCash',
    referenceNumber: 'GC123456',
    grossAmount: 1200,
    commissionType: 'percentage',
    commissionRate: 20,
    commissionAmount: 240,
    netOwnerPayout: 960,
    paidAt: '2026-12-16T08:00:00Z',
    recordedBy: 'Driver',
    verificationStatus: 'Pending Verification',
    payoutStatus: 'Pending',
    usedForLogId: null,
  };

  const maint = canDriverTimeIn({ maintenanceStatus: 'In Maintenance' }, null, payment);
  assert.equal(maint.allowed, false);

  const ok = canDriverTimeIn({ maintenanceStatus: 'Operational' }, null, payment);
  assert.equal(ok.allowed, true);
});

test('validatePaymentSubmission requires reference for digital methods but not cash', () => {
  assert.equal(validatePaymentSubmission('GCash', '', true, 1200).ok, false);
  assert.equal(validatePaymentSubmission('GCash', 'GC-9988', false, 1200).ok, false);
  assert.equal(validatePaymentSubmission('GCash', 'GC-9988', true, 1200).ok, true);
  assert.equal(validatePaymentSubmission('Cash', '', true, 1200).ok, true);
});

test('filterPayments and computeOwnerPayoutSummaries aggregate accurately', () => {
  const payments: RentalPayment[] = [
    {
      id: 'p-1',
      vehicleId: 'v-1',
      driverId: 'd-1',
      ownerId: 'o-1',
      method: 'GCash',
      referenceNumber: 'GC-1111',
      grossAmount: 1200,
      commissionType: 'percentage',
      commissionRate: 20,
      commissionAmount: 240,
      netOwnerPayout: 960,
      paidAt: '2026-12-16T01:00:00Z',
      recordedBy: 'Driver',
      verificationStatus: 'Verified',
      payoutStatus: 'Remitted',
      usedForLogId: 'l-1',
    },
    {
      id: 'p-2',
      vehicleId: 'v-1',
      driverId: 'd-1',
      ownerId: 'o-1',
      method: 'Maya',
      referenceNumber: 'MY-2222',
      grossAmount: 1200,
      commissionType: 'percentage',
      commissionRate: 20,
      commissionAmount: 240,
      netOwnerPayout: 960,
      paidAt: '2026-12-16T02:00:00Z',
      recordedBy: 'Driver',
      verificationStatus: 'Pending Verification',
      payoutStatus: 'Pending',
      usedForLogId: null,
    },
  ];

  const filtered = filterPayments(payments, sampleVehicles, sampleDrivers, sampleOwners, {
    method: 'GCash',
    payoutStatus: 'All',
    verificationStatus: 'All',
    search: '1111',
  });
  assert.equal(filtered.length, 1);

  const summaries = computeOwnerPayoutSummaries(sampleOwners, sampleVehicles, payments);
  assert.equal(summaries[0].totalGross, 2400);
  assert.equal(summaries[0].totalCommission, 480);
  assert.equal(summaries[0].remittedNet, 960);
  assert.equal(summaries[0].pendingNet, 960);
  assert.equal(summaries[0].pendingCount, 1);
});

test('stepSimulatedGps keeps parked vehicle at garage and moves active vehicle', () => {
  const parked = stepSimulatedGps(sampleVehicles[0].gps, 'In Garage', '2026-12-16T12:00:00Z', 1);
  assert.equal(parked.speedKmh, 0);
  assert.equal(parked.lat, GARAGE_COORDS.lat);

  const moving = stepSimulatedGps(sampleVehicles[0].gps, 'Out', '2026-12-16T12:05:00Z', 2);
  assert.notEqual(moving.lat, GARAGE_COORDS.lat);
});
