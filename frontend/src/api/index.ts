import { api } from './client';
import type {
  Customer,
  DashboardData,
  Paginated,
  Transaction,
  TransactionType,
  User,
} from '../types';

interface AuthResponse {
  token: string;
  user: User;
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (data: { name: string; shop_name: string; email: string; password: string }) =>
    api.post<AuthResponse>('/auth/register', data).then((r) => r.data),
  me: () => api.get<{ user: User }>('/auth/me').then((r) => r.data.user),
};

export const customersApi = {
  list: (params: { search?: string; page?: number; limit?: number }) =>
    api.get<Paginated<Customer>>('/customers', { params }).then((r) => r.data),
  get: (id: number) => api.get<Customer>(`/customers/${id}`).then((r) => r.data),
  create: (data: { name: string; phone?: string }) =>
    api.post<Customer>('/customers', data).then((r) => r.data),
  update: (id: number, data: { name: string; phone?: string }) =>
    api.put(`/customers/${id}`, data).then((r) => r.data),
  remove: (id: number) => api.delete(`/customers/${id}`),
};

export const transactionsApi = {
  list: (customerId: number) =>
    api
      .get<{ data: Transaction[] }>(`/customers/${customerId}/transactions`)
      .then((r) => r.data.data),
  create: (
    customerId: number,
    data: { type: TransactionType; amount: number; note?: string; transaction_date?: string }
  ) => api.post(`/customers/${customerId}/transactions`, data).then((r) => r.data),
  remove: (id: number) => api.delete(`/transactions/${id}`),
};

export const dashboardApi = {
  get: () => api.get<DashboardData>('/dashboard').then((r) => r.data),
};
