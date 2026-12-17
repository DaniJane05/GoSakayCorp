import { useState, type FormEvent } from 'react';
import {
  SHIFT_SCHEDULES,
  type CarOwner,
  type Driver,
  type FleetState,
  type MaintenanceStatus,
  type StaffRole,
  type StaffUser,
  type Vehicle,
} from '../../types/fleet';
import { normalizePlate, normalizeUnitId } from '../../utils/fleetLogic';
import { formatCurrency } from '../../utils/format';
import { maintenanceTone, StatusBox } from '../StatusBox';

type SubTab = 'staff' | 'owners' | 'vehicles' | 'drivers';

interface AccountsFleetViewProps {
  state: FleetState;
  currentStaffId: string;
  onSaveStaff: (
    data: Omit<StaffUser, 'id' | 'createdAt' | 'active'>,
    editId?: string,
  ) => void;
  onToggleStaffActive: (staffId: string) => void;
  onSaveOwner: (data: Omit<CarOwner, 'id' | 'createdAt'>, editId?: string) => void;
  onSaveVehicle: (
    data: Omit<Vehicle, 'id' | 'createdAt' | 'gps'>,
    editId?: string,
  ) => void;
  onSaveDriver: (
    data: Omit<Driver, 'id' | 'createdAt' | 'active'>,
    editId?: string,
  ) => void;
  onToggleDriverActive: (driverId: string) => void;
}

