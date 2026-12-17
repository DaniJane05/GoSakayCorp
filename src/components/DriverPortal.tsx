import { useState, type FormEvent } from 'react';
import {
  PAYMENT_METHODS,
  TICKET_ISSUE_TYPES,
  type Driver,
  type FleetLog,
  type PaymentMethod,
  type RentalPayment,
  type ServiceTicket,
  type TicketIssueType,
  type TicketUrgency,
  type Vehicle,
} from '../types/fleet';
import {
  canDriverTimeIn,
  getActiveLogForVehicle,
  getEffectiveVehicleStatus,
  getOverdueMinutes,
  getUnusedPaymentForVehicle,
  validatePaymentSubmission,
} from '../utils/fleetLogic';
import {
  formatCurrency,
  formatDateTime,
  formatDurationBetween,
  formatOverdueDuration,
} from '../utils/format';
import {
  maintenanceTone,
  StatusBox,
  ticketStatusTone,
  urgencyTone,
  vehicleStatusTone,
} from './StatusBox';

interface DriverPortalProps {
  vehicle: Vehicle;
  driver: Driver;
  logs: FleetLog[];
  payments: RentalPayment[];
  tickets: ServiceTicket[];
  nowMs: number;
  onSubmitPayment: (method: PaymentMethod, referenceNumber: string) => void;
  onTimeIn: () => void;
  onTimeOut: () => void;
  onSubmitTicket: (
    issueType: TicketIssueType,
    urgency: TicketUrgency,
    message: string,
    repairShop?: string,
  ) => void;
  onReportRepairDone: (ticketId: string) => void;
  onLogout: () => void;
}

function getPaymentInstruction(method: PaymentMethod, amount: number): string {
  const amt = formatCurrency(amount);
  switch (method) {
    case 'GCash':
      return `Send ${amt} to GCash 0917-555-0100 (GoSakay Corp PH) and enter the 13-digit or transaction reference number below.`;
    case 'Maya':
      return `Send ${amt} to Maya 0918-555-0100 (GoSakay Corp PH) and enter the reference number below.`;
    case 'GoTyme Bank':
      return `Transfer ${amt} to GoTyme Bank Account 0123-4567-8901 (GoSakay Corp PH) and enter the reference number below.`;
    case 'QR Ph':
      return `Scan the QR Ph code at the garage desk (or on your dispatch sheet) to pay ${amt}, then enter the reference number below.`;
    case 'Credit & Debit Cards':
      return `Swipe or tap your card at the garage POS terminal for ${amt} and enter the approval / trace reference code below.`;
    case 'Bank Transfers':
      return `Transfer ${amt} via InstaPay/PESONet to BPI 2468-1357-90 (GoSakay Corp PH) and enter the bank reference number below.`;
    case 'Cash':
      return `Hand ${amt} directly to the garage cashier or dispatcher on duty. You may enter the receipt number below or leave it blank.`;
  }
}

