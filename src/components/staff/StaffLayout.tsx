import { useState, type ReactNode } from 'react';
import type { StaffPage, StaffRole, StaffUser } from '../../types/fleet';

interface NavItem {
  id: StaffPage;
  label: string;
  count?: number;
  alert?: boolean;
}

export function getAllowedPages(role: StaffRole): StaffPage[] {
  if (role === 'Accounting') {
    return ['payments', 'payouts'];
  }
  if (role === 'Admin') {
    return ['dashboard', 'live-fleet', 'fleet-logs', 'assignments', 'overdue', 'tickets', 'payments'];
  }
  return [
    'dashboard',
    'live-fleet',
    'fleet-logs',
    'assignments',
    'overdue',
    'tickets',
    'payments',
    'payouts',
    'accounts',
    'settings',
  ];
}

export function getDefaultPage(role: StaffRole): StaffPage {
  return role === 'Accounting' ? 'payments' : 'dashboard';
}

interface StaffLayoutProps {
  user: StaffUser;
  activePage: StaffPage;
  overdueCount: number;
  openTicketCount: number;
  pendingVerifyCount: number;
  pendingPayoutCount: number;
  onNavigate: (page: StaffPage) => void;
  onLogout: () => void;
  children: ReactNode;
}

export function StaffLayout({
  user,
  activePage,
  overdueCount,
  openTicketCount,
  pendingVerifyCount,
  pendingPayoutCount,
  onNavigate,
  onLogout,
  children,
}: StaffLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const allowed = new Set(getAllowedPages(user.role));

  const allItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'live-fleet', label: 'Live Fleet Monitor' },
    { id: 'fleet-logs', label: 'Fleet Usage Logs' },
    { id: 'assignments', label: 'Driver Assignments' },
    {
      id: 'overdue',
      label: 'Overdue Management',
      count: overdueCount,
      alert: overdueCount > 0,
    },
    {
      id: 'tickets',
      label: 'Repair Notices',
      count: openTicketCount,
      alert: openTicketCount > 0,
    },
    {
      id: 'payments',
      label:
        user.role === 'Accounting'
          ? 'Financial Ledger'
          : user.role === 'Admin'
            ? 'Verify / Log Payments'
            : 'Payments & Ledger',
      count: user.role === 'Accounting' ? undefined : pendingVerifyCount,
    },
    {
      id: 'payouts',
      label: 'Owner Payouts',
      count: pendingPayoutCount,
    },
    { id: 'accounts', label: 'Accounts & Fleet' },
    { id: 'settings', label: 'System Settings' },
  ];

  const navItems = allItems.filter((item) => allowed.has(item.id));

  const handleSelect = (page: StaffPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4ECF7]">
      <header className="bg-[#5B2C6F] text-white border-b-4 border-[#3B185F] px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              className="md:hidden bg-[#8E44AD] border border-[#E8DAEF] text-white px-2.5 py-1 text-xs font-bold cursor-pointer shrink-0"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? 'Close' : 'Menu'}
            </button>
            <div className="min-w-0">
              <div className="text-base font-bold truncate">GoSakay Corp PH</div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right text-xs hidden sm:block">
              <div className="font-bold">{user.fullName}</div>
              <div className="text-[#E8DAEF] text-[11px]">{user.role}</div>
            </div>
            <button type="button" className="btn-secondary btn-sm" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        <aside
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } md:block w-full md:w-56 shrink-0 bg-[#E8DAEF] border-b-2 md:border-b-0 md:border-r-2 border-[#8E44AD]`}
        >
          <div className="bg-[#4A235A] text-white px-3 py-2 text-xs font-bold">
            {user.role} Menu
          </div>
          <nav aria-label="Staff Navigation">
            <ul className="list-none m-0 p-0">
              {navItems.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <li key={item.id} className="border-b border-[#C39BD3]">
                    <button
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full text-left px-3 py-2.5 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                        isActive
                          ? 'bg-[#6A0DAD] text-white'
                          : 'bg-[#E8DAEF] text-[#2E1049] hover:bg-[#D2B4DE]'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      {typeof item.count === 'number' && item.count > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold border tabular-nums shrink-0 ${
                            item.alert
                              ? 'bg-[#C0392B] text-white border-[#78281F]'
                              : isActive
                                ? 'bg-white text-[#4A235A] border-white'
                                : 'bg-[#8E44AD] text-white border-[#5B2C6F]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="p-3 text-[11px] text-[#4A235A] border-t border-[#C39BD3] mt-auto">
            Signed in as <strong>{user.username}</strong> ({user.role}).
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-5 space-y-4 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
