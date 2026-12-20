import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../api/client';
import { ErrorBox } from '../components/ui';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type FormValues = z.infer<typeof schema>;

const DEMO_EMAIL = import.meta.env.VITE_DEMO_EMAIL as string | undefined;
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD as string | undefined;

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (user) return <Navigate to="/" replace />;

  const submit = async (email: string, password: string) => {
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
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
          <h1>Digital Khata</h1>
          <p className="muted">Keep your udhaar record safe, simple and always with you.</p>
        </div>

        <form onSubmit={handleSubmit((v) => submit(v.email, v.password))} noValidate>
          <label className="field">
            <span>Email</span>
            <input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />
            {errors.email && <small className="field-error">{errors.email.message}</small>}
          </label>

          <label className="field">
            <span>Password</span>
            <input type="password" autoComplete="current-password" {...register('password')} />
            {errors.password && <small className="field-error">{errors.password.message}</small>}
          </label>

          {error && <ErrorBox message={error} />}

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        {DEMO_EMAIL && DEMO_PASSWORD && (
          <button
            type="button"
            className="btn btn-outline btn-block demo-btn"
            disabled={submitting}
            onClick={() => submit(DEMO_EMAIL, DEMO_PASSWORD)}
          >
            Try the demo account
          </button>
        )}

        <p className="auth-switch">
          New shop? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