export function DriverPortal({
  vehicle,
  driver,
  logs,
  payments,
  tickets,
  nowMs,
  onSubmitPayment,
  onTimeIn,
  onTimeOut,
  onSubmitTicket,
  onReportRepairDone,
  onLogout,
}: DriverPortalProps) {
  const [method, setMethod] = useState<PaymentMethod>('GCash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const [issueType, setIssueType] = useState<TicketIssueType>('Engine / Mechanical');
  const [urgency, setUrgency] = useState<TicketUrgency>('Normal');
  const [repairShop, setRepairShop] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [repairAck, setRepairAck] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const activeLog = getActiveLogForVehicle(logs, vehicle.id);
  const status = getEffectiveVehicleStatus(activeLog, nowMs);
  const overdueMins = getOverdueMinutes(activeLog, nowMs);
  const unusedPayment = getUnusedPaymentForVehicle(payments, vehicle.id, driver.id);
  const timeInCheck = canDriverTimeIn(vehicle, activeLog, unusedPayment);

  const vehicleLogs = logs
    .filter((l) => l.vehicleId === vehicle.id)
    .sort((a, b) => Date.parse(b.timeIn) - Date.parse(a.timeIn))
    .slice(0, 10);

  const driverTickets = tickets
    .filter((t) => t.vehicleId === vehicle.id && t.driverId === driver.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const handlePaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validatePaymentSubmission(method, referenceNumber, confirmed, vehicle.rentalRate);
    if (!check.ok) {
      setPaymentError(check.error);
      return;
    }
    setPaymentError(null);
    onSubmitPayment(method, check.referenceNumber);
    setReferenceNumber('');
    setConfirmed(false);
    setNotice(
      `Rental payment of ${formatCurrency(vehicle.rentalRate)} via ${method} (Ref: ${check.referenceNumber}) recorded. You can now click Time In.`,
    );
  };

  const handleTimeInClick = () => {
    if (!timeInCheck.allowed) return;
    onTimeIn();
    setNotice(`Time In recorded for ${vehicle.unitId}. Vehicle status is now Out.`);
  };

  const handleTimeOutClick = () => {
    if (!activeLog) return;
    onTimeOut();
    setNotice(`Time Out recorded for ${vehicle.unitId}. Vehicle status is back to In Garage.`);
  };

  const handleTicketSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = ticketMessage.trim();
    if (trimmed.length < 5) {
      setTicketError('Please write a short description of the issue (at least 5 characters).');
      return;
    }
    if (!repairAck) {
      setTicketError(
        'Please check the acknowledgment box confirming that repairs are handled by the driver.',
      );
      return;
    }
    setTicketError(null);
    onSubmitTicket(issueType, urgency, trimmed, repairShop.trim() || undefined);
    setTicketMessage('');
    setRepairShop('');
    setRepairAck(false);
    setUrgency('Normal');
    setNotice('Breakdown / repair notice sent to inform Admin and Super Admin.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4ECF7]">
      <header className="bg-[#5B2C6F] text-white border-b-4 border-[#3B185F] px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold">GoSakay Corp PH &mdash; Driver Portal</h1>
            <p className="text-xs text-[#E8DAEF]">
              Driver: <strong>{driver.fullName}</strong> &middot; Unit:{' '}
              <strong className="font-code">{vehicle.unitId}</strong>
            </p>
          </div>
          <button type="button" className="btn-secondary btn-sm" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-5">
        {notice && (
          <div
            role="status"
            className="bg-[#D4EFDF] border border-[#1E8449] text-[#145A32] px-3 py-2 text-xs font-bold flex items-center justify-between gap-2"
          >
            <span>{notice}</span>
            <button
              type="button"
              className="underline text-[#145A32] cursor-pointer"
              onClick={() => setNotice(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {status === 'Overdue' && activeLog && (
          <div
            role="alert"
            className="bg-[#FADBD8] border-2 border-[#C0392B] text-[#78281F] px-3 py-2.5 text-xs"
          >
            <strong>OVERDUE VEHICLE NOTICE:</strong> This vehicle was due back at{' '}
            <strong>{formatDateTime(activeLog.dueAt)}</strong> ({formatOverdueDuration(overdueMins)}
            ). Please return the unit to the garage and click <strong>Time Out</strong> immediately.
          </div>
        )}

        {/* Vehicle & Driver Details */}
        <section className="box-panel">
          <div className="box-header-secondary">Assigned Vehicle &amp; Shift Details</div>
          <div className="p-3 overflow-x-auto">
            <table className="text-xs">
              <tbody>
                <tr className="bg-white">
                  <td className="font-bold text-[#3B185F] w-1/5">Unit ID</td>
                  <td className="font-code font-bold w-3/10">{vehicle.unitId}</td>
                  <td className="font-bold text-[#3B185F] w-1/5">Vehicle Status</td>
                  <td className="w-3/10">
                    <StatusBox label={status} tone={vehicleStatusTone(status)} />
                  </td>
                </tr>
                <tr className="bg-[#F4ECF7]">
                  <td className="font-bold text-[#3B185F]">Plate Number</td>
                  <td className="font-code font-bold">{vehicle.plateNumber}</td>
                  <td className="font-bold text-[#3B185F]">Maintenance Status</td>
                  <td>
                    <StatusBox
                      label={vehicle.maintenanceStatus}
                      tone={maintenanceTone(vehicle.maintenanceStatus)}
                    />
                  </td>
                </tr>
                <tr className="bg-white">
                  <td className="font-bold text-[#3B185F]">Vehicle Model</td>
                  <td>
                    {vehicle.year} {vehicle.model} ({vehicle.color})
                  </td>
                  <td className="font-bold text-[#3B185F]">Required Rental Fee</td>
                  <td className="font-bold tabular-nums text-[#4A235A]">
                    {formatCurrency(vehicle.rentalRate)} / {vehicle.allowedHours} hrs
                  </td>
                </tr>
                <tr className="bg-[#F4ECF7]">
                  <td className="font-bold text-[#3B185F]">Driver Name</td>
                  <td>
                    {driver.fullName} ({driver.phone})
                  </td>
                  <td className="font-bold text-[#3B185F]">Assigned Schedule</td>
                  <td>{driver.schedule}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Step 1: Pre-Rental Payment */}
          <section className="box-panel">
            <div className="box-header">Step 1: Pre-Rental Payment</div>
            <div className="p-3 space-y-3">
              {activeLog ? (
                <div className="bg-[#D6EAF8] border border-[#2874A6] text-[#1B4F72] p-3 text-xs">
                  <strong>Shift Currently Active:</strong> You have already paid the rental fee for
                  this shift. After returning the vehicle and clicking <strong>Time Out</strong>, a
                  new payment will be required for your next shift.
                </div>
              ) : unusedPayment ? (
                <div className="bg-[#D4EFDF] border border-[#1E8449] text-[#145A32] p-3 text-xs space-y-1.5">
                  <div className="font-bold text-sm">Payment Recorded &mdash; Vehicle Unlocked</div>
                  <div>
                    <strong>Amount Paid:</strong>{' '}
                    <span className="tabular-nums">{formatCurrency(unusedPayment.grossAmount)}</span>
                  </div>
                  <div>
                    <strong>Method:</strong> {unusedPayment.method}
                  </div>
                  <div>
                    <strong>Reference No.:</strong>{' '}
                    <span className="font-code">{unusedPayment.referenceNumber}</span>
                  </div>
                  <div>
                    <strong>Verification:</strong>{' '}
                    <StatusBox
                      label={unusedPayment.verificationStatus}
                      tone={unusedPayment.verificationStatus === 'Verified' ? 'green' : 'yellow'}
                    />
                  </div>
                  <p className="pt-1">Proceed to <strong>Step 2</strong> and click Time In.</p>
                </div>
              ) : (
                <form onSubmit={handlePaymentSubmit} className="space-y-3" noValidate>
                  <div className="bg-[#F4ECF7] border border-[#8E44AD] p-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#3B185F]">Required Rental Fee:</span>
                    <span className="text-base font-bold text-[#6A0DAD] tabular-nums">
                      {formatCurrency(vehicle.rentalRate)}
                    </span>
                  </div>

                  {paymentError && (
                    <div
                      role="alert"
                      className="bg-[#FADBD8] border border-[#C0392B] text-[#78281F] px-2.5 py-2 text-xs font-bold"
                    >
                      {paymentError}
                    </div>
                  )}

                  <div>
                    <label htmlFor="pay-method" className="field-label">
                      Payment Method
                    </label>
                    <select
                      id="pay-method"
                      className="field-input"
                      value={method}
                      onChange={(e) => {
                        setMethod(e.target.value as PaymentMethod);
                        setPaymentError(null);
                      }}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-[#FDFBFE] border border-[#BB8FCE] p-2.5 text-xs text-[#3B185F] flex gap-3 items-start">
                    {method === 'QR Ph' && (
                      <svg
                        width="58"
                        height="58"
                        viewBox="0 0 29 29"
                        className="shrink-0 border border-[#5B2C6F] bg-white p-1"
                        aria-hidden="true"
                      >
                        <rect x="0" y="0" width="7" height="7" fill="#1F122B" />
                        <rect x="2" y="2" width="3" height="3" fill="#FFFFFF" />
                        <rect x="22" y="0" width="7" height="7" fill="#1F122B" />
                        <rect x="24" y="2" width="3" height="3" fill="#FFFFFF" />
                        <rect x="0" y="22" width="7" height="7" fill="#1F122B" />
                        <rect x="2" y="24" width="3" height="3" fill="#FFFFFF" />
                        <rect x="10" y="2" width="3" height="3" fill="#6A0DAD" />
                        <rect x="15" y="4" width="3" height="3" fill="#1F122B" />
                        <rect x="10" y="10" width="9" height="9" fill="#6A0DAD" />
                        <rect x="12" y="12" width="5" height="5" fill="#FFFFFF" />
                        <rect x="14" y="14" width="2" height="2" fill="#1F122B" />
                        <rect x="2" y="12" width="4" height="4" fill="#1F122B" />
                        <rect x="23" y="12" width="4" height="4" fill="#1F122B" />
                        <rect x="11" y="23" width="4" height="4" fill="#1F122B" />
                        <rect x="20" y="22" width="6" height="4" fill="#6A0DAD" />
                      </svg>
                    )}
                    <p>{getPaymentInstruction(method, vehicle.rentalRate)}</p>
                  </div>

                  <div>
                    <label htmlFor="pay-ref" className="field-label">
                      {method === 'Cash'
                        ? 'Receipt Number / Cashier Note (Optional)'
                        : `${method} Reference Number`}
                    </label>
                    <input
                      id="pay-ref"
                      type="text"
                      className="field-input font-code"
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder={method === 'Cash' ? 'e.g. OR-12045' : 'Enter reference number'}
                    />
                  </div>

                  <label className="flex items-start gap-2 text-xs text-[#1F122B] cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    <span>
                      I confirm that I have paid the exact rental fee of{' '}
                      <strong>{formatCurrency(vehicle.rentalRate)}</strong>.
                    </span>
                  </label>

                  <button type="submit" className="btn-primary w-full">
                    Submit Rental Payment
                  </button>
                </form>
              )}
            </div>
          </section>

          {/* Step 2: Time In / Time Out */}
          <section className="box-panel">
            <div className="box-header">Step 2: Time In / Time Out</div>
            <div className="p-3 space-y-3">
              <p className="text-xs text-[#3B185F]">
                Click <strong>Time In</strong> when taking the vehicle out of the garage. Click{' '}
                <strong>Time Out</strong> when stopping and returning the vehicle to the garage.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  className="btn-success py-3 text-sm"
                  disabled={!timeInCheck.allowed}
                  onClick={handleTimeInClick}
                >
                  Time In (Take Vehicle Out)
                </button>
                <button
                  type="button"
                  className="btn-danger py-3 text-sm"
                  disabled={!activeLog}
                  onClick={handleTimeOutClick}
                >
                  Time Out (Return Vehicle)
                </button>
              </div>

              {!activeLog && !timeInCheck.allowed && timeInCheck.reason && (
                <div className="bg-[#FCF3CF] border border-[#B7950B] text-[#7D6608] p-2.5 text-xs">
                  <strong>Locked:</strong> {timeInCheck.reason}
                </div>
              )}

              {activeLog ? (
                <table className="text-xs">
                  <thead>
                    <tr>
                      <th colSpan={2}>Active Shift Record</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-white">
                      <td className="font-bold text-[#3B185F] w-2/5">Time In (Started)</td>
                      <td className="tabular-nums">{formatDateTime(activeLog.timeIn)}</td>
                    </tr>
                    <tr className="bg-[#F4ECF7]">
                      <td className="font-bold text-[#3B185F]">Expected Return (Due)</td>
                      <td className="tabular-nums">{formatDateTime(activeLog.dueAt)}</td>
                    </tr>
                    <tr className={status === 'Overdue' ? 'bg-[#FADBD8]' : 'bg-white'}>
                      <td className="font-bold text-[#3B185F]">Current Status</td>
                      <td>
                        <StatusBox label={status} tone={vehicleStatusTone(status)} />{' '}
                        {status === 'Overdue' && (
                          <span className="ml-1 font-bold text-[#78281F]">
                            ({formatOverdueDuration(overdueMins)})
                          </span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="bg-[#F4ECF7] border border-[#D2B4DE] p-2.5 text-xs text-[#4A235A]">
                  Vehicle is currently parked <strong>In Garage</strong>. No active shift running.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Step 3: Breakdown / Maintenance Notice */}
        <section className="box-panel">
          <div className="box-header-secondary">
            Step 3: Breakdown / Maintenance Notice (Inform Admin Only)
          </div>
          <div className="p-3 space-y-4">
            <div className="bg-[#FCF3CF] border border-[#B7950B] text-[#7D6608] px-3 py-2 text-xs">
              <strong>Important Policy:</strong> Vehicle maintenance and repair costs are{' '}
              <strong>not covered by GoSakay Corp PH</strong>. Use this form only to{' '}
              <strong>inform</strong> the Admin and Super Admin if the vehicle breaks down or needs
              repairs. The <strong>driver is still responsible</strong> for arranging and paying for
              the repair.
            </div>

            <form onSubmit={handleTicketSubmit} className="space-y-3" noValidate>
              {ticketError && (
                <div
                  role="alert"
                  className="bg-[#FADBD8] border border-[#C0392B] text-[#78281F] px-2.5 py-2 text-xs font-bold"
                >
                  {ticketError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ticket-issue" className="field-label">
                    Issue Type
                  </label>
                  <select
                    id="ticket-issue"
                    className="field-input"
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value as TicketIssueType)}
                  >
                    {TICKET_ISSUE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ticket-urgency" className="field-label">
                    Urgency Level
                  </label>
                  <select
                    id="ticket-urgency"
                    className="field-input"
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as TicketUrgency)}
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Emergency">Emergency (Roadside Breakdown)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ticket-shop" className="field-label">
                    Repair Shop / Plan (Optional)
                  </label>
                  <input
                    id="ticket-shop"
                    type="text"
                    className="field-input"
                    value={repairShop}
                    onChange={(e) => setRepairShop(e.target.value)}
                    placeholder="e.g. Bringing to nearby shop"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ticket-message" className="field-label">
                  Message / Details for Admin
                </label>
                <textarea
                  id="ticket-message"
                  rows={3}
                  className="field-input"
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Inform Admin about the vehicle issue, your current area, and when you plan to have it repaired..."
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-[#1F122B] cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={repairAck}
                  onChange={(e) => setRepairAck(e.target.checked)}
                />
                <span>
                  I understand that GoSakay Corp PH does <strong>not</strong> cover maintenance or
                  repairs, and I am responsible for having the vehicle repaired.
                </span>
              </label>
              <button type="submit" className="btn-primary">
                Send Notice to Admin
              </button>
            </form>

            <div>
              <h2 className="text-xs font-bold text-[#4A235A] mb-1.5">
                My Submitted Notices ({driverTickets.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="text-xs">
                  <thead>
                    <tr>
                      <th>Notice ID</th>
                      <th>Date Sent</th>
                      <th>Issue &amp; Urgency</th>
                      <th>Details &amp; Repair Shop</th>
                      <th>Status</th>
                      <th>Driver Repair Update</th>
                      <th>Admin / Super Admin Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {driverTickets.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center text-[#5B2C6F] py-3">
                          No breakdown or repair notices submitted yet.
                        </td>
                      </tr>
                    ) : (
                      driverTickets.map((t, idx) => (
                        <tr key={t.id} className={idx % 2 === 1 ? 'bg-[#F4ECF7]' : 'bg-white'}>
                          <td className="font-code font-bold">{t.id}</td>
                          <td className="tabular-nums whitespace-nowrap">
                            {formatDateTime(t.createdAt)}
                          </td>
                          <td>
                            <div className="font-bold mb-1">{t.issueType}</div>
                            <StatusBox label={t.urgency} tone={urgencyTone(t.urgency)} />
                          </td>
                          <td>
                            <div>{t.message}</div>
                            {t.repairShop && (
                              <div className="text-[11px] text-[#5B2C6F] mt-1">
                                <strong>Shop / Plan:</strong> {t.repairShop}
                              </div>
                            )}
                          </td>
                          <td>
                            <StatusBox label={t.status} tone={ticketStatusTone(t.status)} />
                          </td>
                          <td className="whitespace-nowrap">
                            {t.driverRepairDoneAt ? (
                              <div>
                                <StatusBox label="Repair Done" tone="green" />
                                <div className="text-[10px] text-[#145A32] tabular-nums mt-0.5">
                                  {formatDateTime(t.driverRepairDoneAt)}
                                </div>
                              </div>
                            ) : t.status === 'Resolved' ? (
                              <span className="text-[#6C5B7B]">Closed</span>
                            ) : (
                              <button
                                type="button"
                                className="btn-success btn-sm"
                                onClick={() => {
                                  onReportRepairDone(t.id);
                                  setNotice(
                                    `Marked ${t.id} as repair done. Admin and Super Admin can now verify and update the vehicle status.`,
                                  );
                                }}
                                aria-label={`Report repair done for ${t.id}`}
                              >
                                Report Repair Done
                              </button>
                            )}
                          </td>
                          <td>
                            {t.adminReply ? (
                              <div>
                                <div>{t.adminReply}</div>
                                <div className="text-[11px] text-[#5B2C6F] mt-0.5">
                                  &mdash; {t.repliedBy} ({formatDateTime(t.repliedAt)})
                                </div>
                              </div>
                            ) : (
                              <span className="text-[#6C5B7B]">Awaiting acknowledgment</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Recent Usage Logs */}
        <section className="box-panel">
          <div className="box-header-secondary">
            Recent Usage Logs for {vehicle.unitId}
          </div>
          <div className="p-3 overflow-x-auto">
            <table className="text-xs">
              <thead>
                <tr>
                  <th>Time In</th>
                  <th>Expected Return</th>
                  <th>Time Out</th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {vehicleLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-[#5B2C6F] py-3">
                      No vehicle usage logs yet.
                    </td>
                  </tr>
                ) : (
                  vehicleLogs.map((log, idx) => {
                    const isCurrent = log.timeOut === null;
                    const rowStatus = isCurrent
                      ? getEffectiveVehicleStatus(log, nowMs)
                      : log.wasOverdue
                        ? 'Returned Late'
                        : 'Returned On Time';
                    return (
                      <tr
                        key={log.id}
                        className={
                          rowStatus === 'Overdue'
                            ? 'bg-[#FADBD8]'
                            : idx % 2 === 1
                              ? 'bg-[#F4ECF7]'
                              : 'bg-white'
                        }
                      >
                        <td className="tabular-nums whitespace-nowrap">
                          {formatDateTime(log.timeIn)}
                        </td>
                        <td className="tabular-nums whitespace-nowrap">
                          {formatDateTime(log.dueAt)}
                        </td>
                        <td className="tabular-nums whitespace-nowrap">
                          {formatDateTime(log.timeOut)}
                        </td>
                        <td className="tabular-nums">
                          {formatDurationBetween(log.timeIn, log.timeOut)}
                        </td>
                        <td>
                          {isCurrent ? (
                            <StatusBox
                              label={rowStatus}
                              tone={vehicleStatusTone(rowStatus)}
                            />
                          ) : (
                            <StatusBox
                              label={rowStatus}
                              tone={log.wasOverdue ? 'yellow' : 'green'}
                            />
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
