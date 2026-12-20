import type { ReactNode } from 'react';
import { formatMoney } from '../lib/format';

export function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="center-note" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-small btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {hint && <p className="muted">{hint}</p>}
      {action}
    </div>
  );
}

/** Balance > 0: customer owes the shop. Balance < 0: shop owes the customer. */
export function BalanceBadge({ balance }: { balance: number }) {
  if (balance === 0) return <span className="badge badge-settled">Settled</span>;
  const owes = balance > 0;
  return (
    <span className={`badge ${owes ? 'badge-owes' : 'badge-credit'}`}>
      <span className="badge-label">{owes ? 'Owes you' : 'You owe'}</span>
      {formatMoney(balance)}
    </span>
  );
}
