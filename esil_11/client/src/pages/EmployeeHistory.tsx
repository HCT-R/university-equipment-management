import { useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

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
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/api/employees/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    },
    enabled: !!id,
  });

  const { data: history, isLoading } = useQuery<HistoryItem[]>({
    queryKey: ['employee-history', id],
    queryFn: async () => {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/api/employees/${id}/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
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
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <button 
        onClick={() => navigate('/employees')}
        className="btn btn-secondary"
        style={{ marginBottom: '1rem' }}
      >
        ← Назад к сотрудникам
      </button>

      {employee && (
        <div style={{ background: 'white', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <h1 style={{ margin: '0 0 1rem 0', color: 'rgb(27, 80, 60)' }}>
            {employee.lastName} {employee.firstName} {employee.middleName}
          </h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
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

      <div style={{ background: 'white', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
        <h2 style={{ margin: '0 0 1.5rem 0', color: 'rgb(27, 80, 60)' }}>
          История оборудования
        </h2>

        {!history || history.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#999', padding: '2rem' }}>
            История пуста
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.5rem' }}>
                  <div>
                    <span
                      style={{
                        background: getActionColor(item.action),
                        color: 'white',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '12px',
                        fontSize: '0.875rem',
                        fontWeight: '500',
                      }}
                    >
                      {getActionLabel(item.action)}
                    </span>
                    {item.act && (
                      <span style={{ marginLeft: '0.5rem', color: '#666', fontSize: '0.875rem' }}>
                        Акт №{item.act.actNumber}
                      </span>
                    )}
                  </div>
                  <span style={{ color: '#666', fontSize: '0.875rem' }}>
                    {new Date(item.date).toLocaleString('ru-RU')}
                  </span>
                </div>

                <div
                  style={{
                    cursor: 'pointer',
                    color: 'rgb(27, 80, 60)',
                    fontWeight: '500',
                    fontSize: '1.1rem',
                    marginBottom: '0.5rem',
                  }}
                  onClick={() => navigate(`/equipment/${item.equipment.id}`)}
                >
                  {item.equipment.name}
                </div>

                <div style={{ color: '#666', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                  Инв. №{item.equipment.inventoryNumber}
                  {item.equipment.model && ` • ${item.equipment.model}`}
                </div>

                {(item.fromLocation || item.toLocation) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#555' }}>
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
                  <div style={{ color: '#666', fontSize: '0.875rem', fontStyle: 'italic' }}>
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
