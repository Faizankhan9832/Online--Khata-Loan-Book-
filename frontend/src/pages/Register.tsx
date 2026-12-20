import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../api/client';
import { ErrorBox } from '../components/ui';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your name'),
    shop_name: z.string().trim().min(2, 'Enter your shop name'),
    email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });
type FormValues = z.infer<typeof schema>;

export default function Register() {
  const { user, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (v: FormValues) => {
    setError('');
    setSubmitting(true);
    try {
      await registerUser({ name: v.name, shop_name: v.shop_name, email: v.email, password: v.password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand">
          <img src="/favicon.svg" alt="" width="44" height="44" />
          <h1>Create your khata</h1>
          <p className="muted">Free to use. Takes less than a minute.</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label className="field">
            <span>Your name</span>
            <input type="text" autoComplete="name" {...register('name')} />
            {errors.name && <small className="field-error">{errors.name.message}</small>}
          </label>

          <label className="field">
            <span>Shop name</span>
            <input type="text" placeholder="e.g. Ali General Store" {...register('shop_name')} />
            {errors.shop_name && <small className="field-error">{errors.shop_name.message}</small>}
          </label>

          <label className="field">
            <span>Email</span>
            <input type="email" autoComplete="email" {...register('email')} />
            {errors.email && <small className="field-error">{errors.email.message}</small>}
          </label>

          <label className="field">
            <span>Password</span>
            <input type="password" autoComplete="new-password" {...register('password')} />
            {errors.password && <small className="field-error">{errors.password.message}</small>}
          </label>

          <label className="field">
            <span>Confirm password</span>
            <input type="password" autoComplete="new-password" {...register('confirm')} />
            {errors.confirm && <small className="field-error">{errors.confirm.message}</small>}
          </label>

          {error && <ErrorBox message={error} />}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}
