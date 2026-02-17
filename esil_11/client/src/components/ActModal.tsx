import { useState, useEffect } from 'react';
import { employeeAPI, equipmentAPI, actAPI } from '../api/api';
import { EmployeeModal } from './EmployeeModal';
import { EquipmentModal } from './EquipmentModal';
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
  const [actNumber, setActNumber] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [transferFrom, setTransferFrom] = useState('');
  const [transferBy, setTransferBy] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [showEquipmentModal, setShowEquipmentModal] = useState(false);
  const [equipmentSearch, setEquipmentSearch] = useState('');
  const [showTransferByDropdown, setShowTransferByDropdown] = useState(false);

  const transferByTemplates = [
    'Жаншарипов А.Ж',
    'Мұрсәлім А.С',
    'Кенесбаев А.Е',
    'Ералы А.',
    'Елесеев Е.А'
  ];

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    try {
      const [employeesRes, equipmentRes] = await Promise.all([
        employeeAPI.getAll({ status: 'active', limit: '1000' }),
        equipmentAPI.getAll(),
      ]);
      const empData = employeesRes.data?.data || employeesRes.data;
      setEmployees(empData);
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
        actNumber: actNumber.trim() || undefined, // Если пустой, backend сгенерирует автоматически
        receiverId,
        transferFrom: transferFrom.trim() || undefined,
        transferBy: transferBy.trim() || undefined,
        equipment: selectedEquipment.map(id => ({
          equipmentId: id,
          quantity: 1,
        })),
        notes,
      });

      onSuccess();
      handleClose();
    } catch (error: any) {
      console.error('Failed to create act:', error);
      const errorMessage = error.response?.data?.error || 'Ошибка при создании акта';
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setActType('TRANSFER');
    setActDate(new Date().toISOString().split('T')[0]);
    setActNumber('');
    setReceiverId('');
    setTransferFrom('');
    setTransferBy('');
    setSelectedEquipment([]);
    setNotes('');
    setEquipmentSearch('');
    onClose();
  };

  const toggleEquipment = (id: string) => {
    setSelectedEquipment(prev =>
      prev.includes(id)
        ? prev.filter(eqId => eqId !== id)
        : [...prev, id]
    );
  };

  const filteredEquipment = equipment.filter(eq => {
    // Поиск по названию, инвентарному номеру или модели
    const matchesSearch = (
      eq.name.toLowerCase().includes(equipmentSearch.toLowerCase()) ||
      eq.inventoryNumber.toLowerCase().includes(equipmentSearch.toLowerCase()) ||
      (eq.model && eq.model.toLowerCase().includes(equipmentSearch.toLowerCase()))
    );
    
    return matchesSearch;
  });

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
              title="Выберите тип акта"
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
              title="Выберите дату акта"
            />
          </div>

          <div className="form-group">
            <label>Номер акта (оставьте пустым для автогенерации)</label>
            <input
              type="text"
              value={actNumber}
              onChange={e => setActNumber(e.target.value)}
              placeholder="Например: 1, 2, ACT-001..."
              title="Введите номер акта или оставьте пустым для автоматического создания"
            />
          </div>

          <div className="form-group">
            <label>Получатель *</label>
            <div className="form-group-row">
              <select
                value={receiverId}
                onChange={e => setReceiverId(e.target.value)}
                required
                className="form-group-select"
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
                className="btn btn-secondary btn-nowrap"
                onClick={() => setShowEmployeeModal(true)}
              >
                Новый
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>Передается из</label>
            <input
              type="text"
              value={transferFrom}
              onChange={e => setTransferFrom(e.target.value)}
              placeholder="Например: кафедра ИВТ, отдел информатизации"
              title="Название кафедры или отдела, откуда передается оборудование"
            />
          </div>

          <div className="form-group">
            <label>Передал через</label>
            <div className="custom-dropdown">
              <input
                type="text"
                value={transferBy}
                onChange={e => setTransferBy(e.target.value)}
                onFocus={() => setShowTransferByDropdown(true)}
                placeholder="Введите или выберите из списка"
                title="Имя человека, передавшего оборудование"
              />
              {showTransferByDropdown && (
                <div className="dropdown-options">
                  {transferByTemplates.map((name, index) => (
                    <div
                      key={index}
                      className="dropdown-option"
                      onClick={() => {
                        setTransferBy(name);
                        setShowTransferByDropdown(false);
                      }}
                    >
                      {name}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Оборудование * (выберите одно или несколько)</label>
            <div className="form-group-row">
              <input
                type="text"
                placeholder="Поиск по названию, инв. номеру или модели..."
                value={equipmentSearch}
                onChange={e => setEquipmentSearch(e.target.value)}
                className="search-input"
                style={{ flex: 1 }}
                title="Введите текст для поиска"
              />
              <button
                type="button"
                className="btn btn-secondary btn-nowrap"
                onClick={() => setShowEquipmentModal(true)}
              >
                Добавить
              </button>
            </div>
            <div className="equipment-list">
              {filteredEquipment.length > 0 ? (
                filteredEquipment.map(eq => (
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
                ))
              ) : (
                <p className="no-results">Оборудование не найдено</p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Примечания</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
              placeholder="Дополнительные примечания к акту"
              title="Введите примечания к акту"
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
            // Закрываем модальное окно
            setShowEmployeeModal(false);
            
            // Загружаем свежие данные
            await loadData();
          }}
        />

        <EquipmentModal
          isOpen={showEquipmentModal}
          onClose={() => setShowEquipmentModal(false)}
          onSuccess={async (newEquipmentId) => {
            // Сначала закрываем модальное окно
            setShowEquipmentModal(false);
            
            // Загружаем свежие данные
            await loadData();
            
            // Автоматически выбираем только что созданное оборудование
            if (newEquipmentId) {
              setSelectedEquipment(prev => {
                // Проверяем, что оборудование еще не выбрано
                if (!prev.includes(newEquipmentId)) {
                  return [...prev, newEquipmentId];
                }
                return prev;
              });
              
              // Очищаем поиск, чтобы показать новое оборудование
              setEquipmentSearch('');
            }
          }}
        />
      </div>
    </div>
  );
};
