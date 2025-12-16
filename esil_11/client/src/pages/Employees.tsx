import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { employeeAPI, importExportAPI } from '../api/api';
import { EmployeeModal } from '../components/EmployeeModal';

export default function Employees() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);
  const navigate = useNavigate();
  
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

  const handleDeleteEmployee = async (employeeId: string, employeeName: string) => {
    if (confirm(`Вы уверены, что хотите удалить сотрудника "${employeeName}"?`)) {
      try {
        await employeeAPI.delete(employeeId);
        refetch();
      } catch (error) {
        alert('Ошибка при удалении сотрудника');
      }
    }
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Сотрудники</h1>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={handleExport}>
            Экспорт в Excel
          </button>
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            Добавить сотрудника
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
              <th>ИИН</th>
              <th>Оборудование</th>
              <th>Действия</th>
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
                <td>{emp.iin || '-'}</td>
                <td>{emp.equipment?.length || 0}</td>
                <td>
                  <div className="action-buttons">
                    <button
                      className="btn btn-primary action-button"
                      onClick={() => navigate(`/employees/${emp.id}/history`)}
                      title="Просмотреть историю оборудования"
                    >
                      История
                    </button>
                    <button
                      className="btn btn-secondary action-button"
                      onClick={() => {
                        setEditingEmployee(emp);
                        setIsModalOpen(true);
                      }}
                      title="Редактировать сотрудника"
                    >
                      Редактировать
                    </button>
                    <button
                      className="btn btn-danger action-button"
                      onClick={() => handleDeleteEmployee(emp.id, `${emp.lastName} ${emp.firstName}`)}
                      title="Удалить сотрудника"
                    >
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EmployeeModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEmployee(null);
        }}
        onSuccess={() => {
          refetch();
          setEditingEmployee(null);
        }}
        employee={editingEmployee}
      />
    </div>
  );
}
