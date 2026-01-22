import { useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import './EmployeeHistory.css';

interface HistoryItem {
  id: string;
  action: string;
  date: string;
  notes?: string;
  fromLocation?: string;
  toLocation?: string;
  equipment: {
    id: string;
    name: string;
    inventoryNumber: string;
    model?: string;
  };
  act?: {
    actNumber: string;
    actType: string;
  };
}

interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  department: string;
  position: string;
  phone?: string;
  email?: string;
  iin?: string;
}

export default function EmployeeHistory() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: employee } = useQuery<Employee>({
    queryKey: ['employee', id],
    queryFn: async () => {
      const response = await api.get(`/employees/${id}`);
      return response.data;
    },
    enabled: !!id,
  });

  const { data: history, isLoading } = useQuery<HistoryItem[]>({
    queryKey: ['employee-history', id],
    queryFn: async () => {
      const response = await api.get(`/employees/${id}/history`);
      return response.data;
    },
    enabled: !!id,
  });

  const getActionLabel = (action: string) => {
    const labels: Record<string, string> = {
      TRANSFER: 'Получено',
      RETURN: 'Возвращено',
      WRITE_OFF: 'Списано',
      REPAIR: 'Отправлено в ремонт',
    };
    return labels[action] || action;
  };

  const getActionColor = (action: string) => {
    const colors: Record<string, string> = {
      TRANSFER: '#28a745',
      RETURN: '#007bff',
      WRITE_OFF: '#dc3545',
      REPAIR: '#ffc107',
    };
    return colors[action] || '#6c757d';
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div className="employee-history-container">
      <button 
        onClick={() => navigate('/employees')}
        className="btn btn-secondary back-button"
      >
        ← Назад к сотрудникам
      </button>

      {employee && (
        <div className="employee-info-card">
          <h1 className="employee-title">
            {employee.lastName} {employee.firstName} {employee.middleName}
          </h1>
          <div className="employee-details-grid">
            <div>
              <strong>Должность:</strong> {employee.position}
            </div>
            <div>
              <strong>Подразделение:</strong> {employee.department}
            </div>
            {employee.phone && (
              <div>
                <strong>Телефон:</strong> {employee.phone}
              </div>
            )}
            {employee.email && (
              <div>
                <strong>Email:</strong> {employee.email}
              </div>
            )}
            {employee.iin && (
              <div>
                <strong>ИИН:</strong> {employee.iin}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="history-section">
        <h2 className="history-title">
          История оборудования
        </h2>

        {!history || history.length === 0 ? (
          <p className="no-history">
            История пуста
          </p>
        ) : (
          <div className="history-list">
            {history.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '1.5rem',
                  background: '#f8f9fa',
                  borderRadius: '8px',
                  borderLeft: `4px solid ${getActionColor(item.action)}`,
                }}
              >
                <div className="history-header">
                  <div>
                    <span
                      className="action-badge-styled"
                      style={{ background: getActionColor(item.action) }}
                    >
                      {getActionLabel(item.action)}
                    </span>
                    {item.act && (
                      <span className="history-date">
                        Акт №{item.act.actNumber}
                      </span>
                    )}
                  </div>
                  <span className="performed-by">
                    {new Date(item.date).toLocaleString('ru-RU')}
                  </span>
                </div>

                <div
                  className="equipment-name-link"
                  onClick={() => navigate(`/equipment/${item.equipment.id}`)}
                >
                  {item.equipment.name}
                </div>

                <div className="history-details">
                  Инв. №{item.equipment.inventoryNumber}
                  {item.equipment.model && ` • ${item.equipment.model}`}
                </div>

                {(item.fromLocation || item.toLocation) && (
                  <div className="location-info">
                    {item.fromLocation && (
                      <span style={{ padding: '0.25rem 0.75rem', background: '#e9ecef', borderRadius: '4px', fontSize: '0.875rem' }}>
                        {item.fromLocation}
                      </span>
                    )}
                    {item.fromLocation && item.toLocation && <span>→</span>}
                    {item.toLocation && (
                      <span style={{ padding: '0.25rem 0.75rem', background: '#e9ecef', borderRadius: '4px', fontSize: '0.875rem' }}>
                        {item.toLocation}
                      </span>
                    )}
                  </div>
                )}

                {item.notes && (
                  <div className="history-notes">
                    {item.notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
