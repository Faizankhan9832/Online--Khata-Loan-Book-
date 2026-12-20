import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../api';
import { getErrorMessage } from '../api/client';
import { formatDate, formatMoney } from '../lib/format';
import { EmptyState, ErrorBox, Spinner } from '../components/ui';

export default function Dashboard() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.get,
  });

  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorBox message={getErrorMessage(error)} onRetry={() => refetch()} />;

  if (data.customer_count === 0) {
    return (
      <EmptyState
        title="Your khata is empty"
        hint="Add your first customer and start recording udhaar."
        action={
          <Link to="/customers?new=1" className="btn btn-primary">
            Add first customer
          </Link>
        }
      />
    );
  }

  return (
    <>
      <section className="summary-card">
        <p className="summary-label">Total to receive</p>
        <p className="summary-amount">{formatMoney(data.total_to_receive)}</p>
        <p className="summary-sub">
          from {data.customers_with_balance} of {data.customer_count} customers
        </p>
        {data.total_to_give > 0 && (
          <p className="summary-extra">You also owe customers {formatMoney(data.total_to_give)}</p>
        )}
      </section>

      <section className="section">
        <h2>Who owes you the most</h2>
        {data.top_debtors.length === 0 ? (
          <p className="muted">Nobody owes you anything right now.</p>
        ) : (
          <ul className="list">
            {data.top_debtors.map((c, i) => (
              <li key={c.id}>
                <Link to={`/customers/${c.id}`} className="row">
                  <span className="rank">{i + 1}</span>
                  <span className="row-main">
                    <span className="row-title">{c.name}</span>
                  </span>
                  <span className="amount amount-owes">{formatMoney(c.balance)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Recent activity</h2>
        {data.recent_transactions.length === 0 ? (
          <p className="muted">No entries yet.</p>
        ) : (
          <ul className="list">
            {data.recent_transactions.map((t) => (
              <li key={t.id}>
                <Link to={`/customers/${t.customer_id}`} className="row">
                  <span className="row-main">
                    <span className="row-title">{t.customer_name}</span>
                    <span className="row-sub">
                      {formatDate(t.transaction_date)}
                      {t.note ? ` · ${t.note}` : ''}
                    </span>
                  </span>
                  <span className={`amount ${t.type === 'gave' ? 'amount-gave' : 'amount-received'}`}>
                    {t.type === 'gave' ? '+' : '−'} {formatMoney(t.amount)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
