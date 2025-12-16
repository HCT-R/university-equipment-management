import { useState, useEffect } from 'react';
import { api } from '../api/api';
import './Modal.css';

interface EmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee?: any;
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
  }, [employee, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (employee) {
        await api.put(`/employees/${employee.id}`, formData);
      } else {
        await api.post('/employees', formData);
      }

      onSuccess();
      handleClose();
    } catch (error) {
      console.error('Failed to save employee:', error);
      alert('Ошибка при сохранении сотрудника');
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
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{employee ? 'Редактировать сотрудника' : 'Добавить сотрудника'}</h2>
          <button className="close-button" onClick={handleClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="lastName">Фамилия *</label>
            <input
              id="lastName"
              type="text"
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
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
              placeholder="Иванович"
            />
          </div>

          <div className="form-group">
            <label htmlFor="position">Должность *</label>
            <input
              id="position"
              type="text"
              name="position"
              value={formData.position}
              onChange={handleChange}
              required
              placeholder="Менеджер"
            />
          </div>

          <div className="form-group">
            <label htmlFor="department">Отдел/Кафедра *</label>
            <input
              id="department"
              type="text"
              name="department"
              value={formData.department}
              onChange={handleChange}
              required
              placeholder="Отдел ЦИТ"
            />
          </div>

          <div className="form-group">
            <label htmlFor="phone">Телефон</label>
            <input
              id="phone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+7 (777) 123-45-67"
            />
          </div>

          <div className="form-group">
            <label htmlFor="iin">ИИН</label>
            <input
              id="iin"
              type="text"
              name="iin"
              value={formData.iin}
              onChange={handleChange}
              placeholder="123456789012"
              maxLength={12}
              pattern="[0-9]{12}"
              title="ИИН должен состоять из 12 цифр"
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="ivanov@university.kz"
            />
          </div>

          <div className="modal-actions">
            <button type="button" onClick={handleClose} disabled={loading}>
              Отмена
            </button>
            <button type="submit" disabled={loading}>
              {loading ? 'Сохранение...' : employee ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
