import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { userAPI } from '../api/api';
import { useAuthStore } from '../store/authStore';
import './UserManagement.css';

interface UserData {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  role: string;
  position?: string | null;
  isActive: boolean;
  allowedActTypes: string[];
  allowedDepartments: string[];
  canAddEquipment: boolean;
  canAddEmployee: boolean;
  canEditActs: boolean;
  canDeleteActs: boolean;
  canExportActs: boolean;
  createdAt: string;
}

const DEPARTMENTS = [
  'Кафедра ИВТ', 'Кафедра МиМ', 'Кафедра ЕНД', 'Кафедра ООД',
  'Кафедра ФВиС', 'Кафедра ГД', 'Кафедра ЮД', 'Кафедра ИКТ',
  'Отдел информатизации', 'Бухгалтерия', 'Ректорат', 'Деканат',
  'Библиотека', 'АХО', 'ОТОиР',
];

const ACT_TYPES = [
  { value: 'TRANSFER', label: 'Передача' },
  { value: 'RETURN', label: 'Возврат' },
  { value: 'WRITE_OFF', label: 'Списание' },
  { value: 'REPAIR', label: 'Ремонт' },
];

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Администратор',
  MANAGER: 'Сотрудник ЦИТ',
  USER: 'Пользователь',
};

interface ModalState {
  open: boolean;
  mode: 'create' | 'edit' | 'permissions' | 'resetPassword';
  user?: UserData;
}

