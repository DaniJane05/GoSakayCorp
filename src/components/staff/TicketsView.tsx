import { useState } from 'react';
import type {
  FleetState,
  MaintenanceStatus,
  TicketStatus,
} from '../../types/fleet';
import { formatDateTime } from '../../utils/format';
import {
  maintenanceTone,
  StatusBox,
  ticketStatusTone,
  urgencyTone,
} from '../StatusBox';

interface TicketsViewProps {
  state: FleetState;
  onUpdateTicket: (ticketId: string, status: TicketStatus, reply: string) => void;
  onUpdateMaintenance: (vehicleId: string, status: MaintenanceStatus) => void;
}

export function TicketsView({
  state,
  onUpdateTicket,
  onUpdateMaintenance,
}: TicketsViewProps) {
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'All'>('All');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, TicketStatus>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const vehicleMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const driverMap = new Map(state.drivers.map((d) => [d.id, d]));

  const tickets = [...state.tickets]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .filter((t) => statusFilter === 'All' || t.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#8E44AD] pb-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[#3B185F]">Breakdown &amp; Repair Notices</h1>
        <span className="text-xs text-[#5B2C6F]">
          For monitoring and acknowledgment &mdash; repairs are handled by the driver
        </span>
      </div>

      <div className="bg-[#FCF3CF] border border-[#B7950B] text-[#7D6608] px-3 py-2 text-xs">
        <strong>Policy Reminder:</strong> Maintenance and repairs are{' '}
        <strong>not covered by GoSakay Corp PH</strong>. Drivers submit notices here only to inform
        Admin and Super Admin when a vehicle has an issue. The driver remains responsible for having
        the vehicle repaired. Use this page to acknowledge notices, update vehicle repair status,
        and confirm once the driver reports the repair is complete.
      </div>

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

      <div className="box-panel p-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-52">
          <label htmlFor="ticket-filter" className="field-label">
            Filter Notice Status
          </label>
          <select
            id="ticket-filter"
            className="field-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TicketStatus | 'All')}
          >
            <option value="All">All Notices ({state.tickets.length})</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress (Under Repair)</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </div>

      <section className="box-panel">
        <div className="box-header-secondary">Submitted Driver Notices ({tickets.length})</div>
        <div className="p-3 overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th>Notice ID</th>
                <th>Vehicle / Driver</th>
                <th>Issue &amp; Urgency</th>
                <th>Driver Notice &amp; Repair Info</th>
                <th>Vehicle Status</th>
                <th>Notice Status &amp; Admin Note</th>
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-[#5B2C6F] py-4">
                    No repair notices match this filter.
                  </td>
                </tr>
              ) : (
                tickets.map((t, idx) => {
                  const v = vehicleMap.get(t.vehicleId);
                  const d = driverMap.get(t.driverId);
                  const currentStatusDraft = statusDrafts[t.id] ?? t.status;
                  const currentReplyDraft = replyDrafts[t.id] ?? t.adminReply ?? '';
                  return (
                    <tr
                      key={t.id}
                      className={
                        t.status === 'Open' && t.urgency === 'Emergency'
                          ? 'bg-[#FADBD8]'
                          : idx % 2 === 1
                            ? 'bg-[#F4ECF7]'
                            : 'bg-white'
                      }
                    >
                      <td className="font-code font-bold whitespace-nowrap">
                        <div>{t.id}</div>
                        <div className="text-[10px] font-normal text-[#5B2C6F] tabular-nums mt-0.5">
                          {formatDateTime(t.createdAt)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="font-code font-bold">{v ? v.unitId : '—'}</div>
                        <div className="font-code text-[11px]">{v ? v.plateNumber : ''}</div>
                        <div className="mt-0.5">{d ? d.fullName : '—'}</div>
                        <div className="font-code text-[11px] text-[#5B2C6F]">{d?.phone ?? ''}</div>
                      </td>
                      <td>
                        <div className="font-bold mb-1">{t.issueType}</div>
                        <div className="flex flex-wrap gap-1">
                          <StatusBox label={t.urgency} tone={urgencyTone(t.urgency)} />
                          <StatusBox label={t.status} tone={ticketStatusTone(t.status)} />
                        </div>
                      </td>
                      <td className="min-w-[190px] max-w-[270px] space-y-1">
                        <div>{t.message}</div>
                        {t.repairShop && (
                          <div className="text-[11px] text-[#5B2C6F]">
                            <strong>Driver&apos;s Shop / Plan:</strong> {t.repairShop}
                          </div>
                        )}
                        {t.driverRepairDoneAt && (
                          <div className="pt-0.5">
                            <StatusBox label="Driver Reported Repair Done" tone="green" />
                            <div className="text-[10px] text-[#145A32] tabular-nums mt-0.5">
                              {formatDateTime(t.driverRepairDoneAt)}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="min-w-[150px]">
                        {v ? (
                          <div className="space-y-1">
                            <StatusBox
                              label={v.maintenanceStatus}
                              tone={maintenanceTone(v.maintenanceStatus)}
                            />
                            <select
                              aria-label={`Maintenance status for ${v.unitId} (ticket ${t.id})`}
                              className="field-input text-xs py-1"
                              value={v.maintenanceStatus}
                              onChange={(e) => {
                                const next = e.target.value as MaintenanceStatus;
                                onUpdateMaintenance(v.id, next);
                                setNotice(`Updated ${v.unitId} vehicle status to ${next}.`);
                              }}
                            >
                              <option value="Operational">Operational</option>
                              <option value="Needs Repair">Needs Repair</option>
                              <option value="In Maintenance">In Maintenance</option>
                            </select>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="min-w-[230px]">
                        <div className="space-y-1.5">
                          <select
                            aria-label={`Status for ticket ${t.id}`}
                            className="field-input text-xs py-1"
                            value={currentStatusDraft}
                            onChange={(e) =>
                              setStatusDrafts((prev) => ({
                                ...prev,
                                [t.id]: e.target.value as TicketStatus,
                              }))
                            }
                          >
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                          <textarea
                            aria-label={`Reply for ticket ${t.id}`}
                            rows={2}
                            className="field-input text-xs py-1"
                            value={currentReplyDraft}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            placeholder="Acknowledge notice or add a note for the driver..."
                          />
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={() => {
                              onUpdateTicket(t.id, currentStatusDraft, currentReplyDraft.trim());
                              setNotice(`Updated notice ${t.id} (${currentStatusDraft}).`);
                            }}
                          >
                            Save Update
                          </button>
                          {t.repliedBy && (
                            <div className="text-[10px] text-[#5B2C6F]">
                              Last reply by {t.repliedBy} ({formatDateTime(t.repliedAt)})
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
