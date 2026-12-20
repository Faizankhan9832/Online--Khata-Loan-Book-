import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { customersApi } from '../api';
import { getErrorMessage } from '../api/client';
import { formatDate } from '../lib/format';
import { useDebounce } from '../hooks/useDebounce';
import { BalanceBadge, EmptyState, ErrorBox, Spinner } from '../components/ui';
import { Modal } from '../components/Modal';
import { CustomerForm } from '../components/CustomerForm';

export default function Customers() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search.trim());
  const showForm = params.get('new') === '1';

  // Go back to page 1 whenever the search text changes
  useEffect(() => setPage(1), [debounced]);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['customers', debounced, page],
    queryFn: () => customersApi.list({ search: debounced || undefined, page, limit: 15 }),
    placeholderData: keepPreviousData,
  });

  const closeForm = () => setParams({}, { replace: true });

  return (
    <>
      <div className="page-head">
        <h1>Customers</h1>
        <button type="button" className="btn btn-primary btn-small" onClick={() => setParams({ new: '1' })}>
          + Add customer
        </button>
      </div>

      <input
        type="search"
        className="search"
        placeholder="Search by name or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search customers"
      />

      {isLoading && <Spinner />}
      {error && <ErrorBox message={getErrorMessage(error)} onRetry={() => refetch()} />}

      {data && data.data.length === 0 && (
        <EmptyState
          title={debounced ? 'No customers match your search' : 'No customers yet'}
          hint={debounced ? 'Try a different name or number.' : 'Add your first customer to begin.'}
        />
      )}

      {data && data.data.length > 0 && (
        <ul className={`list ${isFetching ? 'list-fetching' : ''}`}>
          {data.data.map((c) => (
            <li key={c.id}>
              <Link to={`/customers/${c.id}`} className="row">
                <span className="avatar" aria-hidden="true">
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <span className="row-main">
                  <span className="row-title">{c.name}</span>
                  <span className="row-sub">
                    {c.last_transaction_date
                      ? `Last entry ${formatDate(c.last_transaction_date)}`
                      : 'No entries yet'}
                  </span>
                </span>
                <BalanceBadge balance={c.balance} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data && data.total_pages > 1 && (
        <div className="pager">
          <button
            type="button"
            className="btn btn-small btn-outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span className="muted">
            Page {data.page} of {data.total_pages}
          </span>
          <button
            type="button"
            className="btn btn-small btn-outline"
            disabled={page >= data.total_pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}

      {showForm && (
        <Modal title="Add customer" onClose={closeForm}>
          <CustomerForm
            onDone={(id) => {
              closeForm();
              if (id) navigate(`/customers/${id}`);
            }}
          />
        </Modal>
      )}
    </>
  );
}
