import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { employeeAPI, equipmentAPI } from '../api/api';
import './History.css';

interface Equipment {
  id: string;
  name: string;
  inventoryNumber: string;
  status: string;
  assignedToId?: string;
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    department?: string;
  };
  model?: string;
  type: string;
}

interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  department: string;
  position: string;
  phone?: string;
  iin?: string;
  _count?: {
    equipment?: number;
  };
}

export default function History() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'equipment' | 'employees'>('equipment');

  const { data: equipment } = useQuery<Equipment[]>({
    queryKey: ['equipment'],
    queryFn: () => equipmentAPI.getAll().then((res) => res.data),
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ['employees'],
    queryFn: () => employeeAPI.getAll({ limit: '1000' }).then((res) => res.data?.data || res.data),
  });

  const equipmentWithHistory = equipment?.filter((eq: Equipment) => 
    eq.assignedToId || eq.status !== 'AVAILABLE'
  ) || [];

  const employeesWithEquipment = employees?.filter((emp: Employee) => 
    emp._count?.equipment && emp._count.equipment > 0
  ) || [];

  return (
    <div className="history-page">
      <div className="history-header">
        <h1>История и отслеживание</h1>
        <p className="history-subtitle">
          Полная информация о перемещении оборудования и назначениях сотрудников
        </p>
      </div>

      <div className="history-tabs">
        <button
          className={`tab-button ${activeTab === 'equipment' ? 'active' : ''}`}
          onClick={() => setActiveTab('equipment')}
        >
          По оборудованию
        </button>
        <button
          className={`tab-button ${activeTab === 'employees' ? 'active' : ''}`}
          onClick={() => setActiveTab('employees')}
        >
          По сотрудникам
        </button>
      </div>

      <div className="history-content">
        {activeTab === 'equipment' ? (
          <div className="equipment-history-section">
            <div className="section-header">
              <h2>Оборудование с историей</h2>
              <span className="count-badge">{equipmentWithHistory.length} шт.</span>
            </div>
            
            <div className="stats-cards">
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">
                    {equipment?.filter((e: Equipment) => e.status === 'IN_USE').length || 0}
                  </div>
                  <div className="stat-label">В использовании</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">
                    {equipment?.filter((e: Equipment) => e.status === 'IN_REPAIR').length || 0}
                  </div>
                  <div className="stat-label">В ремонте</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">
                    {equipment?.filter((e: Equipment) => e.status === 'RETIRED').length || 0}
                  </div>
                  <div className="stat-label">Списано</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">
                    {equipment?.filter((e: Equipment) => e.status === 'AVAILABLE').length || 0}
                  </div>
                  <div className="stat-label">Доступно</div>
                </div>
              </div>
            </div>

            <div className="equipment-list">
              {equipmentWithHistory.length > 0 ? (
                equipmentWithHistory.map((eq: Equipment) => (
                  <div
                    key={eq.id}
                    className="equipment-card"
                    onClick={() => navigate(`/equipment/${eq.id}`)}
                  >
                    <div className="equipment-card-header">
                      <div className="equipment-name">
                        <strong>{eq.name}</strong>
                        <span className="equipment-inv">#{eq.inventoryNumber}</span>
                      </div>
                      <span className={`status-badge status-${eq.status.toLowerCase()}`}>
                        {eq.status === 'AVAILABLE' && 'Доступно'}
                        {eq.status === 'IN_USE' && 'В использовании'}
                        {eq.status === 'IN_REPAIR' && 'В ремонте'}
                        {eq.status === 'RETIRED' && 'Списано'}
                      </span>
                    </div>
                    <div className="equipment-details">
                      <span className="detail-item">
                        <strong>Тип:</strong> {eq.type}
                      </span>
                      {eq.assignedTo && (
                        <span className="detail-item assigned">
                          <strong>Закреплено:</strong> {eq.assignedTo.lastName} {eq.assignedTo.firstName}
                        </span>
                      )}
                      {eq.assignedTo?.department && (
                        <span className="detail-item">
                          <strong>Отдел:</strong> {eq.assignedTo.department}
                        </span>
                      )}
                    </div>
                    <div className="view-link">
                      Посмотреть историю →
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <p>Нет оборудования с историей</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="employees-history-section">
            <div className="section-header">
              <h2>Сотрудники с оборудованием</h2>
              <span className="count-badge">{employeesWithEquipment.length} чел.</span>
            </div>

            <div className="stats-cards">
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">{employees?.length || 0}</div>
                  <div className="stat-label">Всего сотрудников</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">{employeesWithEquipment.length}</div>
                  <div className="stat-label">С оборудованием</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-info">
                  <div className="stat-value">
                    {employeesWithEquipment.reduce((sum: number, emp: Employee) => sum + (emp._count?.equipment || 0), 0)}
                  </div>
                  <div className="stat-label">Единиц оборудования</div>
                </div>
              </div>
            </div>

            <div className="employees-list">
              {employees && employees.length > 0 ? (
                employees.map((emp: Employee) => (
                  <div
                    key={emp.id}
                    className="employee-card"
                    onClick={() => navigate(`/employees/${emp.id}/history`)}
                  >
                    <div className="employee-card-header">
                      <div className="employee-name">
                        <strong>{emp.lastName} {emp.firstName} {emp.middleName}</strong>
                        {emp._count?.equipment && emp._count.equipment > 0 && (
                          <span className="equipment-count-badge">
                            {emp._count?.equipment} ед.
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="employee-details">
                      <span className="detail-item">
                        <strong>Должность:</strong> {emp.position}
                      </span>
                      <span className="detail-item">
                        <strong>Отдел:</strong> {emp.department}
                      </span>
                      {emp.phone && (
                        <span className="detail-item">
                          <strong>Телефон:</strong> {emp.phone}
                        </span>
                      )}
                      {emp.iin && (
                        <span className="detail-item">
                          <strong>ИИН:</strong> {emp.iin}
                        </span>
                      )}
                    </div>
                    <div className="view-link">
                      Посмотреть историю →
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <p>Нет сотрудников</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
