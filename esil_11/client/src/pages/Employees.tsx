import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { employeeAPI, importExportAPI } from '../api/api';
import { EmployeeModal } from '../components/EmployeeModal';

export default function Employees() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const { data: employees, isLoading, refetch } = useQuery({
    queryKey: ['employees'],
    queryFn: () => employeeAPI.getAll().then((res) => res.data),
  });

  const handleExport = async () => {
    try {
      const response = await importExportAPI.exportEmployees();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'employees.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      alert('Ошибка при экспорте');
    }
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <h1>Сотрудники</h1>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-secondary" onClick={handleExport}>
            📊 Экспорт в Excel
          </button>
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            ➕ Добавить
          </button>
        </div>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>ФИО</th>
              <th>Должность</th>
              <th>Подразделение</th>
              <th>Телефон</th>
              <th>Email</th>
              <th>Оборудование</th>
            </tr>
          </thead>
          <tbody>
            {employees?.map((emp: any) => (
              <tr key={emp.id}>
                <td>
                  {emp.lastName} {emp.firstName} {emp.middleName}
                </td>
                <td>{emp.position}</td>
                <td>{emp.department}</td>
                <td>{emp.phone || '-'}</td>
                <td>{emp.email || '-'}</td>
                <td>{emp.equipment?.length || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EmployeeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => refetch()}
      />
    </div>
  );
}
