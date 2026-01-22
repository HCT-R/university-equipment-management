import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Equipment from './pages/Equipment';
import EquipmentDetail from './pages/EquipmentDetail';
import Employees from './pages/Employees';
import EmployeeHistory from './pages/EmployeeHistory';
import Acts from './pages/Acts';
import History from './pages/History';
import Backup from './pages/Backup';

function App() {
  const { token } = useAuthStore();

  if (!token) {
    return <Login />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/equipment/:id" element={<EquipmentDetail />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/employees/:id/history" element={<EmployeeHistory />} />
          <Route path="/acts" element={<Acts />} />
          <Route path="/history" element={<History />} />
          <Route path="/backup" element={<Backup />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
