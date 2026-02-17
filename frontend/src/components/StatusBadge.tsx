import { clsx } from 'clsx';

type Status = 'complete' | 'missing' | 'needs_review';

const statusConfig: Record<Status, { label: string; className: string }> = {
  complete: { label: 'Complete', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  missing: { label: 'Missing', className: 'bg-red-50 text-red-700 border-red-200' },
  needs_review: { label: 'Needs Review', className: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export function StatusBadge({ status }: { status: Status }) {
  const config = statusConfig[status] || statusConfig.missing;
  return (
    <span className={clsx('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border', config.className)}>
      {config.label}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const config: Record<string, string> = {
    high: 'bg-red-50 text-red-700 border-red-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    low: 'bg-blue-50 text-blue-700 border-blue-200',
  };
  return (
    <span className={clsx('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border', config[severity] || config.medium)}>
      {severity.charAt(0).toUpperCase() + severity.slice(1)}
    </span>
  );
}
