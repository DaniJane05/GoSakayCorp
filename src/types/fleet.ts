export type StaffRole = 'Super Admin' | 'Admin' | 'Accounting';

export type VehicleStatus = 'In Garage' | 'Out' | 'Overdue';

export type MaintenanceStatus = 'Operational' | 'Needs Repair' | 'In Maintenance';

export type CommissionType = 'percentage' | 'fixed';

export const PAYMENT_METHODS = [
  'GCash',
  'Maya',
  'GoTyme Bank',
  'QR Ph',
  'Credit & Debit Cards',
  'Bank Transfers',
  'Cash',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type VerificationStatus = 'Pending Verification' | 'Verified';

export type PayoutStatus = 'Pending' | 'Remitted';

export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';

export type TicketUrgency = 'Normal' | 'High' | 'Emergency';

export const TICKET_ISSUE_TYPES = [
  'Engine / Mechanical',
  'Flat Tire / Wheel',
  'Brake / Steering',
  'Battery / Electrical',
  'Air Conditioning',
  'Accident / Collision',
  'Routine Maintenance',
  'Other',
] as const;

export type TicketIssueType = (typeof TICKET_ISSUE_TYPES)[number];

export const SHIFT_SCHEDULES = [
  'Day Shift (6:00 AM - 6:00 PM)',
  'Night Shift (6:00 PM - 6:00 AM)',
  '24-Hour Shift',
  'Flexible / On-Call',
] as const;

export interface StaffUser {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
}

export interface CarOwner {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  payoutAccount: string;
  createdAt: string;
}

export interface Driver {
  id: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  pin: string;
  schedule: string;
  active: boolean;
  createdAt: string;
}

export interface GpsLocation {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: string;
  locationLabel: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  unitId: string;
  plateNumber: string;
  model: string;
  year: number;
  color: string;
  ownerId: string;
  ownerPin: string;
  assignedDriverId: string | null;
  rentalRate: number;
  allowedHours: number;
  maintenanceStatus: MaintenanceStatus;
  gps: GpsLocation;
  createdAt: string;
}

export interface FleetLog {
  id: string;
  vehicleId: string;
  driverId: string;
  paymentId: string;
  timeIn: string;
  dueAt: string;
  timeOut: string | null;
  wasOverdue: boolean;
  overdueNote?: string;
}

export interface RentalPayment {
  id: string;
  vehicleId: string;
  driverId: string;
  ownerId: string;
  method: PaymentMethod;
  referenceNumber: string;
  grossAmount: number;
  commissionType: CommissionType;
  commissionRate: number;
  commissionAmount: number;
  netOwnerPayout: number;
  paidAt: string;
  recordedBy: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  payoutStatus: PayoutStatus;
  remittedBy?: string;
  remittedAt?: string;
  usedForLogId: string | null;
}

export interface ServiceTicket {
  id: string;
  vehicleId: string;
  driverId: string;
  issueType: TicketIssueType;
  urgency: TicketUrgency;
  message: string;
  repairShop?: string;
  driverRepairDoneAt?: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  adminReply?: string;
  repliedBy?: string;
  repliedAt?: string;
}

export interface SystemSettings {
  commissionType: CommissionType;
  commissionValue: number;
  defaultRentalRate: number;
  defaultAllowedHours: number;
}

export interface FleetState {
  staffUsers: StaffUser[];
  owners: CarOwner[];
  drivers: Driver[];
  vehicles: Vehicle[];
  logs: FleetLog[];
  payments: RentalPayment[];
  tickets: ServiceTicket[];
  settings: SystemSettings;
}

export type Session =
  | { type: 'staff'; staffId: string }
  | { type: 'driver'; vehicleId: string; driverId: string }
  | { type: 'owner'; vehicleId: string; ownerId: string };

export type StaffPage =
  | 'dashboard'
  | 'live-fleet'
  | 'fleet-logs'
  | 'assignments'
  | 'overdue'
  | 'tickets'
  | 'payments'
  | 'payouts'
  | 'accounts'
  | 'settings';
