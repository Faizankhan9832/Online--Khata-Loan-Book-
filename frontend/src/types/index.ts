export interface User {
  id: number;
  name: string;
  email: string;
  shop_name: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  /** Positive = customer owes the shop, negative = shop owes the customer */
  balance: number;
  last_transaction_date: string | null;
  created_at: string;
}

export type TransactionType = 'gave' | 'received';

export interface Transaction {
  id: number;
  type: TransactionType;
  amount: number;
  note: string | null;
  transaction_date: string;
}

export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface DashboardData {
  customer_count: number;
  customers_with_balance: number;
  total_to_receive: number;
  total_to_give: number;
  top_debtors: { id: number; name: string; phone: string | null; balance: number }[];
  recent_transactions: {
    id: number;
    type: TransactionType;
    amount: number;
    note: string | null;
    transaction_date: string;
    customer_id: number;
    customer_name: string;
  }[];
}
