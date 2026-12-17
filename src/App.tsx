import { useCallback, useEffect, useRef, useState } from 'react';
import { DriverPortal } from './components/DriverPortal';
import { LoginPage } from './components/LoginPage';
import { OwnerPortal } from './components/OwnerPortal';
import { AccountsFleetView } from './components/staff/AccountsFleetView';
import { AssignmentsView } from './components/staff/AssignmentsView';
import { DashboardView } from './components/staff/DashboardView';
import { FleetLogsView } from './components/staff/FleetLogsView';
import { LiveFleetView } from './components/staff/LiveFleetView';
import { OverdueView } from './components/staff/OverdueView';
import { OwnerPayoutsView } from './components/staff/OwnerPayoutsView';
import { PaymentsView } from './components/staff/PaymentsView';
import { SettingsView } from './components/staff/SettingsView';
import { getAllowedPages, getDefaultPage, StaffLayout } from './components/staff/StaffLayout';
import { TicketsView } from './components/staff/TicketsView';
import {
  createSeedState,
  loadFleetState,
  loadSession,
  saveFleetState,
  saveSession,
} from './data/seedData';
import type {
  CarOwner,
  Driver,
  FleetState,
  MaintenanceStatus,
  PaymentMethod,
  Session,
  StaffPage,
  StaffUser,
  SystemSettings,
  TicketIssueType,
  TicketStatus,
  TicketUrgency,
  Vehicle,
} from './types/fleet';
import {
  authenticateDriver,
  authenticateOwner,
  authenticateStaff,
  calculateCommission,
  GARAGE_COORDS,
  generateId,
  getActiveLogForVehicle,
  getEffectiveVehicleStatus,
  getUnusedPaymentForVehicle,
  stepSimulatedGps,
} from './utils/fleetLogic';

