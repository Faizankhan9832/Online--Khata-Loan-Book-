import { Link, Route, Routes } from 'react-router-dom';
import { ProtectedLayout } from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerDetail />} />
      </Route>
      <Route
        path="*"
        element={
          <div className="auth-page">
            <div className="auth-card center-text">
              <h1>Page not found</h1>
              <Link to="/" className="btn btn-primary">
                Go home
              </Link>
            </div>
          </div>
        }
      />
    </Routes>
  );
}
