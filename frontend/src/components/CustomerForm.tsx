import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { customersApi } from '../api';
import { getErrorMessage } from '../api/client';
import { ErrorBox } from './ui';
import type { Customer } from '../types';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter the customer name').max(100),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[+\d][\d\s-]{6,18}$/.test(v), 'Enter a valid phone number'),
});
type FormValues = z.infer<typeof schema>;

export function CustomerForm({
  customer,
  onDone,
}: {
  customer?: Customer;
  onDone: (id?: number) => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: customer?.name ?? '', phone: customer?.phone ?? '' },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = { name: values.name, phone: values.phone || undefined };
      return customer ? customersApi.update(customer.id, payload) : customersApi.create(payload);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onDone(result?.id);
    },
    onError: (err) => setServerError(getErrorMessage(err)),
  });

  return (
    <form
      onSubmit={handleSubmit((v) => {
        setServerError('');
        mutation.mutate(v);
      })}
      noValidate
    >
      <label className="field">
        <span>Customer name</span>
        <input type="text" autoFocus autoComplete="off" placeholder="e.g. Ahmed Raza" {...register('name')} />
        {errors.name && <small className="field-error">{errors.name.message}</small>}
      </label>

      <label className="field">
        <span>Phone number (for WhatsApp reminders)</span>
        <input type="tel" inputMode="tel" placeholder="0300 1234567" {...register('phone')} />
        {errors.phone && <small className="field-error">{errors.phone.message}</small>}
      </label>

      {serverError && <ErrorBox message={serverError} />}

      <button type="submit" className="btn btn-primary btn-block" disabled={mutation.isPending}>
        {mutation.isPending ? 'Saving...' : customer ? 'Save changes' : 'Add customer'}
      </button>
    </form>
  );
}
