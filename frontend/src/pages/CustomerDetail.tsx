import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customersApi, transactionsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { buildReminderLink, formatDate, formatMoney } from '../lib/format';
import { useAuth } from '../hooks/useAuth';
import { BalanceBadge, EmptyState, ErrorBox, Spinner } from '../components/ui';
import { Modal } from '../components/Modal';
import { CustomerForm } from '../components/CustomerForm';
import { TransactionForm } from '../components/TransactionForm';
import type { TransactionType } from '../types';

export default function CustomerDetail() {
  const { id } = useParams();
  const customerId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [txType, setTxType] = useState<TransactionType | null>(null);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState('');

  const customerQuery = useQuery({
    queryKey: ['customer', customerId],
    queryFn: () => customersApi.get(customerId),
    enabled: Number.isInteger(customerId) && customerId > 0,
    retry: false,
  });
  const txQuery = useQuery({
    queryKey: ['transactions', customerId],
    queryFn: () => transactionsApi.list(customerId),
    enabled: customerQuery.isSuccess,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions', customerId] });
    queryClient.invalidateQueries({ queryKey: ['customer', customerId] });
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const deleteTx = useMutation({
    mutationFn: transactionsApi.remove,
    onSuccess: refreshAll,
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  const deleteCustomer = useMutation({
    mutationFn: () => customersApi.remove(customerId),
    onSuccess: () => {
      // Leave this customer's own cache alone: the page is still mounted for a
      // moment and clearing it would trigger a pointless refetch (404).
      // The list and dashboard are not on screen, so drop their caches; otherwise
      // the list would flash the deleted customer before refetching.
      queryClient.removeQueries({ queryKey: ['customers'] });
      queryClient.removeQueries({ queryKey: ['dashboard'] });
      navigate('/customers', { replace: true });
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  });

  // Balance after each entry, calculated oldest -> newest
  const history = useMemo(() => {
    const list = txQuery.data ?? [];
    let running = 0;
    const withBalance = [...list].reverse().map((t) => {
      running += t.type === 'gave' ? t.amount : -t.amount;
      return { ...t, running: Math.round(running * 100) / 100 };
    });
    return withBalance.reverse();
  }, [txQuery.data]);

  if (customerQuery.isLoading) return <Spinner />;
  if (customerQuery.error || !customerQuery.data) {
    return (
      <>
        <ErrorBox message={getErrorMessage(customerQuery.error)} />
        <Link to="/customers" className="btn btn-outline">
          Back to customers
        </Link>
      </>
    );
  }

  const customer = customerQuery.data;
  const canRemind = !!customer.phone && customer.balance > 0 && !!user;

  return (
    <>
      <Link to="/customers" className="back-link">
        ← All customers
      </Link>

      <section className="customer-card">
        <div className="customer-head">
          <span className="avatar avatar-lg" aria-hidden="true">
            {customer.name.charAt(0).toUpperCase()}
          </span>
          <div className="row-main">
            <h1 className="customer-name">{customer.name}</h1>
            <p className="muted">{customer.phone || 'No phone number saved'}</p>
          </div>
        </div>
        <div className="customer-balance">
          <BalanceBadge balance={customer.balance} />
        </div>

        <div className="action-row">
          <button type="button" className="btn btn-gave" onClick={() => setTxType('gave')}>
            You gave
          </button>
          <button type="button" className="btn btn-received" onClick={() => setTxType('received')}>
            You got
          </button>
        </div>

        {canRemind && (
          <a
            className="btn btn-whatsapp btn-block"
            href={buildReminderLink({
              phone: customer.phone!,
              customerName: customer.name,
              shopName: user!.shop_name,
              balance: customer.balance,
            })}
            target="_blank"
            rel="noopener noreferrer"
          >
            Send WhatsApp reminder
          </a>
        )}
        {!customer.phone && customer.balance > 0 && (
          <p className="muted small-note">Add a phone number to send WhatsApp reminders.</p>
        )}
      </section>

      {actionError && <ErrorBox message={actionError} />}

      <section className="section">
        <h2>History</h2>
        {txQuery.isLoading && <Spinner />}
        {txQuery.error && <ErrorBox message={getErrorMessage(txQuery.error)} onRetry={() => txQuery.refetch()} />}
        {txQuery.data && history.length === 0 && (
          <EmptyState title="No entries yet" hint='Tap "You gave" when you give credit, "You got" when you are paid.' />
        )}
        {history.length > 0 && (
          <ul className="list">
            {history.map((t) => (
              <li key={t.id} className="row row-tx">
                <span className="row-main">
                  <span className="row-title">{formatDate(t.transaction_date)}</span>
                  <span className="row-sub">
                    {t.note || (t.type === 'gave' ? 'Given on credit' : 'Payment received')}
                  </span>
                  <span className="row-sub row-balance">
                    Balance: {t.running < 0 ? '−' : ''}
                    {formatMoney(t.running)}
                  </span>
                </span>
                <span className={`amount ${t.type === 'gave' ? 'amount-gave' : 'amount-received'}`}>
                  {t.type === 'gave' ? '+' : '−'} {formatMoney(t.amount)}
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  aria-label={`Delete entry of ${formatMoney(t.amount)}`}
                  disabled={deleteTx.isPending}
                  onClick={() => {
                    if (window.confirm('Delete this entry? The balance will be recalculated.')) {
                      setActionError('');
                      deleteTx.mutate(t.id);
                    }
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="danger-zone">
        <button type="button" className="btn btn-small btn-outline" onClick={() => setEditing(true)}>
          Edit customer
        </button>
        <button
          type="button"
          className="btn btn-small btn-danger-outline"
          disabled={deleteCustomer.isPending}
          onClick={() => {
            if (window.confirm(`Delete ${customer.name} and all their entries? This cannot be undone.`)) {
              setActionError('');
              deleteCustomer.mutate();
            }
          }}
        >
          Delete customer
        </button>
      </div>

      {txType && (
        <Modal title={txType === 'gave' ? 'You gave' : 'You got'} onClose={() => setTxType(null)}>
          <TransactionForm customerId={customerId} type={txType} onDone={() => setTxType(null)} />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit customer" onClose={() => setEditing(false)}>
          <CustomerForm customer={customer} onDone={() => setEditing(false)} />
        </Modal>
      )}
    </>
  );
}