export default function App() {
  const [state, setState] = useState<FleetState>(() => loadFleetState());
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [staffPage, setStaffPage] = useState<StaffPage>('dashboard');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const gpsStepRef = useRef<number>(1);

  useEffect(() => {
    saveFleetState(state);
  }, [state]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Ensure active staff page is always allowed for the current staff user's role
  const currentStaff =
    session?.type === 'staff'
      ? state.staffUsers.find((u) => u.id === session.staffId && u.active) ?? null
      : null;

  useEffect(() => {
    if (!currentStaff) return;
    const allowed = getAllowedPages(currentStaff.role);
    if (!allowed.includes(staffPage)) {
      setStaffPage(getDefaultPage(currentStaff.role));
    }
  }, [currentStaff, staffPage]);

  const handleStaffLogin = (username: string, password: string): string | null => {
    const res = authenticateStaff(state.staffUsers, username, password);
    if (!res.ok) return res.error;
    setSession({ type: 'staff', staffId: res.user.id });
    setStaffPage(getDefaultPage(res.user.role));
    return null;
  };

  const handleDriverLogin = (unitId: string, pin: string): string | null => {
    const res = authenticateDriver(state.vehicles, state.drivers, unitId, pin);
    if (!res.ok) return res.error;
    setSession({ type: 'driver', vehicleId: res.vehicle.id, driverId: res.driver.id });
    return null;
  };

  const handleOwnerLogin = (plateNumber: string, pin: string): string | null => {
    const res = authenticateOwner(state.vehicles, state.owners, plateNumber, pin);
    if (!res.ok) return res.error;
    setSession({ type: 'owner', vehicleId: res.vehicle.id, ownerId: res.owner.id });
    return null;
  };

  const handleLogout = () => {
    setSession(null);
  };

  const handleResetDemo = () => {
    const fresh = createSeedState(Date.now());
    setState(fresh);
    setSession(null);
    setNowMs(Date.now());
  };

  const recordPayment = (
    vehicleId: string,
    driverId: string,
    method: PaymentMethod,
    referenceNumber: string,
    grossAmount: number,
    recordedBy: string,
    autoVerify: boolean,
  ) => {
    setState((prev) => {
      const vehicle = prev.vehicles.find((v) => v.id === vehicleId);
      if (!vehicle) return prev;
      const calc = calculateCommission(grossAmount, prev.settings);
      const nowIso = new Date().toISOString();
      return {
        ...prev,
        payments: [
          {
            id: generateId('PAY').toUpperCase(),
            vehicleId,
            driverId,
            ownerId: vehicle.ownerId,
            method,
            referenceNumber,
            grossAmount: calc.grossAmount,
            commissionType: prev.settings.commissionType,
            commissionRate: prev.settings.commissionValue,
            commissionAmount: calc.commissionAmount,
            netOwnerPayout: calc.netOwnerPayout,
            paidAt: nowIso,
            recordedBy,
            verificationStatus: autoVerify ? 'Verified' : 'Pending Verification',
            verifiedBy: autoVerify ? recordedBy : undefined,
            verifiedAt: autoVerify ? nowIso : undefined,
            payoutStatus: 'Pending',
            usedForLogId: null,
          },
          ...prev.payments,
        ],
      };
    });
  };

  const handleDriverTimeIn = (vehicleId: string, driverId: string) => {
    setState((prev) => {
      const vehicle = prev.vehicles.find((v) => v.id === vehicleId);
      if (!vehicle) return prev;
      if (getActiveLogForVehicle(prev.logs, vehicleId)) return prev;
      if (vehicle.maintenanceStatus === 'In Maintenance') return prev;
      const unused = getUnusedPaymentForVehicle(prev.payments, vehicleId, driverId);
      if (!unused) return prev;

      const now = Date.now();
      const timeInIso = new Date(now).toISOString();
      const dueAtIso = new Date(now + vehicle.allowedHours * 3600 * 1000).toISOString();
      const logId = generateId('LOG').toUpperCase();

      gpsStepRef.current += 1;
      const nextGps = stepSimulatedGps(vehicle.gps, 'Out', timeInIso, gpsStepRef.current);

      return {
        ...prev,
        logs: [
          {
            id: logId,
            vehicleId,
            driverId,
            paymentId: unused.id,
            timeIn: timeInIso,
            dueAt: dueAtIso,
            timeOut: null,
            wasOverdue: false,
          },
          ...prev.logs,
        ],
        payments: prev.payments.map((p) =>
          p.id === unused.id ? { ...p, usedForLogId: logId } : p,
        ),
        vehicles: prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, gps: nextGps } : v)),
      };
    });
    setNowMs(Date.now());
  };

  const handleVehicleTimeOut = (vehicleId: string) => {
    setState((prev) => {
      const activeLog = getActiveLogForVehicle(prev.logs, vehicleId);
      if (!activeLog) return prev;
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      const wasOverdue = activeLog.wasOverdue || now > Date.parse(activeLog.dueAt);

      return {
        ...prev,
        logs: prev.logs.map((l) =>
          l.id === activeLog.id ? { ...l, timeOut: nowIso, wasOverdue } : l,
        ),
        vehicles: prev.vehicles.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                gps: stepSimulatedGps(v.gps, 'In Garage', nowIso, gpsStepRef.current),
              }
            : v,
        ),
      };
    });
    setNowMs(Date.now());
  };

  const handleSubmitTicket = (
    vehicleId: string,
    driverId: string,
    issueType: TicketIssueType,
    urgency: TicketUrgency,
    message: string,
    repairShop?: string,
  ) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: [
        {
          id: `TKT-${101 + prev.tickets.length}`,
          vehicleId,
          driverId,
          issueType,
          urgency,
          message,
          repairShop,
          status: 'Open',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        ...prev.tickets,
      ],
    }));
  };

  const handleDriverReportRepairDone = (ticketId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              driverRepairDoneAt: nowIso,
              updatedAt: nowIso,
            }
          : t,
      ),
    }));
  };

  const handleRefreshGps = useCallback((vehicleId: string) => {
    setState((prev) => {
      const vehicle = prev.vehicles.find((v) => v.id === vehicleId);
      if (!vehicle) return prev;
      const activeLog = getActiveLogForVehicle(prev.logs, vehicleId);
      const status = getEffectiveVehicleStatus(activeLog, Date.now());
      gpsStepRef.current += 1;
      const nextGps = stepSimulatedGps(
        vehicle.gps,
        status,
        new Date().toISOString(),
        gpsStepRef.current,
      );
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, gps: nextGps } : v)),
      };
    });
  }, []);

  const handleRefreshAllGps = useCallback(() => {
    setState((prev) => {
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      gpsStepRef.current += 1;
      const baseStep = gpsStepRef.current;
      return {
        ...prev,
        vehicles: prev.vehicles.map((v, idx) => {
          const activeLog = getActiveLogForVehicle(prev.logs, v.id);
          const status = getEffectiveVehicleStatus(activeLog, now);
          return {
            ...v,
            gps: stepSimulatedGps(v.gps, status, nowIso, baseStep + idx * 3),
          };
        }),
      };
    });
  }, []);

  const handleAssignDriver = (vehicleId: string, driverId: string | null) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id === vehicleId) return { ...v, assignedDriverId: driverId };
        if (driverId && v.assignedDriverId === driverId) return { ...v, assignedDriverId: null };
        return v;
      }),
    }));
  };

  const handleUpdateDriverSchedule = (driverId: string, schedule: string) => {
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, schedule } : d)),
    }));
  };

  const handleUpdateOverdueNote = (logId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.map((l) => (l.id === logId ? { ...l, overdueNote: note } : l)),
    }));
  };

  const handleUpdateTicket = (ticketId: string, status: TicketStatus, reply: string) => {
    const staffLabel = currentStaff ? `${currentStaff.fullName} (${currentStaff.role})` : 'Staff';
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              updatedAt: nowIso,
              adminReply: reply || t.adminReply,
              repliedBy: reply ? staffLabel : t.repliedBy,
              repliedAt: reply ? nowIso : t.repliedAt,
            }
          : t,
      ),
    }));
  };

  const handleUpdateMaintenance = (vehicleId: string, maintenanceStatus: MaintenanceStatus) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, maintenanceStatus } : v,
      ),
    }));
  };

  const handleVerifyPayment = (paymentId: string) => {
    const staffLabel = currentStaff ? `${currentStaff.fullName} (${currentStaff.role})` : 'Staff';
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === paymentId
          ? { ...p, verificationStatus: 'Verified', verifiedBy: staffLabel, verifiedAt: nowIso }
          : p,
      ),
    }));
  };

  const handleMarkRemitted = (paymentId: string) => {
    const staffLabel = currentStaff ? `${currentStaff.fullName} (${currentStaff.role})` : 'Staff';
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === paymentId
          ? { ...p, payoutStatus: 'Remitted', remittedBy: staffLabel, remittedAt: nowIso }
          : p,
      ),
    }));
  };

  const handleRemitAllForOwner = (ownerId: string) => {
    const staffLabel = currentStaff ? `${currentStaff.fullName} (${currentStaff.role})` : 'Staff';
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.ownerId === ownerId && p.payoutStatus === 'Pending'
          ? { ...p, payoutStatus: 'Remitted', remittedBy: staffLabel, remittedAt: nowIso }
          : p,
      ),
    }));
  };

  const handleSaveStaff = (
    data: Omit<StaffUser, 'id' | 'createdAt' | 'active'>,
    editId?: string,
  ) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          staffUsers: prev.staffUsers.map((u) => (u.id === editId ? { ...u, ...data } : u)),
        };
      }
      return {
        ...prev,
        staffUsers: [
          ...prev.staffUsers,
          { id: generateId('STF').toUpperCase(), ...data, active: true, createdAt: new Date().toISOString() },
        ],
      };
    });
  };

  const handleToggleStaffActive = (staffId: string) => {
    setState((prev) => ({
      ...prev,
      staffUsers: prev.staffUsers.map((u) =>
        u.id === staffId ? { ...u, active: !u.active } : u,
      ),
    }));
  };

  const handleSaveOwner = (data: Omit<CarOwner, 'id' | 'createdAt'>, editId?: string) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          owners: prev.owners.map((o) => (o.id === editId ? { ...o, ...data } : o)),
        };
      }
      return {
        ...prev,
        owners: [
          ...prev.owners,
          { id: generateId('OWN').toUpperCase(), ...data, createdAt: new Date().toISOString() },
        ],
      };
    });
  };

  const handleSaveVehicle = (data: Omit<Vehicle, 'id' | 'createdAt' | 'gps'>, editId?: string) => {
    setState((prev) => {
      const clearDupDriver = (v: Vehicle, targetId?: string) =>
        data.assignedDriverId && v.id !== targetId && v.assignedDriverId === data.assignedDriverId
          ? { ...v, assignedDriverId: null }
          : v;

      if (editId) {
        return {
          ...prev,
          vehicles: prev.vehicles.map((v) =>
            v.id === editId ? { ...v, ...data } : clearDupDriver(v, editId),
          ),
        };
      }
      const newId = generateId('VEH').toUpperCase();
      return {
        ...prev,
        vehicles: [
          ...prev.vehicles.map((v) => clearDupDriver(v)),
          {
            id: newId,
            ...data,
            gps: {
              lat: GARAGE_COORDS.lat,
              lng: GARAGE_COORDS.lng,
              speedKmh: 0,
              heading: 'N',
              locationLabel: GARAGE_COORDS.label,
              updatedAt: new Date().toISOString(),
            },
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });
  };

  const handleSaveDriver = (
    data: Omit<Driver, 'id' | 'createdAt' | 'active'>,
    editId?: string,
  ) => {
    setState((prev) => {
      if (editId) {
        return {
          ...prev,
          drivers: prev.drivers.map((d) => (d.id === editId ? { ...d, ...data } : d)),
        };
      }
      return {
        ...prev,
        drivers: [
          ...prev.drivers,
          { id: generateId('DRV').toUpperCase(), ...data, active: true, createdAt: new Date().toISOString() },
        ],
      };
    });
  };

  const handleToggleDriverActive = (driverId: string) => {
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, active: !d.active } : d)),
    }));
  };

  const handleSaveSettings = (next: SystemSettings, applyToVehicles: boolean) => {
    setState((prev) => ({
      ...prev,
      settings: next,
      vehicles: applyToVehicles
        ? prev.vehicles.map((v) => ({
            ...v,
            rentalRate: next.defaultRentalRate,
            allowedHours: next.defaultAllowedHours,
          }))
        : prev.vehicles,
    }));
  };

  // Render Driver Portal
  if (session?.type === 'driver') {
    const vehicle = state.vehicles.find((v) => v.id === session.vehicleId);
    const driver = state.drivers.find((d) => d.id === session.driverId && d.active);
    if (vehicle && driver) {
      return (
        <DriverPortal
          vehicle={vehicle}
          driver={driver}
          logs={state.logs}
          payments={state.payments}
          tickets={state.tickets}
          nowMs={nowMs}
          onSubmitPayment={(method, ref) =>
            recordPayment(
              vehicle.id,
              driver.id,
              method,
              ref,
              vehicle.rentalRate,
              `${driver.fullName} (Driver)`,
              false,
            )
          }
          onTimeIn={() => handleDriverTimeIn(vehicle.id, driver.id)}
          onTimeOut={() => handleVehicleTimeOut(vehicle.id)}
          onSubmitTicket={(issue, urgency, msg, shop) =>
            handleSubmitTicket(vehicle.id, driver.id, issue, urgency, msg, shop)
          }
          onReportRepairDone={handleDriverReportRepairDone}
          onLogout={handleLogout}
        />
      );
    }
  }

  // Render Car Owner Portal
  if (session?.type === 'owner') {
    const vehicle = state.vehicles.find((v) => v.id === session.vehicleId);
    const owner = state.owners.find((o) => o.id === session.ownerId);
    if (vehicle && owner) {
      const assignedDriver = vehicle.assignedDriverId
        ? state.drivers.find((d) => d.id === vehicle.assignedDriverId) ?? null
        : null;
      return (
        <OwnerPortal
          vehicle={vehicle}
          owner={owner}
          assignedDriver={assignedDriver}
          drivers={state.drivers}
          logs={state.logs}
          payments={state.payments}
          nowMs={nowMs}
          onRefreshGps={() => handleRefreshGps(vehicle.id)}
          onLogout={handleLogout}
        />
      );
    }
  }

  // Render Staff Dashboard
  if (currentStaff) {
    const allowed = new Set(getAllowedPages(currentStaff.role));
    const safePage: StaffPage = allowed.has(staffPage)
      ? staffPage
      : getDefaultPage(currentStaff.role);

    const overdueCount = state.vehicles.filter((v) => {
      const activeLog = getActiveLogForVehicle(state.logs, v.id);
      return getEffectiveVehicleStatus(activeLog, nowMs) === 'Overdue';
    }).length;
    const openTicketCount = state.tickets.filter((t) => t.status !== 'Resolved').length;
    const pendingVerifyCount = state.payments.filter(
      (p) => p.verificationStatus === 'Pending Verification',
    ).length;
    const pendingPayoutCount = state.payments.filter((p) => p.payoutStatus === 'Pending').length;

    const staffLabel = `${currentStaff.fullName} (${currentStaff.role})`;

    return (
      <StaffLayout
        user={currentStaff}
        activePage={safePage}
        overdueCount={overdueCount}
        openTicketCount={openTicketCount}
        pendingVerifyCount={pendingVerifyCount}
        pendingPayoutCount={pendingPayoutCount}
        onNavigate={setStaffPage}
        onLogout={handleLogout}
      >
        {safePage === 'dashboard' && (
          <DashboardView
            state={state}
            role={currentStaff.role}
            nowMs={nowMs}
            onNavigate={setStaffPage}
          />
        )}
        {safePage === 'live-fleet' && (
          <LiveFleetView
            state={state}
            nowMs={nowMs}
            onForceTimeOut={handleVehicleTimeOut}
            onRefreshAllGps={handleRefreshAllGps}
          />
        )}
        {safePage === 'fleet-logs' && <FleetLogsView state={state} nowMs={nowMs} />}
        {safePage === 'assignments' && (
          <AssignmentsView
            state={state}
            nowMs={nowMs}
            onAssignDriver={handleAssignDriver}
            onUpdateDriverSchedule={handleUpdateDriverSchedule}
          />
        )}
        {safePage === 'overdue' && (
          <OverdueView
            state={state}
            nowMs={nowMs}
            onUpdateOverdueNote={handleUpdateOverdueNote}
            onForceTimeOut={handleVehicleTimeOut}
          />
        )}
        {safePage === 'tickets' && (
          <TicketsView
            state={state}
            onUpdateTicket={handleUpdateTicket}
            onUpdateMaintenance={handleUpdateMaintenance}
          />
        )}
        {safePage === 'payments' && (
          <PaymentsView
            state={state}
            role={currentStaff.role}
            onLogPayment={(vId, dId, method, ref, amt) =>
              recordPayment(vId, dId, method, ref, amt, staffLabel, true)
            }
            onVerifyPayment={handleVerifyPayment}
            onMarkRemitted={handleMarkRemitted}
          />
        )}
        {safePage === 'payouts' && (
          <OwnerPayoutsView state={state} onRemitAllForOwner={handleRemitAllForOwner} />
        )}
        {safePage === 'accounts' && (
          <AccountsFleetView
            state={state}
            currentStaffId={currentStaff.id}
            onSaveStaff={handleSaveStaff}
            onToggleStaffActive={handleToggleStaffActive}
            onSaveOwner={handleSaveOwner}
            onSaveVehicle={handleSaveVehicle}
            onSaveDriver={handleSaveDriver}
            onToggleDriverActive={handleToggleDriverActive}
          />
        )}
        {safePage === 'settings' && (
          <SettingsView
            settings={state.settings}
            onSaveSettings={handleSaveSettings}
            onResetDemo={handleResetDemo}
          />
        )}
      </StaffLayout>
    );
  }

  return (
    <LoginPage
      onStaffLogin={handleStaffLogin}
      onDriverLogin={handleDriverLogin}
      onOwnerLogin={handleOwnerLogin}
      onResetDemo={handleResetDemo}
    />
  );
}
