import { createBrowserRouter } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { TicketPage } from '../features/ticket/TicketPage';
import { ScannerPage } from '../features/scanner/ScannerPage';
import { AdminDashboard } from '../features/admin/AdminDashboard';
import { LoginPage } from '../features/auth/LoginPage';
import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProtectedRoute } from '../components/ProtectedRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '/ticket',
    element: <TicketPage />,
  },
  {
    path: '/ticket/:passId',
    element: <TicketPage />,
  },
  {
    path: '/scan',
    element: (
      <ProtectedRoute allowedRoles={['VOLUNTEER', 'ADMIN']}>
        <ScannerPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/unauthorized',
    element: <UnauthorizedPage />,
  },
  {
    path: '/404',
    element: <NotFoundPage />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
