import { useQuery } from '@tanstack/react-query';
import { equipmentAPI, employeeAPI } from '../api/api';
import './Dashboard.css';

export default function Dashboard() {
  const { data: equipment } = useQuery({
    queryKey: ['equipment'],
    queryFn: () => equipmentAPI.getAll().then((res) => res.data),
  });

  const { data: employeesData } = useQuery({
    queryKey: ['employees-dashboard'],
    queryFn: () => employeeAPI.getAll({ limit: '1' }).then((res) => res.data),
  });

  const stats = {
    total: equipment?.length || 0,
    available: equipment?.filter((e: any) => e.status === 'AVAILABLE').length || 0,
    inUse: equipment?.filter((e: any) => e.status === 'IN_USE').length || 0,
    employees: employeesData?.stats?.active || employeesData?.stats?.total || 0,
  };

  return (
    <div>
      <div className="page-header">
        <h1>Главная панель</h1>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <h3>Всего оборудования</h3>
          <p className="stat-number">{stats.total}</p>
        </div>

        <div className="stat-card">
          <h3>Доступно</h3>
          <p className="stat-number">{stats.available}</p>
        </div>

        <div className="stat-card">
          <h3>В использовании</h3>
          <p className="stat-number">{stats.inUse}</p>
        </div>

        <div className="stat-card">
          <h3>Сотрудников</h3>
          <p className="stat-number">{stats.employees}</p>
        </div>
      </div>

      <div className="card">
        <h2>Добро пожаловать в систему учета оборудования</h2>
        <p>
          Эта система позволяет управлять оборудованием университета, вести учет сотрудников
          и создавать акты передачи.
        </p>
        <ul>
          <li>Управление оборудованием</li>
          <li>Учет сотрудников</li>
          <li>Создание актов</li>
          <li>Импорт и экспорт Excel</li>
          <li>Генерация документов Word</li>
        </ul>
      </div>
    </div>
  );
}
