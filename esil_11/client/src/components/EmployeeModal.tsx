import { useState, useEffect, useCallback, useMemo } from 'react';
import { api, employeeAPI } from '../api/api';
import './Modal.css';
import './EmployeeModal.css';

interface EmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee?: any;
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
  'Отдел ЦИТ',
  'Бухгалтерия',
  'Ректорат',
  'Деканат',
  'Библиотека',
  'АХО',
  'ОТОиР',
];

const POSITIONS = [
  'Преподаватель',
  'Старший преподаватель',
  'Доцент',
  'Профессор',
  'Заведующий кафедрой',
  'Декан',
  'Инженер',
  'Лаборант',
  'Менеджер',
  'Бухгалтер',
  'Системный администратор',
  'Специалист',
  'Методист',
  'Секретарь',
];

// ===== Утилиты =====
function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  const d = digits.startsWith('8') ? '7' + digits.slice(1) : digits;
  if (d.length === 0) return '';
  if (d.length <= 1) return '+' + d;
  if (d.length <= 4) return `+${d[0]} (${d.slice(1)}`;
  if (d.length <= 7) return `+${d[0]} (${d.slice(1, 4)}) ${d.slice(4)}`;
  if (d.length <= 9) return `+${d[0]} (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  return `+${d[0]} (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9, 11)}`;
}

function validateEmail(email: string): boolean {
  if (!email) return true; // optional
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateIIN(iin: string): { valid: boolean; message: string } {
  if (!iin) return { valid: true, message: '' };
  const digits = iin.replace(/\D/g, '');
  if (digits.length > 0 && digits.length < 12) {
    return { valid: false, message: `ИИН должен содержать 12 цифр (сейчас ${digits.length})` };
  }
  if (digits.length === 12) return { valid: true, message: '' };
  return { valid: true, message: '' };
}

export const EmployeeModal = ({ isOpen, onClose, onSuccess, employee }: EmployeeModalProps) => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    middleName: '',
    position: '',
    department: '',
    phone: '',
    email: '',
    iin: '',
  });
  const [loading, setLoading] = useState(false);
  const [iinChecking, setIinChecking] = useState(false);
  const [iinDuplicate, setIinDuplicate] = useState<any>(null);
  const [success, setSuccess] = useState<{ name: string; id: string } | null>(null);
  const [showPositionDropdown, setShowPositionDropdown] = useState(false);
  const [showDeptDropdown, setShowDeptDropdown] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (employee) {
      setFormData({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        middleName: employee.middleName || '',
        position: employee.position || '',
        department: employee.department || '',
        phone: employee.phone || '',
        email: employee.email || '',
        iin: employee.iin || '',
      });
    } else {
      setFormData({
        firstName: '',
        lastName: '',
        middleName: '',
        position: '',
        department: '',
        phone: '',
        email: '',
        iin: '',
      });
    }
    setSuccess(null);
    setIinDuplicate(null);
    setTouched({});
  }, [employee, isOpen]);

  // ===== ИИН duplicate check =====
  useEffect(() => {
    const iin = formData.iin.replace(/\D/g, '');
    if (iin.length !== 12 || (employee && employee.iin === iin)) {
      setIinDuplicate(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIinChecking(true);
      try {
        const res = await employeeAPI.getAll({ search: iin, limit: '5' });
        const data = res.data?.data || res.data;
        const dup = data.find((e: any) => e.iin === iin && (!employee || e.id !== employee.id));
        setIinDuplicate(dup || null);
      } catch {
        setIinDuplicate(null);
      } finally {
        setIinChecking(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [formData.iin, employee]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'phone') {
      setFormData(prev => ({ ...prev, phone: formatPhone(value) }));
    } else if (name === 'iin') {
      const digits = value.replace(/\D/g, '').slice(0, 12);
      setFormData(prev => ({ ...prev, iin: digits }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  }, []);

  const handleBlur = useCallback((field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = { ...formData };
      if (!payload.email) delete (payload as any).email;
      if (!payload.iin) delete (payload as any).iin;

      let savedId = employee?.id;
      if (employee) {
        await api.put(`/employees/${employee.id}`, payload);
      } else {
        const res = await api.post('/employees', payload);
        savedId = res.data?.id;
      }

      if (!employee) {
        setSuccess({
          name: `${formData.lastName} ${formData.firstName}`,
          id: savedId,
        });
      } else {
        onSuccess();
        handleClose();
      }
    } catch (error: any) {
      console.error('Failed to save employee:', error);
      const msg = error.response?.data?.error || 'Ошибка при сохранении сотрудника';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFormData({
      firstName: '',
      lastName: '',
      middleName: '',
      position: '',
      department: '',
      phone: '',
      email: '',
      iin: '',
    });
    setSuccess(null);
    setIinDuplicate(null);
    setTouched({});
    onClose();
  };

  const handleSuccessAction = (action: 'list' | 'another') => {
    if (action === 'another') {
      setFormData({
        firstName: '',
        lastName: '',
        middleName: '',
        position: '',
        department: formData.department, // keep department
        phone: '',
        email: '',
        iin: '',
      });
      setSuccess(null);
      setTouched({});
    } else {
      onSuccess();
      handleClose();
    }
  };

  const iinValidation = useMemo(() => validateIIN(formData.iin), [formData.iin]);
  const emailValid = useMemo(() => validateEmail(formData.email), [formData.email]);

  const filteredPositions = useMemo(() => {
    if (!formData.position) return POSITIONS;
    return POSITIONS.filter(p => p.toLowerCase().includes(formData.position.toLowerCase()));
  }, [formData.position]);

  const filteredDepts = useMemo(() => {
    if (!formData.department) return DEPARTMENTS;
    return DEPARTMENTS.filter(d => d.toLowerCase().includes(formData.department.toLowerCase()));
  }, [formData.department]);

  if (!isOpen) return null;

  // ===== Success screen =====
  if (success) {
    return (
      <div className="modal-overlay" onClick={handleClose}>
        <div className="modal-content emp-modal" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Сотрудник добавлен</h2>
            <button className="close-button" onClick={handleClose}>×</button>
          </div>
          <div className="emp-success-screen">
            <div className="emp-success-icon">✓</div>
            <p className="emp-success-text">
              Сотрудник <strong>{success.name}</strong> успешно добавлен
            </p>
            <div className="emp-success-actions">
              <button
                type="button"
                className="emp-success-btn"
                onClick={() => handleSuccessAction('another')}
              >
                + Добавить ещё одного
              </button>
              <button
                type="button"
                className="emp-success-btn primary"
                onClick={() => handleSuccessAction('list')}
              >
                ← Вернуться к списку
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content emp-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{employee ? 'Редактировать сотрудника' : 'Добавить сотрудника'}</h2>
          <button className="close-button" onClick={handleClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* ===== Секция: Личные данные ===== */}
          <div className="emp-section">
            <div className="emp-section-title">Личные данные</div>
            <div className="emp-fio-group">
              <div className="form-group">
                <label htmlFor="lastName">Фамилия *</label>
                <input
                  id="lastName"
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  onBlur={() => handleBlur('lastName')}
                  required
                  placeholder="Иванов"
                />
              </div>
              <div className="form-group">
                <label htmlFor="firstName">Имя *</label>
                <input
                  id="firstName"
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  onBlur={() => handleBlur('firstName')}
                  required
                  placeholder="Иван"
                />
              </div>
              <div className="form-group">
                <label htmlFor="middleName">Отчество</label>
                <input
                  id="middleName"
                  type="text"
                  name="middleName"
                  value={formData.middleName}
                  onChange={handleChange}
                  placeholder="Иванович (необязательно)"
                />
              </div>
            </div>
          </div>

          {/* ===== Секция: Работа ===== */}
          <div className="emp-section">
            <div className="emp-section-title">Работа</div>

            <div className="emp-work-row">
              <div className="form-group emp-dropdown-wrapper">
                <label htmlFor="position">Должность *</label>
                <input
                  id="position"
                  type="text"
                  name="position"
                  value={formData.position}
                  onChange={handleChange}
                  onFocus={() => setShowPositionDropdown(true)}
                  onBlur={() => { handleBlur('position'); setTimeout(() => setShowPositionDropdown(false), 200); }}
                  required
                  placeholder="Выберите или введите..."
                  autoComplete="off"
                />
                {showPositionDropdown && filteredPositions.length > 0 && (
                  <div className="emp-dropdown-list">
                    {filteredPositions.map((p, i) => (
                      <div
                        key={i}
                        className="emp-dropdown-item"
                        onMouseDown={() => { setFormData(prev => ({ ...prev, position: p })); setShowPositionDropdown(false); }}
                      >
                        {p}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group emp-dropdown-wrapper">
                <label htmlFor="department">Отдел / Кафедра *</label>
                <input
                  id="department"
                  type="text"
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  onFocus={() => setShowDeptDropdown(true)}
                  onBlur={() => { handleBlur('department'); setTimeout(() => setShowDeptDropdown(false), 200); }}
                  required
                  placeholder="Выберите или введите..."
                  autoComplete="off"
                />
                {showDeptDropdown && filteredDepts.length > 0 && (
                  <div className="emp-dropdown-list">
                    {filteredDepts.map((d, i) => (
                      <div
                        key={i}
                        className="emp-dropdown-item"
                        onMouseDown={() => { setFormData(prev => ({ ...prev, department: d })); setShowDeptDropdown(false); }}
                      >
                        {d}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* ===== Секция: Контакты ===== */}
          <div className="emp-section">
            <div className="emp-section-title">Контакты</div>

            <div className="emp-contacts-row">
              <div className="form-group">
                <label htmlFor="phone">Телефон</label>
                <input
                  id="phone"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={() => handleBlur('phone')}
                  placeholder="+7 (___) ___-__-__"
                />
              </div>

              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="text"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  onBlur={() => handleBlur('email')}
                  placeholder="ivanov@university.kz (необязательно)"
                />
                {touched.email && formData.email && !emailValid && (
                  <span className="emp-field-error">! Некорректный формат email</span>
                )}
              </div>
            </div>
          </div>

          {/* ===== Секция: Идентификатор ===== */}
          <div className="emp-section">
            <div className="emp-section-title">Идентификатор</div>

            <div className="form-group">
              <label htmlFor="iin">ИИН</label>
              <input
                id="iin"
                type="text"
                name="iin"
                value={formData.iin}
                onChange={handleChange}
                onBlur={() => handleBlur('iin')}
                placeholder="123456789012 (12 цифр)"
                maxLength={12}
                inputMode="numeric"
              />
              {touched.iin && !iinValidation.valid && (
                <span className="emp-field-error">! {iinValidation.message}</span>
              )}
              {iinChecking && (
                <span className="emp-field-hint">... Проверяем...</span>
              )}
              {iinDuplicate && (
                <div className="emp-iin-duplicate">
                  ⚠ Сотрудник с таким ИИН уже существует: <strong>{iinDuplicate.lastName} {iinDuplicate.firstName}</strong> ({iinDuplicate.department})
                </div>
              )}
            </div>
          </div>

          {/* ===== Кнопки ===== */}
          <div className="emp-modal-actions">
            <button
              type="button"
              className="emp-btn-cancel"
              onClick={handleClose}
              disabled={loading}
            >
              Отмена
            </button>
            <button
              type="submit"
              className="emp-btn-submit"
              disabled={loading || !!iinDuplicate || !iinValidation.valid || (!!formData.email && !emailValid)}
            >
              {loading ? (
                <><span className="spinner" /> Сохраняем...</>
              ) : employee ? (
                'Сохранить изменения'
              ) : (
                'Сохранить сотрудника'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
