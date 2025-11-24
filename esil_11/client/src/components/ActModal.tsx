import { useState, useEffect } from 'react';
import { employeeAPI, equipmentAPI, actAPI } from '../api/api';
import { EmployeeModal } from './EmployeeModal';
import './Modal.css';

interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  department: string;
  position: string;
}

interface Equipment {
  id: string;
  inventoryNumber: string;
  name: string;
  model?: string;
  status: string;
}

interface ActModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ActModal = ({ isOpen, onClose, onSuccess }: ActModalProps) => {
  const [actType, setActType] = useState<'TRANSFER' | 'RETURN' | 'WRITE_OFF' | 'REPAIR'>('TRANSFER');
  const [actDate, setActDate] = useState(new Date().toISOString().split('T')[0]);
  const [receiverId, setReceiverId] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    try {
      const [employeesRes, equipmentRes] = await Promise.all([
        employeeAPI.getAll(),
        equipmentAPI.getAll(),
      ]);
      setEmployees(employeesRes.data);
      setEquipment(equipmentRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await actAPI.create({
        actType,
        actDate,
        receiverId,
        equipment: selectedEquipment.map(id => ({
          equipmentId: id,
          quantity: 1,
        })),
        notes,
      });

      onSuccess();
      handleClose();
    } catch (error) {
      console.error('Failed to create act:', error);
      alert('Ошибка при создании акта');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setActType('TRANSFER');
    setActDate(new Date().toISOString().split('T')[0]);
    setReceiverId('');
    setSelectedEquipment([]);
    setNotes('');
    onClose();
  };

  const toggleEquipment = (id: string) => {
    setSelectedEquipment(prev =>
      prev.includes(id)
        ? prev.filter(eqId => eqId !== id)
        : [...prev, id]
    );
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Создать акт</h2>
          <button className="close-button" onClick={handleClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Тип акта *</label>
            <select
              value={actType}
              onChange={e => setActType(e.target.value as any)}
              required
            >
              <option value="TRANSFER">Передача</option>
              <option value="RETURN">Возврат</option>
              <option value="WRITE_OFF">Списание</option>
              <option value="REPAIR">Ремонт</option>
            </select>
          </div>

          <div className="form-group">
            <label>Дата акта *</label>
            <input
              type="date"
              value={actDate}
              onChange={e => setActDate(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Получатель *</label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <select
                value={receiverId}
                onChange={e => setReceiverId(e.target.value)}
                required
                style={{ flex: 1 }}
                title="Выберите сотрудника"
              >
                <option value="">Выберите сотрудника</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.lastName} {emp.firstName} {emp.middleName} - {emp.department}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowEmployeeModal(true)}
                style={{ whiteSpace: 'nowrap' }}
              >
                ➕ Новый
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>Оборудование * (выберите одно или несколько)</label>
            <div className="equipment-list">
              {equipment.map(eq => (
                <div key={eq.id} className="equipment-item">
                  <input
                    type="checkbox"
                    checked={selectedEquipment.includes(eq.id)}
                    onChange={() => toggleEquipment(eq.id)}
                    id={`eq-${eq.id}`}
                  />
                  <label htmlFor={`eq-${eq.id}`}>
                    {eq.name} (Инв. №{eq.inventoryNumber}) - {eq.model || 'без модели'} [{eq.status}]
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Примечания</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          <div className="modal-actions">
            <button type="button" onClick={handleClose} disabled={loading}>
              Отмена
            </button>
            <button type="submit" disabled={loading || selectedEquipment.length === 0}>
              {loading ? 'Создание...' : 'Создать акт'}
            </button>
          </div>
        </form>

        <EmployeeModal
          isOpen={showEmployeeModal}
          onClose={() => setShowEmployeeModal(false)}
          onSuccess={async () => {
            await loadData();
            setShowEmployeeModal(false);
          }}
        />
      </div>
    </div>
  );
};