export default function UserManagement() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [modal, setModal] = useState<ModalState>({ open: false, mode: 'create' });
  const [search, setSearch] = useState('');

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => userAPI.getAll().then((r) => r.data),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (id: string) => userAPI.toggleActive(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
    onError: (err: any) => alert(err.response?.data?.error || 'Ошибка'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => userAPI.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
    onError: (err: any) => alert(err.response?.data?.error || 'Ошибка'),
  });

  const filteredUsers = useMemo(() => {
    if (!search.trim()) return users;
    const q = search.toLowerCase();
    return users.filter((u: UserData) =>
      u.email.toLowerCase().includes(q) ||
      u.firstName.toLowerCase().includes(q) ||
      u.lastName.toLowerCase().includes(q)
    );
  }, [users, search]);

  const stats = useMemo(() => ({
    total: users.length,
    admins: users.filter((u: UserData) => u.role === 'ADMIN').length,
    managers: users.filter((u: UserData) => u.role === 'MANAGER').length,
    active: users.filter((u: UserData) => u.isActive).length,
  }), [users]);

  const handleDelete = (user: UserData) => {
    if (user.id === currentUser?.id) {
      return alert('Нельзя удалить самого себя');
    }
    if (confirm(`Удалить учетную запись ${user.lastName} ${user.firstName} (${user.email})?`)) {
      deleteMutation.mutate(user.id);
    }
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Управление учетными записями</h1>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setModal({ open: true, mode: 'create' })}>
            + Создать учетную запись
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="um-stats">
        <div className="um-stat-card">
          <div className="um-stat-icon">#</div>
          <div>
            <div className="um-stat-number">{stats.total}</div>
            <div className="um-stat-label">Всего</div>
          </div>
        </div>
        <div className="um-stat-card">
          <div className="um-stat-icon">A</div>
          <div>
            <div className="um-stat-number">{stats.admins}</div>
            <div className="um-stat-label">Администраторы</div>
          </div>
        </div>
        <div className="um-stat-card">
          <div className="um-stat-icon">M</div>
          <div>
            <div className="um-stat-number">{stats.managers}</div>
            <div className="um-stat-label">Сотрудники ЦИТ</div>
          </div>
        </div>
        <div className="um-stat-card">
          <div className="um-stat-icon">+</div>
          <div>
            <div className="um-stat-number">{stats.active}</div>
            <div className="um-stat-label">Активных</div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Поиск по ФИО или email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: '9px 14px',
            border: '1px solid #d1d5db',
            borderRadius: 8,
            fontSize: 14,
            width: '100%',
            maxWidth: 400,
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="um-table-wrapper">
          <table className="um-table">
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Права доступа</th>
                <th>Дата создания</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user: UserData) => (
                <tr key={user.id}>
                  <td>
                    <div className="um-user-info">
                      <span className="um-user-name">
                        {user.lastName} {user.firstName} {user.middleName || ''}
                        {user.id === currentUser?.id && ' (вы)'}
                      </span>
                      <span className="um-user-email">{user.email}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`um-role-badge ${user.role.toLowerCase()}`}>
                      {ROLE_LABELS[user.role] || user.role}
                    </span>
                    {user.position && (
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{user.position}</div>
                    )}
                  </td>
                  <td>
                    <span className={`um-status-badge ${user.isActive ? 'active' : 'inactive'}`}>
                      <span className="um-status-dot" />
                      {user.isActive ? 'Активен' : 'Неактивен'}
                    </span>
                  </td>
                  <td>
                    {user.role === 'ADMIN' ? (
                      <span className="um-perm-tag flag">Полный доступ</span>
                    ) : user.role === 'MANAGER' ? (
                      <div className="um-perms-list">
                        {user.allowedActTypes.length > 0 ? (
                          user.allowedActTypes.map((t) => (
                            <span key={t} className="um-perm-tag act-type">
                              {ACT_TYPES.find((at) => at.value === t)?.label || t}
                            </span>
                          ))
                        ) : (
                          <span className="um-no-perms">Нет разрешений</span>
                        )}
                        {user.canAddEquipment && <span className="um-perm-tag flag">+Техн.</span>}
                        {user.canAddEmployee && <span className="um-perm-tag flag">+Сотр.</span>}
                        {user.canEditActs && <span className="um-perm-tag flag">Ред.</span>}
                        {user.canDeleteActs && <span className="um-perm-tag flag">Удал.</span>}
                        {user.canExportActs && <span className="um-perm-tag flag">Эксп.</span>}
                      </div>
                    ) : (
                      <span className="um-no-perms">—</span>
                    )}
                  </td>
                  <td>{new Date(user.createdAt).toLocaleDateString('ru-RU')}</td>
                  <td>
                    <div className="um-actions">
                      <button
                        className="um-action-btn"
                        onClick={() => setModal({ open: true, mode: 'edit', user })}
                        title="Редактировать"
                      >
                        Ред.
                      </button>
                      {user.role === 'MANAGER' && (
                        <button
                          className="um-action-btn"
                          onClick={() => setModal({ open: true, mode: 'permissions', user })}
                          title="Настроить права"
                        >
                          Права
                        </button>
                      )}
                      <button
                        className="um-action-btn"
                        onClick={() => setModal({ open: true, mode: 'resetPassword', user })}
                        title="Сбросить пароль"
                      >
                        Пароль
                      </button>
                      <button
                        className={`um-action-btn ${user.isActive ? 'toggle-active' : 'activate'}`}
                        onClick={() => toggleActiveMutation.mutate(user.id)}
                        title={user.isActive ? 'Деактивировать' : 'Активировать'}
                      >
                        {user.isActive ? 'Откл.' : 'Вкл.'}
                      </button>
                      <button
                        className="um-action-btn danger"
                        onClick={() => handleDelete(user)}
                        title="Удалить"
                      >
                        Удал.
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredUsers.length === 0 && (
            <div className="um-empty">
              <h3>Учетные записи не найдены</h3>
              <p>{search ? 'Попробуйте изменить параметры поиска' : 'Создайте первую учетную запись'}</p>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {modal.open && modal.mode === 'create' && (
        <CreateUserModal onClose={() => setModal({ open: false, mode: 'create' })} />
      )}
      {modal.open && modal.mode === 'edit' && modal.user && (
        <EditUserModal user={modal.user} onClose={() => setModal({ open: false, mode: 'create' })} />
      )}
      {modal.open && modal.mode === 'permissions' && modal.user && (
        <PermissionsModal user={modal.user} onClose={() => setModal({ open: false, mode: 'create' })} />
      )}
      {modal.open && modal.mode === 'resetPassword' && modal.user && (
        <ResetPasswordModal user={modal.user} onClose={() => setModal({ open: false, mode: 'create' })} />
      )}
    </div>
  );
}