export function AccountsFleetView({
  state,
  currentStaffId,
  onSaveStaff,
  onToggleStaffActive,
  onSaveOwner,
  onSaveVehicle,
  onSaveDriver,
  onToggleDriverActive,
}: AccountsFleetViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('staff');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Staff form
  const [editStaffId, setEditStaffId] = useState<string | undefined>(undefined);
  const [stName, setStName] = useState('');
  const [stUser, setStUser] = useState('');
  const [stPass, setStPass] = useState('');
  const [stRole, setStRole] = useState<StaffRole>('Admin');

  // Owner form
  const [editOwnerId, setEditOwnerId] = useState<string | undefined>(undefined);
  const [owName, setOwName] = useState('');
  const [owPhone, setOwPhone] = useState('');
  const [owEmail, setOwEmail] = useState('');
  const [owAccount, setOwAccount] = useState('');

  // Vehicle form
  const [editVehicleId, setEditVehicleId] = useState<string | undefined>(undefined);
  const [vhUnit, setVhUnit] = useState('');
  const [vhPlate, setVhPlate] = useState('');
  const [vhModel, setVhModel] = useState('');
  const [vhYear, setVhYear] = useState('2024');
  const [vhColor, setVhColor] = useState('');
  const [vhOwnerId, setVhOwnerId] = useState(state.owners[0]?.id ?? '');
  const [vhOwnerPin, setVhOwnerPin] = useState('');
  const [vhDriverId, setVhDriverId] = useState('');
  const [vhRate, setVhRate] = useState(String(state.settings.defaultRentalRate));
  const [vhHours, setVhHours] = useState(String(state.settings.defaultAllowedHours));
  const [vhMaint, setVhMaint] = useState<MaintenanceStatus>('Operational');

  // Driver form
  const [editDriverId, setEditDriverId] = useState<string | undefined>(undefined);
  const [drName, setDrName] = useState('');
  const [drPhone, setDrPhone] = useState('');
  const [drLicense, setDrLicense] = useState('');
  const [drPin, setDrPin] = useState('');
  const [drSchedule, setDrSchedule] = useState<string>(SHIFT_SCHEDULES[0]);

  const ownerMap = new Map(state.owners.map((o) => [o.id, o]));
  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));

  const clearFeedback = () => {
    setError(null);
    setNotice(null);
  };

  const resetStaffForm = () => {
    setEditStaffId(undefined);
    setStName('');
    setStUser('');
    setStPass('');
    setStRole('Admin');
  };

  const handleStaffSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!stName.trim() || !stUser.trim() || stPass.length < 4) {
      setError('Full name, username, and password (at least 4 characters) are required.');
      return;
    }
    const duplicate = state.staffUsers.some(
      (u) => u.id !== editStaffId && u.username.toLowerCase() === stUser.trim().toLowerCase(),
    );
    if (duplicate) {
      setError('Username is already taken.');
      return;
    }
    onSaveStaff(
      { fullName: stName.trim(), username: stUser.trim(), password: stPass, role: stRole },
      editStaffId,
    );
    setNotice(editStaffId ? 'Staff account updated.' : 'New staff account created.');
    resetStaffForm();
  };

  const resetOwnerForm = () => {
    setEditOwnerId(undefined);
    setOwName('');
    setOwPhone('');
    setOwEmail('');
    setOwAccount('');
  };

  const handleOwnerSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!owName.trim() || !owPhone.trim() || !owAccount.trim()) {
      setError('Owner name, contact phone, and payout account are required.');
      return;
    }
    onSaveOwner(
      {
        fullName: owName.trim(),
        phone: owPhone.trim(),
        email: owEmail.trim(),
        payoutAccount: owAccount.trim(),
      },
      editOwnerId,
    );
    setNotice(editOwnerId ? 'Car owner updated.' : 'New car owner registered.');
    resetOwnerForm();
  };

  const resetVehicleForm = () => {
    setEditVehicleId(undefined);
    setVhUnit('');
    setVhPlate('');
    setVhModel('');
    setVhYear('2024');
    setVhColor('');
    setVhOwnerId(state.owners[0]?.id ?? '');
    setVhOwnerPin('');
    setVhDriverId('');
    setVhRate(String(state.settings.defaultRentalRate));
    setVhHours(String(state.settings.defaultAllowedHours));
    setVhMaint('Operational');
  };

  const handleVehicleSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const rateNum = Number(vhRate);
    const hoursNum = Number(vhHours);
    const yearNum = Number(vhYear);
    if (!vhUnit.trim() || !vhPlate.trim() || !vhModel.trim() || !vhOwnerId) {
      setError('Unit ID, Plate Number, Model, and Car Owner are required.');
      return;
    }
    if (vhOwnerPin.trim().length < 4) {
      setError('Car Owner PIN must be at least 4 characters.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum <= 0 || !Number.isFinite(hoursNum) || hoursNum <= 0) {
      setError('Rental rate and allowed duration hours must be greater than zero.');
      return;
    }
    const dupUnit = state.vehicles.some(
      (v) => v.id !== editVehicleId && normalizeUnitId(v.unitId) === normalizeUnitId(vhUnit),
    );
    if (dupUnit) {
      setError('Unit ID already exists.');
      return;
    }
    const dupPlate = state.vehicles.some(
      (v) => v.id !== editVehicleId && normalizePlate(v.plateNumber) === normalizePlate(vhPlate),
    );
    if (dupPlate) {
      setError('Plate Number already exists.');
      return;
    }
    onSaveVehicle(
      {
        unitId: normalizeUnitId(vhUnit),
        plateNumber: vhPlate.trim().toUpperCase(),
        model: vhModel.trim(),
        year: Number.isFinite(yearNum) && yearNum > 1990 ? yearNum : 2024,
        color: vhColor.trim() || 'White',
        ownerId: vhOwnerId,
        ownerPin: vhOwnerPin.trim(),
        assignedDriverId: vhDriverId || null,
        rentalRate: rateNum,
        allowedHours: hoursNum,
        maintenanceStatus: vhMaint,
      },
      editVehicleId,
    );
    setNotice(editVehicleId ? 'Vehicle updated.' : 'New vehicle registered.');
    resetVehicleForm();
  };

  const resetDriverForm = () => {
    setEditDriverId(undefined);
    setDrName('');
    setDrPhone('');
    setDrLicense('');
    setDrPin('');
    setDrSchedule(SHIFT_SCHEDULES[0]);
  };

  const handleDriverSubmit = (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!drName.trim() || !drPhone.trim() || !drLicense.trim()) {
      setError('Driver name, phone, and license number are required.');
      return;
    }
    if (drPin.trim().length < 4) {
      setError('Driver PIN must be at least 4 characters.');
      return;
    }
    onSaveDriver(
      {
        fullName: drName.trim(),
        phone: drPhone.trim(),
        licenseNumber: drLicense.trim().toUpperCase(),
        pin: drPin.trim(),
        schedule: drSchedule,
      },
      editDriverId,
    );
    setNotice(editDriverId ? 'Driver updated.' : 'New driver registered.');
    resetDriverForm();
  };

  const tabs: { id: SubTab; label: string }[] = [
    { id: 'staff', label: `Staff Accounts (${state.staffUsers.length})` },
    { id: 'owners', label: `Car Owners (${state.owners.length})` },
    { id: 'vehicles', label: `Vehicles (${state.vehicles.length})` },
    { id: 'drivers', label: `Drivers (${state.drivers.length})` },
  ];

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2">
        <h1 className="text-lg font-bold text-[#3B185F]">Accounts &amp; Fleet Registration</h1>
        <p className="text-xs text-[#5B2C6F]">
          Super Admin management for employee accounts, car owners, vehicles, and drivers
        </p>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap border-t border-l border-[#8E44AD] bg-[#E8DAEF]" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={subTab === t.id}
            onClick={() => {
              setSubTab(t.id);
              clearFeedback();
            }}
            className={`px-3 py-2 text-xs font-bold border-r border-b border-[#8E44AD] cursor-pointer text-center sm:text-left ${
              subTab === t.id
                ? 'bg-[#6A0DAD] text-white'
                : 'bg-[#E8DAEF] text-[#3B185F] hover:bg-[#D2B4DE]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="bg-[#FADBD8] border border-[#C0392B] text-[#78281F] px-3 py-2 text-xs font-bold"
        >
          {error}
        </div>
      )}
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

      {/* Staff Accounts */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          <section className="box-panel">
            <div className="box-header-secondary">
              {editStaffId ? 'Edit Staff Account' : 'Create Employee Account (Admin / Accounting)'}
            </div>
            <form onSubmit={handleStaffSubmit} className="p-3 space-y-3" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="st-name" className="field-label">Full Name</label>
                  <input id="st-name" className="field-input" value={stName} onChange={(e) => setStName(e.target.value)} placeholder="e.g. Marco Cruz" />
                </div>
                <div>
                  <label htmlFor="st-user" className="field-label">Username</label>
                  <input id="st-user" className="field-input font-code" value={stUser} onChange={(e) => setStUser(e.target.value)} placeholder="e.g. admin2" />
                </div>
                <div>
                  <label htmlFor="st-pass" className="field-label">Password</label>
                  <input id="st-pass" type="text" className="field-input font-code" value={stPass} onChange={(e) => setStPass(e.target.value)} placeholder="Min. 4 chars" />
                </div>
                <div>
                  <label htmlFor="st-role" className="field-label">Role</label>
                  <select id="st-role" className="field-input" value={stRole} onChange={(e) => setStRole(e.target.value as StaffRole)}>
                    <option value="Admin">Admin</option>
                    <option value="Accounting">Accounting</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary btn-sm">
                  {editStaffId ? 'Update Account' : 'Create Account'}
                </button>
                {editStaffId && (
                  <button type="button" className="btn-secondary btn-sm" onClick={resetStaffForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="box-panel">
            <div className="box-header-secondary">Registered Staff Accounts</div>
            <div className="p-3 overflow-x-auto">
              <table className="text-xs">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Username</th>
                    <th>Password</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {state.staffUsers.map((u, idx) => (
                    <tr key={u.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                      <td className="font-bold">{u.fullName}</td>
                      <td className="font-code">{u.username}</td>
                      <td className="font-code">{u.password}</td>
                      <td>{u.role}</td>
                      <td>
                        <StatusBox label={u.active ? 'Active' : 'Inactive'} tone={u.active ? 'green' : 'gray'} />
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => {
                              setEditStaffId(u.id);
                              setStName(u.fullName);
                              setStUser(u.username);
                              setStPass(u.password);
                              setStRole(u.role);
                              clearFeedback();
                            }}
                          >
                            Edit
                          </button>
                          {u.id !== currentStaffId && (
                            <button
                              type="button"
                              className={u.active ? 'btn-danger btn-sm' : 'btn-success btn-sm'}
                              onClick={() => {
                                onToggleStaffActive(u.id);
                                setNotice(`${u.username} marked as ${u.active ? 'Inactive' : 'Active'}.`);
                              }}
                            >
                              {u.active ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Car Owners */}
      {subTab === 'owners' && (
        <div className="space-y-4">
          <section className="box-panel">
            <div className="box-header-secondary">
              {editOwnerId ? 'Edit Car Owner' : 'Register New Car Owner'}
            </div>
            <form onSubmit={handleOwnerSubmit} className="p-3 space-y-3" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="ow-name" className="field-label">Full Name</label>
                  <input id="ow-name" className="field-input" value={owName} onChange={(e) => setOwName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="ow-phone" className="field-label">Contact Phone</label>
                  <input id="ow-phone" className="field-input" value={owPhone} onChange={(e) => setOwPhone(e.target.value)} placeholder="0917-000-0000" />
                </div>
                <div>
                  <label htmlFor="ow-email" className="field-label">Email (Optional)</label>
                  <input id="ow-email" type="email" className="field-input" value={owEmail} onChange={(e) => setOwEmail(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="ow-acct" className="field-label">Payout Bank / E-Wallet</label>
                  <input id="ow-acct" className="field-input" value={owAccount} onChange={(e) => setOwAccount(e.target.value)} placeholder="e.g. BPI 0012-3456-78" />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary btn-sm">
                  {editOwnerId ? 'Update Owner' : 'Register Owner'}
                </button>
                {editOwnerId && (
                  <button type="button" className="btn-secondary btn-sm" onClick={resetOwnerForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="box-panel">
            <div className="box-header-secondary">Registered Car Owners</div>
            <div className="p-3 overflow-x-auto">
              <table className="text-xs">
                <thead>
                  <tr>
                    <th>Owner Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Payout Account</th>
                    <th>Vehicles</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.owners.map((o, idx) => (
                    <tr key={o.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                      <td className="font-bold">{o.fullName}</td>
                      <td className="font-code">{o.phone}</td>
                      <td>{o.email || '—'}</td>
                      <td className="font-code">{o.payoutAccount}</td>
                      <td className="tabular-nums">
                        {state.vehicles.filter((v) => v.ownerId === o.id).length}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => {
                            setEditOwnerId(o.id);
                            setOwName(o.fullName);
                            setOwPhone(o.phone);
                            setOwEmail(o.email);
                            setOwAccount(o.payoutAccount);
                            clearFeedback();
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Vehicles */}
      {subTab === 'vehicles' && (
        <div className="space-y-4">
          <section className="box-panel">
            <div className="box-header-secondary">
              {editVehicleId ? 'Edit Vehicle' : 'Register New Vehicle'}
            </div>
            <form onSubmit={handleVehicleSubmit} className="p-3 space-y-3" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="vh-unit" className="field-label">Unit ID</label>
                  <input id="vh-unit" className="field-input font-code" value={vhUnit} onChange={(e) => setVhUnit(e.target.value)} placeholder="UNIT-106" />
                </div>
                <div>
                  <label htmlFor="vh-plate" className="field-label">Plate Number</label>
                  <input id="vh-plate" className="field-input font-code" value={vhPlate} onChange={(e) => setVhPlate(e.target.value)} placeholder="NGE 6061" />
                </div>
                <div>
                  <label htmlFor="vh-model" className="field-label">Make &amp; Model</label>
                  <input id="vh-model" className="field-input" value={vhModel} onChange={(e) => setVhModel(e.target.value)} placeholder="Toyota Vios 1.3 XE" />
                </div>
                <div>
                  <label htmlFor="vh-year" className="field-label">Year / Color</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input id="vh-year" type="number" className="field-input" value={vhYear} onChange={(e) => setVhYear(e.target.value)} />
                    <input aria-label="Vehicle Color" className="field-input" value={vhColor} onChange={(e) => setVhColor(e.target.value)} placeholder="White" />
                  </div>
                </div>
                <div>
                  <label htmlFor="vh-owner" className="field-label">Car Owner</label>
                  <select id="vh-owner" className="field-input" value={vhOwnerId} onChange={(e) => setVhOwnerId(e.target.value)}>
                    <option value="">-- Select Owner --</option>
                    {state.owners.map((o) => (
                      <option key={o.id} value={o.id}>{o.fullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="vh-pin" className="field-label">Car Owner Portal PIN</label>
                  <input id="vh-pin" className="field-input font-code" value={vhOwnerPin} onChange={(e) => setVhOwnerPin(e.target.value)} placeholder="e.g. 9606" />
                </div>
                <div>
                  <label htmlFor="vh-driver" className="field-label">Assigned Driver</label>
                  <select id="vh-driver" className="field-input" value={vhDriverId} onChange={(e) => setVhDriverId(e.target.value)}>
                    <option value="">-- Unassigned --</option>
                    {state.drivers.filter((d) => d.active).map((d) => (
                      <option key={d.id} value={d.id}>{d.fullName} (PIN: {d.pin})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="vh-maint" className="field-label">Maintenance Status</label>
                  <select id="vh-maint" className="field-input" value={vhMaint} onChange={(e) => setVhMaint(e.target.value as MaintenanceStatus)}>
                    <option value="Operational">Operational</option>
                    <option value="Needs Repair">Needs Repair</option>
                    <option value="In Maintenance">In Maintenance</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="vh-rate" className="field-label">Rental Rate (₱)</label>
                  <input id="vh-rate" type="number" className="field-input tabular-nums" value={vhRate} onChange={(e) => setVhRate(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="vh-hours" className="field-label">Allowed Hours</label>
                  <input id="vh-hours" type="number" className="field-input tabular-nums" value={vhHours} onChange={(e) => setVhHours(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary btn-sm">
                  {editVehicleId ? 'Update Vehicle' : 'Register Vehicle'}
                </button>
                {editVehicleId && (
                  <button type="button" className="btn-secondary btn-sm" onClick={resetVehicleForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="box-panel">
            <div className="box-header-secondary">Enrolled Fleet Vehicles</div>
            <div className="p-3 overflow-x-auto">
              <table className="text-xs">
                <thead>
                  <tr>
                    <th>Unit ID</th>
                    <th>Plate No.</th>
                    <th>Model</th>
                    <th>Owner</th>
                    <th>Owner PIN</th>
                    <th>Driver</th>
                    <th className="text-right">Rate</th>
                    <th>Maint.</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.vehicles.map((v, idx) => (
                    <tr key={v.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                      <td className="font-code font-bold">{v.unitId}</td>
                      <td className="font-code">{v.plateNumber}</td>
                      <td>{v.year} {v.model}</td>
                      <td>{ownerMap.get(v.ownerId)?.fullName ?? '—'}</td>
                      <td className="font-code">{v.ownerPin}</td>
                      <td>{v.assignedDriverId ? driverMap.get(v.assignedDriverId)?.fullName ?? '—' : 'Unassigned'}</td>
                      <td className="text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(v.rentalRate)} / {v.allowedHours}h
                      </td>
                      <td>
                        <StatusBox label={v.maintenanceStatus} tone={maintenanceTone(v.maintenanceStatus)} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => {
                            setEditVehicleId(v.id);
                            setVhUnit(v.unitId);
                            setVhPlate(v.plateNumber);
                            setVhModel(v.model);
                            setVhYear(String(v.year));
                            setVhColor(v.color);
                            setVhOwnerId(v.ownerId);
                            setVhOwnerPin(v.ownerPin);
                            setVhDriverId(v.assignedDriverId ?? '');
                            setVhRate(String(v.rentalRate));
                            setVhHours(String(v.allowedHours));
                            setVhMaint(v.maintenanceStatus);
                            clearFeedback();
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Drivers */}
      {subTab === 'drivers' && (
        <div className="space-y-4">
          <section className="box-panel">
            <div className="box-header-secondary">
              {editDriverId ? 'Edit Driver' : 'Register New Driver'}
            </div>
            <form onSubmit={handleDriverSubmit} className="p-3 space-y-3" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label htmlFor="dr-name" className="field-label">Full Name</label>
                  <input id="dr-name" className="field-input" value={drName} onChange={(e) => setDrName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="dr-phone" className="field-label">Phone</label>
                  <input id="dr-phone" className="field-input" value={drPhone} onChange={(e) => setDrPhone(e.target.value)} placeholder="0917-000-0000" />
                </div>
                <div>
                  <label htmlFor="dr-lic" className="field-label">License Number</label>
                  <input id="dr-lic" className="field-input font-code" value={drLicense} onChange={(e) => setDrLicense(e.target.value)} placeholder="N01-23-123456" />
                </div>
                <div>
                  <label htmlFor="dr-pin" className="field-label">Driver Portal PIN</label>
                  <input id="dr-pin" className="field-input font-code" value={drPin} onChange={(e) => setDrPin(e.target.value)} placeholder="e.g. 6666" />
                </div>
                <div>
                  <label htmlFor="dr-sched" className="field-label">Shift Schedule</label>
                  <select id="dr-sched" className="field-input" value={drSchedule} onChange={(e) => setDrSchedule(e.target.value)}>
                    {SHIFT_SCHEDULES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary btn-sm">
                  {editDriverId ? 'Update Driver' : 'Register Driver'}
                </button>
                {editDriverId && (
                  <button type="button" className="btn-secondary btn-sm" onClick={resetDriverForm}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="box-panel">
            <div className="box-header-secondary">Registered Drivers</div>
            <div className="p-3 overflow-x-auto">
              <table className="text-xs">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Phone</th>
                    <th>License No.</th>
                    <th>PIN</th>
                    <th>Assigned Unit</th>
                    <th>Schedule</th>
                    <th>Status</th>
                    <th>Actions</th>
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
                        <td className="font-code font-bold">{d.pin}</td>
                        <td className="font-code">{unit ? unit.unitId : 'None'}</td>
                        <td>{d.schedule}</td>
                        <td>
                          <StatusBox label={d.active ? 'Active' : 'Inactive'} tone={d.active ? 'green' : 'gray'} />
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => {
                                setEditDriverId(d.id);
                                setDrName(d.fullName);
                                setDrPhone(d.phone);
                                setDrLicense(d.licenseNumber);
                                setDrPin(d.pin);
                                setDrSchedule(d.schedule);
                                clearFeedback();
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={d.active ? 'btn-danger btn-sm' : 'btn-success btn-sm'}
                              onClick={() => {
                                onToggleDriverActive(d.id);
                                setNotice(`${d.fullName} marked as ${d.active ? 'Inactive' : 'Active'}.`);
                              }}
                            >
                              {d.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
