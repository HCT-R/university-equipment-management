import { useState, useEffect, useMemo } from 'react';
import { employeeAPI, equipmentAPI, actAPI } from '../api/api';
import { EmployeeModal } from './EmployeeModal';
import { EquipmentModal } from './EquipmentModal';
import './Modal.css';
import './ActModal.css';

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
  category?: string;
}

interface ActModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const DEPARTMENTS = [
  'Кафедра ИВТ',
  'Кафедра МиМ',
  'Кафедра ЕНД',
  'Кафедра ООД',
  'Кафедра ФВиС',
  'Кафедра ГД',
  'Кафедра ЮД',
  'Кафедра ИКТ',
  'Отдел информатизации',
  'Бухгалтерия',
  'Ректорат',
  'Деканат',
  'Библиотека',
  'АХО',
  'ОТОиР',
];

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  AVAILABLE: { label: 'Свободно', color: '#4caf50' },
  IN_USE: { label: 'В использовании', color: '#ff9800' },
  IN_REPAIR: { label: 'В ремонте', color: '#2196f3' },
  RETIRED: { label: 'Списано', color: '#f44336' },
  LOST: { label: 'Утеряно', color: '#9e9e9e' },
};

const CATEGORY_FILTERS = [
  { value: '', label: 'Все' },
  { value: 'AVAILABLE', label: 'Свободные' },
  { value: 'LAPTOP', label: 'Ноутбуки' },
  { value: 'DESKTOP', label: 'ПК' },
  { value: 'MONITOR', label: 'Мониторы' },
  { value: 'PRINTER', label: 'Принтеры' },
];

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
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');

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
    if (!showConfirm) {
      setShowConfirm(true);
      return;
    }
    setLoading(true);

    try {
      await actAPI.create({
        actType,
        actDate,
        actNumber: actNumber.trim() || undefined,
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
      setShowConfirm(false);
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
    setShowAdvanced(false);
    setShowConfirm(false);
    setCategoryFilter('');
    onClose();
  };

  const toggleEquipment = (id: string) => {
    setSelectedEquipment(prev =>
      prev.includes(id)
        ? prev.filter(eqId => eqId !== id)
        : [...prev, id]
    );
  };

  const removeEquipment = (id: string) => {
    setSelectedEquipment(prev => prev.filter(eqId => eqId !== id));
  };

  const filteredEquipment = useMemo(() => {
    return equipment.filter(eq => {
      const matchesSearch = (
        eq.name.toLowerCase().includes(equipmentSearch.toLowerCase()) ||
        eq.inventoryNumber.toLowerCase().includes(equipmentSearch.toLowerCase()) ||
        (eq.model && eq.model.toLowerCase().includes(equipmentSearch.toLowerCase()))
      );
      let matchesCategory = true;
      if (categoryFilter === 'AVAILABLE') {
        matchesCategory = eq.status === 'AVAILABLE';
      } else if (categoryFilter) {
        matchesCategory = (eq.category || '').toUpperCase() === categoryFilter;
      }
      return matchesSearch && matchesCategory;
    });
  }, [equipment, equipmentSearch, categoryFilter]);

  const selectedEquipmentItems = useMemo(() => {
    return equipment.filter(eq => selectedEquipment.includes(eq.id));
  }, [equipment, selectedEquipment]);

  const selectedReceiver = useMemo(() => {
    return employees.find(e => e.id === receiverId);
  }, [employees, receiverId]);

  const getStatusInfo = (status: string) => STATUS_MAP[status] || STATUS_MAP.AVAILABLE;

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content act-modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Создать акт</h2>
          <button className="close-button" onClick={handleClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* ===== Тип акта (toggle) ===== */}
          <div className="form-group">
            <label>Тип акта</label>
            <div className="act-type-toggle">
              {[
                { value: 'TRANSFER', label: 'Передача', icon: '↗' },
                { value: 'RETURN', label: 'Возврат', icon: '↙' },
                { value: 'WRITE_OFF', label: 'Списание', icon: '✕' },
                { value: 'REPAIR', label: 'Ремонт', icon: '⚙' },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  className={`toggle-btn ${actType === opt.value ? 'active' : ''}`}
                  onClick={() => setActType(opt.value as any)}
                >
                  <span className="toggle-icon">{opt.icon}</span> {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* ===== Дата ===== */}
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

          {/* ===== Получатель ===== */}
          <div className="form-group">
            <label>Получатель *</label>
            <div className="receiver-row">
              <select
                value={receiverId}
                onChange={e => setReceiverId(e.target.value)}
                required
                className="receiver-select"
                title="Выберите сотрудника"
              >
                <option value="">Выберите сотрудника</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.lastName} {emp.firstName} {emp.middleName} — {emp.department}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-add-employee"
                onClick={() => setShowEmployeeModal(true)}
                title="Добавить нового сотрудника"
              >
                + Новый сотрудник
              </button>
            </div>
          </div>

          {/* ===== Передается из (dropdown) ===== */}
          <div className="form-group">
            <label>Передается из (подразделение)</label>
            <div className="transfer-from-row">
              <select
                value={transferFrom}
                onChange={e => setTransferFrom(e.target.value)}
                className="transfer-from-select"
                title="Выберите подразделение"
              >
                <option value="">Выберите подразделение</option>
                {DEPARTMENTS.map(dep => (
                  <option key={dep} value={dep}>{dep}</option>
                ))}
              </select>
              <input
                type="text"
                value={DEPARTMENTS.includes(transferFrom) ? '' : transferFrom}
                onChange={e => setTransferFrom(e.target.value)}
                placeholder="Или введите вручную..."
                className="transfer-from-input"
                title="Введите название подразделения"
              />
            </div>
          </div>

          {/* ===== Передал через ===== */}
          <div className="form-group">
            <label>Передал через (ответственный сотрудник)</label>
            <div className="custom-dropdown">
              <input
                type="text"
                value={transferBy}
                onChange={e => setTransferBy(e.target.value)}
                onFocus={() => setShowTransferByDropdown(true)}
                placeholder="Например: инженер ОТОиР — Абаев А."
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

          {/* ===== Оборудование ===== */}
          <div className="form-group">
            <label>Оборудование *</label>

            {/* --- Выбранные устройства (чипы) --- */}
            {selectedEquipmentItems.length > 0 && (
              <div className="selected-equipment-chips">
                <div className="chips-header">
                  <span className="chips-count">Выбрано: {selectedEquipmentItems.length} {selectedEquipmentItems.length === 1 ? 'устройство' : selectedEquipmentItems.length < 5 ? 'устройства' : 'устройств'}</span>
                </div>
                <div className="chips-list">
                  {selectedEquipmentItems.map(eq => (
                    <span key={eq.id} className="equipment-chip">
                      <span className="chip-name">{eq.name}</span>
                      <span className="chip-inv">#{eq.inventoryNumber}</span>
                      <button
                        type="button"
                        className="chip-remove"
                        onClick={() => removeEquipment(eq.id)}
                        title="Убрать"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* --- Поиск + фильтры --- */}
            <input
              type="text"
              placeholder="Поиск по названию, инв. номеру или модели..."
              value={equipmentSearch}
              onChange={e => setEquipmentSearch(e.target.value)}
              className="search-input eq-search"
              title="Введите текст для поиска"
            />
            <div className="eq-category-filters">
              {CATEGORY_FILTERS.map(f => (
                <button
                  key={f.value}
                  type="button"
                  className={`eq-filter-btn ${categoryFilter === f.value ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* --- Список оборудования --- */}
            <div className="equipment-list">
              {filteredEquipment.length > 0 ? (
                filteredEquipment.map(eq => {
                  const st = getStatusInfo(eq.status);
                  return (
                    <div
                      key={eq.id}
                      className={`equipment-item-v2 ${selectedEquipment.includes(eq.id) ? 'selected' : ''}`}
                      onClick={() => toggleEquipment(eq.id)}
                    >
                      <input
                        type="checkbox"
                        checked={selectedEquipment.includes(eq.id)}
                        onChange={() => toggleEquipment(eq.id)}
                        id={`eq-${eq.id}`}
                        onClick={e => e.stopPropagation()}
                        title="Выбрать оборудование"
                      />
                      <div className="eq-item-info">
                        <span className="eq-item-name">{eq.name}</span>
                        <span className="eq-item-meta">Инв. №{eq.inventoryNumber}{eq.model ? ` · ${eq.model}` : ''}</span>
                      </div>
                      <span className={`eq-status-badge eq-status-${eq.status.toLowerCase()}`}>
                        {st.label}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="no-results">Оборудование не найдено</p>
              )}
            </div>
          </div>

          {/* ===== Дополнительные поля ===== */}
          <div className="advanced-section">
            <button
              type="button"
              className="advanced-toggle"
              onClick={() => setShowAdvanced(!showAdvanced)}
            >
              {showAdvanced ? '▼' : '▶'} Дополнительные поля
            </button>
            {showAdvanced && (
              <div className="advanced-fields">
                <div className="form-group">
                  <label>Номер акта (оставьте пустым для автогенерации)</label>
                  <input
                    type="text"
                    value={actNumber}
                    onChange={e => setActNumber(e.target.value)}
                    placeholder="Например: 1, 2, ACT-001..."
                    title="Введите номер акта или оставьте пустым"
                  />
                </div>
                <div className="form-group">
                  <label>Примечания</label>
                  <textarea
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Дополнительные примечания к акту"
                    title="Введите примечания к акту"
                    className="compact-textarea"
                  />
                </div>
              </div>
            )}
          </div>

          {/* ===== Подтверждение ===== */}
          {showConfirm && selectedReceiver && (
            <div className="confirm-block">
              <div className="confirm-icon">!</div>
              <p className="confirm-text">
                Вы {actType === 'TRANSFER' ? 'передаете' : actType === 'RETURN' ? 'возвращаете' : actType === 'WRITE_OFF' ? 'списываете' : 'отправляете на ремонт'}{' '}
                <strong>{selectedEquipmentItems.length}</strong>{' '}
                {selectedEquipmentItems.length === 1 ? 'устройство' : selectedEquipmentItems.length < 5 ? 'устройства' : 'устройств'}{' '}
                сотруднику <strong>{selectedReceiver.lastName} {selectedReceiver.firstName}</strong>
              </p>
            </div>
          )}

          {/* ===== Кнопки ===== */}
          <div className="modal-actions-v2">
            <button
              type="button"
              className="btn-cancel"
              onClick={() => { if (showConfirm) setShowConfirm(false); else handleClose(); }}
              disabled={loading}
            >
              {showConfirm ? '← Назад' : 'Отмена'}
            </button>
            <button
              type="submit"
              className="btn-primary-act"
              disabled={loading || selectedEquipment.length === 0 || !receiverId}
            >
              {loading ? (
                <><span className="spinner" /> Создаем...</>
              ) : showConfirm ? (
                'Подтвердить'
              ) : (
                'Создать акт'
              )}
            </button>
          </div>
        </form>

        <EmployeeModal
          isOpen={showEmployeeModal}
          onClose={() => setShowEmployeeModal(false)}
          onSuccess={async () => {
            setShowEmployeeModal(false);
            await loadData();
          }}
        />

        <EquipmentModal
          isOpen={showEquipmentModal}
          onClose={() => setShowEquipmentModal(false)}
          onSuccess={async (newEquipmentId) => {
            setShowEquipmentModal(false);
            await loadData();
            if (newEquipmentId) {
              setSelectedEquipment(prev => {
                if (!prev.includes(newEquipmentId)) {
                  return [...prev, newEquipmentId];
                }
                return prev;
              });
              setEquipmentSearch('');
            }
          }}
        />
      </div>
    </div>
  );
};