// ============ Create User Modal ============
function CreateUserModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    middleName: '',
    role: 'MANAGER' as string,
    position: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await userAPI.create(form);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка при создании');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="um-modal-overlay" onClick={onClose}>
      <div className="um-modal" onClick={(e) => e.stopPropagation()}>
        <div className="um-modal-header">
          <h2>Создать учетную запись</h2>
          <button className="um-modal-close" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="um-modal-body">
            {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
            <div className="um-form-row">
              <div className="form-group">
                <label>Фамилия *</label>
                <input type="text" required value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Имя *</label>
                <input type="text" required value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Отчество</label>
              <input type="text" value={form.middleName}
                onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                placeholder="Отчество (при наличии)" />
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input type="email" required value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Пароль *</label>
              <input type="password" required minLength={6} value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="um-form-row">
              <div className="form-group">
                <label>Роль *</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="MANAGER">Сотрудник ЦИТ (MANAGER)</option>
                  <option value="ADMIN">Администратор (ADMIN)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Должность</label>
                <input type="text" value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  placeholder="Например: Инженер, Сис. администратор" />
              </div>
            </div>
          </div>
          <div className="um-modal-footer">
            <button type="button" className="um-btn-cancel" onClick={onClose}>Отмена</button>
            <button type="submit" className="um-btn-save" disabled={loading}>
              {loading ? 'Создание...' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============ Edit User Modal ============
function EditUserModal({ user, onClose }: { user: UserData; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    middleName: user.middleName || '',
    role: user.role,
    position: user.position || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await userAPI.update(user.id, form);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка при обновлении');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="um-modal-overlay" onClick={onClose}>
      <div className="um-modal" onClick={(e) => e.stopPropagation()}>
        <div className="um-modal-header">
          <h2>Редактировать: {user.lastName} {user.firstName}</h2>
          <button className="um-modal-close" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="um-modal-body">
            {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
            <div className="um-form-row">
              <div className="form-group">
                <label>Фамилия *</label>
                <input type="text" required value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Имя *</label>
                <input type="text" required value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Отчество</label>
              <input type="text" value={form.middleName}
                onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                placeholder="Отчество (при наличии)" />
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input type="email" required value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="um-form-row">
              <div className="form-group">
                <label>Роль *</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="MANAGER">Сотрудник ЦИТ (MANAGER)</option>
                  <option value="ADMIN">Администратор (ADMIN)</option>
                  <option value="USER">Пользователь (USER)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Должность</label>
                <input type="text" value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  placeholder="Например: Инженер, Сис. администратор" />
              </div>
            </div>
          </div>
          <div className="um-modal-footer">
            <button type="button" className="um-btn-cancel" onClick={onClose}>Отмена</button>
            <button type="submit" className="um-btn-save" disabled={loading}>
              {loading ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============ Permissions Modal ============
function PermissionsModal({ user, onClose }: { user: UserData; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [allowedActTypes, setAllowedActTypes] = useState<string[]>(user.allowedActTypes || []);
  const [allowedDepartments, setAllowedDepartments] = useState<string[]>(user.allowedDepartments || []);
  const [canAddEquipment, setCanAddEquipment] = useState(user.canAddEquipment);
  const [canAddEmployee, setCanAddEmployee] = useState(user.canAddEmployee);
  const [canEditActs, setCanEditActs] = useState(user.canEditActs);
  const [canDeleteActs, setCanDeleteActs] = useState(user.canDeleteActs);
  const [canExportActs, setCanExportActs] = useState(user.canExportActs);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleActType = (type: string) => {
    setAllowedActTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const toggleDepartment = (dept: string) => {
    setAllowedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await userAPI.update(user.id, {
        allowedActTypes,
        allowedDepartments,
        canAddEquipment,
        canAddEmployee,
        canEditActs,
        canDeleteActs,
        canExportActs,
      });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка при сохранении');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="um-modal-overlay" onClick={onClose}>
      <div className="um-modal" onClick={(e) => e.stopPropagation()}>
        <div className="um-modal-header">
          <h2>Права доступа: {user.lastName} {user.firstName}</h2>
          <button className="um-modal-close" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="um-modal-body">
            {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}

            <div className="um-section-title">Разрешенные типы актов</div>
            <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 8px' }}>
              Если ничего не выбрано — создание актов запрещено
            </p>
            <div className="um-checkbox-grid">
              {ACT_TYPES.map((at) => (
                <label key={at.value} className={`um-checkbox-item ${allowedActTypes.includes(at.value) ? 'checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={allowedActTypes.includes(at.value)}
                    onChange={() => toggleActType(at.value)}
                  />
                  {at.label}
                </label>
              ))}
            </div>

            <div className="um-section-title">Разрешенные подразделения</div>
            <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 8px' }}>
              Если ничего не выбрано — доступны все подразделения
            </p>
            <div className="um-checkbox-grid">
              {DEPARTMENTS.map((dept) => (
                <label key={dept} className={`um-checkbox-item ${allowedDepartments.includes(dept) ? 'checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={allowedDepartments.includes(dept)}
                    onChange={() => toggleDepartment(dept)}
                  />
                  {dept}
                </label>
              ))}
            </div>

            <div className="um-section-title">Управление данными</div>
            <div className="um-flags-row">
              <label className="um-flag-label">
                <input type="checkbox" checked={canAddEquipment} onChange={(e) => setCanAddEquipment(e.target.checked)} />
                Добавление техники
              </label>
              <label className="um-flag-label">
                <input type="checkbox" checked={canAddEmployee} onChange={(e) => setCanAddEmployee(e.target.checked)} />
                Добавление сотрудников
              </label>
            </div>

            <div className="um-section-title">Работа с актами</div>
            <div className="um-flags-row">
              <label className="um-flag-label">
                <input type="checkbox" checked={canEditActs} onChange={(e) => setCanEditActs(e.target.checked)} />
                Редактирование актов
              </label>
              <label className="um-flag-label">
                <input type="checkbox" checked={canDeleteActs} onChange={(e) => setCanDeleteActs(e.target.checked)} />
                Удаление актов
              </label>
              <label className="um-flag-label">
                <input type="checkbox" checked={canExportActs} onChange={(e) => setCanExportActs(e.target.checked)} />
                Экспорт в PDF
              </label>
            </div>
          </div>
          <div className="um-modal-footer">
            <button type="button" className="um-btn-cancel" onClick={onClose}>Отмена</button>
            <button type="submit" className="um-btn-save" disabled={loading}>
              {loading ? 'Сохранение...' : 'Сохранить права'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============ Reset Password Modal ============
function ResetPasswordModal({ user, onClose }: { user: UserData; onClose: () => void }) {
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await userAPI.resetPassword(user.id, newPassword);
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка при сбросе пароля');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="um-modal-overlay" onClick={onClose}>
      <div className="um-modal" onClick={(e) => e.stopPropagation()}>
        <div className="um-modal-header">
          <h2>Сброс пароля: {user.lastName} {user.firstName}</h2>
          <button className="um-modal-close" onClick={onClose}>&times;</button>
        </div>
        {success ? (
          <div className="um-modal-body">
            <p style={{ color: '#16a34a', fontWeight: 600 }}>Пароль успешно сброшен!</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="um-modal-body">
              {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
              <div className="form-group">
                <label>Новый пароль *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                />
              </div>
            </div>
            <div className="um-modal-footer">
              <button type="button" className="um-btn-cancel" onClick={onClose}>Отмена</button>
              <button type="submit" className="um-btn-save" disabled={loading}>
                {loading ? 'Сброс...' : 'Сбросить пароль'}
              </button>
            </div>
          </form>
        )}
        {success && (
          <div className="um-modal-footer">
            <button className="um-btn-save" onClick={onClose}>Закрыть</button>
          </div>
        )}
      </div>
    </div>
  );
}
