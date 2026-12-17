interface StatusBoxProps {
  label: string;
  tone: 'green' | 'blue' | 'red' | 'yellow' | 'gray' | 'purple';
}

const TONE_CLASSES: Record<StatusBoxProps['tone'], string> = {
  green: 'bg-[#D4EFDF] text-[#145A32] border-[#1E8449]',
  blue: 'bg-[#D6EAF8] text-[#1B4F72] border-[#2874A6]',
  red: 'bg-[#FADBD8] text-[#78281F] border-[#C0392B]',
  yellow: 'bg-[#FCF3CF] text-[#7D6608] border-[#B7950B]',
  gray: 'bg-[#EAECEE] text-[#2C3E50] border-[#7F8C8D]',
  purple: 'bg-[#E8DAEF] text-[#3B185F] border-[#8E44AD]',
};

export function StatusBox({ label, tone }: StatusBoxProps) {
  return (
    <span
      className={`inline-block border px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}

export function vehicleStatusTone(status: string): StatusBoxProps['tone'] {
  if (status === 'In Garage') return 'green';
  if (status === 'Out') return 'blue';
  return 'red';
}

export function maintenanceTone(status: string): StatusBoxProps['tone'] {
  if (status === 'Operational') return 'green';
  if (status === 'Needs Repair') return 'yellow';
  return 'gray';
}

export function ticketStatusTone(status: string): StatusBoxProps['tone'] {
  if (status === 'Open') return 'red';
  if (status === 'In Progress') return 'yellow';
  return 'green';
}

export function urgencyTone(urgency: string): StatusBoxProps['tone'] {
  if (urgency === 'Emergency') return 'red';
  if (urgency === 'High') return 'yellow';
  return 'gray';
}
