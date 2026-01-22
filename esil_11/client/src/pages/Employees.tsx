import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { employeeAPI, importExportAPI } from '../api/api';
import { EmployeeModal } from '../components/EmployeeModal';

export default function Employees() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);
  const navigate = useNavigate();
  
  // Поиск и фильтрация
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  
  const { data: employees, isLoading, refetch } = useQuery({
    queryKey: ['employees'],
    queryFn: () => employeeAPI.getAll().then((res) => res.data),
  });

  // Фильтрация данных на клиенте
  const filteredEmployees = useMemo(() => {
    if (!employees) return [];
    
    return employees.filter((emp: any) => {
      const searchLower = searchQuery.toLowerCase();
      const fullName = `${emp.lastName} ${emp.firstName} ${emp.middleName || ''}`.toLowerCase();
      
      const matchesSearch = !searchQuery || 
        fullName.includes(searchLower) ||
        emp.iin?.toLowerCase().includes(searchLower) ||
        emp.email?.toLowerCase().includes(searchLower) ||
        emp.phone?.toLowerCase().includes(searchLower);
      
      const matchesDepartment = !departmentFilter || emp.department === departmentFilter;
      const matchesPosition = !positionFilter || emp.position === positionFilter;
      
      return matchesSearch && matchesDepartment && matchesPosition;
    });
  }, [employees, searchQuery, departmentFilter, positionFilter]);

  // Получение уникальных подразделений и должностей
  const { departments, positions } = useMemo<{ departments: string[], positions: string[] }>(() => {
    if (!employees) return { departments: [], positions: [] };
    const deps = new Set<string>(employees.map((emp: any) => emp.department).filter(Boolean));
    const pos = new Set<string>(employees.map((emp: any) => emp.position).filter(Boolean));
    return {
      departments: Array.from(deps).sort(),
      positions: Array.from(pos).sort()
    };
  }, [employees]);

  const clearFilters = () => {
    setSearchQuery('');
    setDepartmentFilter('');
    setPositionFilter('');
  };

  const hasActiveFilters = searchQuery || departmentFilter || positionFilter;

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

      {/* Панель поиска и фильтрации */}
      <div className="card filter-panel">
        <div className="filter-row">
          <div className="filter-group search-group">
            <input
              type="text"
              placeholder="Поиск по ФИО, ИИН, email, телефону..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-control search-input"
            />
          </div>
          {departments.length > 0 && (
            <div className="filter-group">
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="form-control filter-select"
                title="Фильтр по подразделению"
              >
                <option value="">Все подразделения</option>
                {departments.map((dep: string) => (
                  <option key={dep} value={dep}>{dep}</option>
                ))}
              </select>
            </div>
          )}
          {positions.length > 0 && (
            <div className="filter-group">
              <select
                value={positionFilter}
                onChange={(e) => setPositionFilter(e.target.value)}
                className="form-control filter-select"
                title="Фильтр по должности"
              >
                <option value="">Все должности</option>
                {positions.map((pos: string) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>
          )}
          {hasActiveFilters && (
            <button className="btn btn-secondary btn-sm" onClick={clearFilters}>
              Сбросить
            </button>
          )}
        </div>
        <div className="filter-results">
          Найдено: <strong>{filteredEmployees.length}</strong> из {employees?.length || 0}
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
            {filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={8} className="empty-table-cell">
                  {hasActiveFilters ? 'Ничего не найдено по заданным фильтрам' : 'Нет сотрудников'}
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp: any) => (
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
            )))}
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
