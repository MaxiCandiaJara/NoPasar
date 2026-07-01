import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PublicLayout from './components/PublicLayout';
import AdminLayout from './components/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';
import TerritoryGrid from './pages/public/TerritoryGrid';
import TerritoryDetail from './pages/public/TerritoryDetail';
import AdminLogin from './pages/admin/AdminLogin';
import TerritoryCRUD from './pages/admin/TerritoryCRUD';
import StreetsCRUD from './pages/admin/StreetsCRUD';
import NoPasarCRUD from './pages/admin/NoPasarCRUD';
import SolicitudesCRUD from './pages/admin/SolicitudesCRUD';
import HistorialPage from './pages/admin/HistorialPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<TerritoryGrid />} />
          <Route path="/territorio/:id" element={<TerritoryDetail />} />
        </Route>

        {/* Admin login (no layout wrapper) */}
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* Protected admin routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<Navigate to="/admin/solicitudes" replace />} />
            <Route path="/admin/solicitudes" element={<SolicitudesCRUD />} />
            <Route path="/admin/territorios" element={<TerritoryCRUD />} />
            <Route path="/admin/calles" element={<StreetsCRUD />} />
            <Route path="/admin/no-pasar" element={<NoPasarCRUD />} />
            <Route path="/admin/historial" element={<HistorialPage />} />
          </Route>
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
