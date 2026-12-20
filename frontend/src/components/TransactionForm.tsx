import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionsApi } from '../api';
import { getErrorMessage } from '../api/client';
import { todayISO } from '../lib/format';
import { ErrorBox } from './ui';
import type { TransactionType } from '../types';

const schema = z.object({
  amount: z
    .number({ error: 'Enter an amount' })
    .positive('Amount must be greater than 0')
    .max(99999999.99, 'Amount is too large'),
  note: z.string().trim().max(255, 'Note is too long'),
  transaction_date: z.string().min(1, 'Pick a date'),
});
type FormValues = z.infer<typeof schema>;

export function TransactionForm({
  customerId,
  type,
  onDone,
}: {
  customerId: number;
  type: TransactionType;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { note: '', transaction_date: todayISO() },
  });

  const mutation = useMutation({
    mutationFn: (v: FormValues) =>
      transactionsApi.create(customerId, {
        type,
        amount: v.amount,
        note: v.note || undefined,
        transaction_date: v.transaction_date,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions', customerId] });
      queryClient.invalidateQueries({ queryKey: ['customer', customerId] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onDone();
    },
    onError: (err) => setServerError(getErrorMessage(err)),
  });

  const gave = type === 'gave';

  return (
    <form
      onSubmit={handleSubmit((v) => {
        setServerError('');
        mutation.mutate(v);
      })}
      noValidate
    >
      <p className="muted form-hint">
        {gave
          ? 'Goods or money you gave on credit. This increases what the customer owes you.'
          : 'Money you received back. This reduces what the customer owes you.'}
      </p>

      <label className="field">
        <span>Amount (Rs.)</span>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          autoFocus
          placeholder="0"
          className="input-amount"
          {...register('amount', { valueAsNumber: true })}
        />
        {errors.amount && <small className="field-error">{errors.amount.message}</small>}
      </label>

      <label className="field">
        <span>Note (optional)</span>
        <input type="text" placeholder="e.g. Rashan, cloth, mobile recharge" {...register('note')} />
        {errors.note && <small className="field-error">{errors.note.message}</small>}
      </label>

      <label className="field">
        <span>Date</span>
        <input type="date" max={todayISO()} {...register('transaction_date')} />
        {errors.transaction_date && (
          <small className="field-error">{errors.transaction_date.message}</small>
        )}
      </label>

      {serverError && <ErrorBox message={serverError} />}

      <button
        type="submit"
        className={`btn btn-block ${gave ? 'btn-gave' : 'btn-received'}`}
        disabled={mutation.isPending}
      >
        {mutation.isPending ? 'Saving...' : gave ? 'Save: You gave' : 'Save: You got'}
      </button>
    </form>
  );
}
