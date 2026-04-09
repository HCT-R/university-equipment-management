import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { employeeAPI, importExportAPI } from '../api/api';
import { EmployeeModal } from '../components/EmployeeModal';
import { useAuthStore } from '../store/authStore';
import './Employees.css';

type StatusFilter = 'active' | 'dismissed' | 'all';
type RecentFilter = '' | '1' | '7' | '30';

const AVATAR_COLORS = ['#3b82f6','#22c55e','#f59e0b','#ef4444','#8b5cf6','#ec4899','#14b8a6','#f97316'];
function getAvatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function formatPhone(phone: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && (digits[0] === '7' || digits[0] === '8')) {
    return `+7 (${digits.slice(1,4)}) ${digits.slice(4,7)}-${digits.slice(7,9)}-${digits.slice(9)}`;
  }
  return phone;
}

export default function Employees() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const canAddEmployee = isAdmin || user?.permissions?.canAddEmployee;

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState(''); // Локальное состояние для input
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [recentFilter, setRecentFilter] = useState<RecentFilter>('');
  const [recentOpen, setRecentOpen] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const LIMIT = 25;

  // Action menu
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{top: number; left: number; openUp: boolean}>({top:0,left:0,openUp:false});
  const menuRef = useRef<HTMLDivElement>(null);

  // Dismiss modal
  const [dismissTarget, setDismissTarget] = useState<any>(null);
  const [dismissReason, setDismissReason] = useState('');
  const [dismissLoading, setDismissLoading] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<{id: number; type: 'success' | 'error'; message: string}[]>([]);

  const showToast = (type: 'success' | 'error', message: string) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  };

  // Build query params
  const queryParams = {
    status: statusFilter,
    page: String(page),
    limit: String(LIMIT),
    ...(searchQuery && { search: searchQuery }),
    ...(departmentFilter && { department: departmentFilter }),
    ...(positionFilter && { position: positionFilter }),
    ...(recentFilter && { recent: recentFilter }),
  };

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['employees', queryParams],
    queryFn: () => employeeAPI.getAll(queryParams).then(res => res.data),
  });

  const employees = data?.data || [];
  const pagination = data?.pagination || { page: 1, limit: LIMIT, total: 0, totalPages: 1 };
  const stats = data?.stats || { total: 0, active: 0, dismissed: 0, recentlyAdded: 0 };

  // Departments & positions from current data
  const departments = [...new Set(employees.map((e: any) => e.department).filter(Boolean))].sort() as string[];
  const positions = [...new Set(employees.map((e: any) => e.position).filter(Boolean))].sort() as string[];

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [searchQuery, departmentFilter, positionFilter, statusFilter, recentFilter]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 300); // Задержка 300ms

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close menu on outside click or scroll
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenuId(null);
      if (recentOpen) {
        const el = document.getElementById('recent-dropdown');
        if (el && !el.contains(e.target as Node)) setRecentOpen(false);
      }
    };
    const scrollHandler = () => { if (openMenuId) setOpenMenuId(null); };
    document.addEventListener('mousedown', handler);
    window.addEventListener('scroll', scrollHandler, true);
    return () => { document.removeEventListener('mousedown', handler); window.removeEventListener('scroll', scrollHandler, true); };
  }, [recentOpen, openMenuId]);

  const toggleMenu = (empId: string, e: React.MouseEvent) => {
    if (openMenuId === empId) { setOpenMenuId(null); return; }
    const btn = e.currentTarget as HTMLElement;
    const rect = btn.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 180;
    const desiredLeft = rect.right - 180;
    const left = Math.max(8, Math.min(desiredLeft, window.innerWidth - 188));
    setMenuPos({
      top: openUp ? rect.top : rect.bottom + 4,
      left,
      openUp,
    });
    setOpenMenuId(empId);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSearchInput(''); // Также сбрасываем локальный input
    setDepartmentFilter('');
    setPositionFilter('');
    setRecentFilter('');
  };

  const hasActiveFilters = searchInput || departmentFilter || positionFilter || recentFilter;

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
      showToast('success', 'Экспорт в Excel выполнен');
    } catch {
      showToast('error', 'Ошибка при экспорте');
    }
  };

  const handleDismiss = async () => {
    if (!dismissTarget) return;
    setDismissLoading(true);
    try {
      await employeeAPI.dismiss(dismissTarget.id, dismissReason);
      showToast('success', `${dismissTarget.lastName} ${dismissTarget.firstName} — уволен(а)`);
      setDismissTarget(null);
      setDismissReason('');
      refetch();
    } catch {
      showToast('error', 'Ошибка при увольнении');
    } finally {
      setDismissLoading(false);
    }
  };

  const handleRestore = async (emp: any) => {
    try {
      await employeeAPI.restore(emp.id);
      showToast('success', `${emp.lastName} ${emp.firstName} — восстановлен(а)`);
      refetch();
    } catch {
      showToast('error', 'Ошибка при восстановлении');
    }
  };

  const getRecentLabel = (v: RecentFilter) => {
    if (v === '1') return 'Сегодня';
    if (v === '7') return 'За 7 дней';
    if (v === '30') return 'За 30 дней';
    return 'Недавние';
  };

  // Pagination rendering
  const renderPagination = () => {
    const { page: p, totalPages, total } = pagination;
    if (totalPages <= 1) return null;
    const pages: number[] = [];
    const start = Math.max(1, p - 2);
    const end = Math.min(totalPages, p + 2);
    for (let i = start; i <= end; i++) pages.push(i);

    return (
      <div className="emp-pagination">
        <div className="emp-pagination-info">
          Показано <strong>{Math.min((p - 1) * LIMIT + 1, total)}–{Math.min(p * LIMIT, total)}</strong> из <strong>{total}</strong>
        </div>
        <div className="emp-pagination-buttons">
          <button className="emp-page-btn" disabled={p <= 1} onClick={() => setPage(p - 1)}>←</button>
          {start > 1 && <><button className="emp-page-btn" onClick={() => setPage(1)}>1</button><span>…</span></>}
          {pages.map(n => <button key={n} className={`emp-page-btn ${n === p ? 'active' : ''}`} onClick={() => setPage(n)}>{n}</button>)}
          {end < totalPages && <><span>…</span><button className="emp-page-btn" onClick={() => setPage(totalPages)}>{totalPages}</button></>}
          <button className="emp-page-btn" disabled={p >= totalPages} onClick={() => setPage(p + 1)}>→</button>
        </div>
      </div>
    );
  };

  if (isLoading && !data) return <div className="emp-loading"><span className="emp-spinner"></span> Загрузка...</div>;

  return (
    <div>
      {/* Toasts */}
      <div className="emp-toast-stack">
        {toasts.map(t => (
          <div key={t.id} className={`emp-toast emp-toast-${t.type}`}>
            <span>{t.type === 'success' ? '✓' : '✕'}</span>
            <span style={{flex: 1}}>{t.message}</span>
            <button className="emp-toast-close" onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}>×</button>
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="emp-page-header">
        <h1>Сотрудники</h1>
        <div className="emp-header-actions">
          {isAdmin && <button className="emp-btn-export" onClick={handleExport}>↓ Экспорт</button>}
          {canAddEmployee && <button className="emp-btn-add" onClick={() => setIsModalOpen(true)}>+ Добавить</button>}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="emp-kpi-grid">
        <div className="emp-kpi-card"><div className="emp-kpi-icon">#</div><div><div className="emp-kpi-number">{stats.total}</div><div className="emp-kpi-label">Всего</div></div></div>
        <div className="emp-kpi-card"><div className="emp-kpi-icon">●</div><div><div className="emp-kpi-number">{stats.active}</div><div className="emp-kpi-label">Активных</div></div></div>
        <div className="emp-kpi-card"><div className="emp-kpi-icon">●</div><div><div className="emp-kpi-number">{stats.dismissed}</div><div className="emp-kpi-label">Уволенных</div></div></div>
        <div className="emp-kpi-card"><div className="emp-kpi-icon">+</div><div><div className="emp-kpi-number">+{stats.recentlyAdded}</div><div className="emp-kpi-label">За 7 дней</div></div></div>
      </div>

      {/* Status Tabs */}
      <div className="emp-status-tabs">
        <button className={`emp-tab ${statusFilter === 'active' ? 'active' : ''}`} onClick={() => setStatusFilter('active')}>
          Активные <span className="emp-tab-count">{stats.active}</span>
        </button>
        <button className={`emp-tab ${statusFilter === 'dismissed' ? 'active' : ''}`} onClick={() => setStatusFilter('dismissed')}>
          Уволенные <span className="emp-tab-count">{stats.dismissed}</span>
        </button>
        <button className={`emp-tab ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
          Все <span className="emp-tab-count">{stats.total}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="emp-filter-bar">
        <input
          type="text"
          placeholder="Поиск по ФИО, ИИН, email, телефону..."
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          className="emp-search-input"
        />
        {departments.length > 0 && (
          <select value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)} className="emp-filter-select">
            <option value="">Подразделение</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        )}
        {positions.length > 0 && (
          <select value={positionFilter} onChange={e => setPositionFilter(e.target.value)} className="emp-filter-select">
            <option value="">Должность</option>
            {positions.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        )}

        {/* Recent dropdown */}
        <div className="emp-relative" id="recent-dropdown">
          <button className={`emp-recent-btn ${recentFilter ? 'active' : ''}`} onClick={() => setRecentOpen(!recentOpen)}>
            {getRecentLabel(recentFilter)} ▾
          </button>
          {recentOpen && (
            <div className="emp-recent-dropdown">
              {([['', 'Все'], ['1', 'Сегодня'], ['7', 'За 7 дней'], ['30', 'За 30 дней']] as [RecentFilter, string][]).map(([v, label]) => (
                <button key={v} className={`emp-recent-option ${recentFilter === v ? 'active' : ''}`}
                  onClick={() => { setRecentFilter(v); setRecentOpen(false); }}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {hasActiveFilters && <button className="emp-clear-btn" onClick={clearFilters}>✕ Сбросить</button>}
      </div>

      {/* Result count */}
      <div className="emp-filter-info">
        Найдено: <strong>{pagination.total}</strong> сотрудник(ов)
      </div>

      {/* Table */}
      <div className="emp-table-wrap desktop-only">
        <table className="emp-table">
          <thead>
            <tr>
              <th>ФИО</th>
              <th>Статус</th>
              <th>Должность</th>
              <th>Подразделение</th>
              <th>Телефон</th>
              <th>Email</th>
              <th>ИИН</th>
              <th>Техника</th>
              <th style={{ width: 50 }}></th>
            </tr>
          </thead>
          <tbody>
            {employees.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <div className="emp-empty">
                    <div className="emp-empty-icon">{hasActiveFilters ? '—' : '—'}</div>
                    <div className="emp-empty-title">{hasActiveFilters ? 'Ничего не найдено' : 'Нет сотрудников'}</div>
                    <div className="emp-empty-text">{hasActiveFilters ? 'Попробуйте изменить фильтры' : 'Добавьте первого сотрудника'}</div>
                  </div>
                </td>
              </tr>
            ) : (
              employees.map((emp: any) => {
                const initials = `${emp.firstName?.[0] || ''}${emp.lastName?.[0] || ''}`.toUpperCase();
                const isDismissed = emp.status === 'DISMISSED';
                const equipCount = emp.equipment?.length || 0;
                return (
                  <tr key={emp.id} className={isDismissed ? 'emp-row-dismissed' : ''}>
                    <td>
                      <div className="emp-name-cell">
                        <div className="emp-avatar" style={{ backgroundColor: getAvatarColor(emp.lastName + emp.firstName) }}>
                          {initials}
                        </div>
                        <div className="emp-name-text">
                          <div className="emp-fullname">{emp.lastName} {emp.firstName} {emp.middleName || ''}</div>
                          {isDismissed && emp.dismissedAt && (
                            <div className="emp-dismissed-info">
                              Уволен(а) {new Date(emp.dismissedAt).toLocaleDateString('ru-RU')}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`emp-status-badge ${isDismissed ? 'emp-status-dismissed' : 'emp-status-active'}`}>
                        {isDismissed ? '● Уволен' : '● Работает'}
                      </span>
                    </td>
                    <td>{emp.position}</td>
                    <td>{emp.department}</td>
                    <td><span className="emp-phone">{formatPhone(emp.phone) || <span className="emp-muted">—</span>}</span></td>
                    <td>{emp.email || <span className="emp-muted">—</span>}</td>
                    <td>{emp.iin || <span className="emp-muted">—</span>}</td>
                    <td>
                      {equipCount > 0 ? (
                        <span className="emp-equip-link" onClick={() => navigate(`/employees/${emp.id}/history`)}>
                          {equipCount} {equipCount === 1 ? 'устр.' : 'устр.'}
                        </span>
                      ) : (
                        <span className="emp-equip-zero">0</span>
                      )}
                    </td>
                    <td className="emp-actions-cell">
                      <button className="emp-menu-btn" onClick={(e) => toggleMenu(emp.id, e)}>⋮</button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {renderPagination()}
      </div>

      <div className="emp-mobile-list mobile-only">
        {employees.length === 0 ? (
          <div className="emp-empty emp-mobile-empty">
            <div className="emp-empty-icon">—</div>
            <div className="emp-empty-title">{hasActiveFilters ? 'Ничего не найдено' : 'Нет сотрудников'}</div>
            <div className="emp-empty-text">{hasActiveFilters ? 'Попробуйте изменить фильтры' : 'Добавьте первого сотрудника'}</div>
          </div>
        ) : (
          employees.map((emp: any) => {
            const initials = `${emp.firstName?.[0] || ''}${emp.lastName?.[0] || ''}`.toUpperCase();
            const isDismissed = emp.status === 'DISMISSED';
            const equipCount = emp.equipment?.length || 0;
            return (
              <article key={emp.id} className={`emp-mobile-card ${isDismissed ? 'emp-mobile-card-dismissed' : ''}`}>
                <div className="emp-mobile-head">
                  <div className="emp-name-cell">
                    <div className="emp-avatar" style={{ backgroundColor: getAvatarColor(emp.lastName + emp.firstName) }}>
                      {initials}
                    </div>
                    <div className="emp-name-text">
                      <div className="emp-fullname">{emp.lastName} {emp.firstName} {emp.middleName || ''}</div>
                      <div className="emp-mobile-sub">{emp.position || '—'} · {emp.department || '—'}</div>
                    </div>
                  </div>
                  <span className={`emp-status-badge ${isDismissed ? 'emp-status-dismissed' : 'emp-status-active'}`}>
                    {isDismissed ? '● Уволен' : '● Работает'}
                  </span>
                </div>

                <div className="emp-mobile-meta">
                  <div><strong>Телефон:</strong> {formatPhone(emp.phone) || '—'}</div>
                  <div><strong>Email:</strong> {emp.email || '—'}</div>
                  <div><strong>ИИН:</strong> {emp.iin || '—'}</div>
                  <div>
                    <strong>Техника:</strong>{' '}
                    {equipCount > 0 ? (
                      <span className="emp-equip-link" onClick={() => navigate(`/employees/${emp.id}/history`)}>
                        {equipCount} устр.
                      </span>
                    ) : (
                      <span className="emp-equip-zero">0</span>
                    )}
                  </div>
                </div>

                <div className="emp-mobile-actions">
                  <button className="emp-btn-export" onClick={() => navigate(`/employees/${emp.id}/history`)}>История</button>
                  {!isDismissed && (
                    <button
                      className="emp-btn-add"
                      onClick={() => { setEditingEmployee(emp); setIsModalOpen(true); }}
                    >
                      Редактировать
                    </button>
                  )}
                  {isDismissed ? (
                    <button className="emp-btn-export" onClick={() => handleRestore(emp)}>Восстановить</button>
                  ) : (
                    <button className="emp-clear-btn" onClick={() => setDismissTarget(emp)}>Уволить</button>
                  )}
                </div>
              </article>
            );
          })
        )}
        {renderPagination()}
      </div>

      {/* Fixed dropdown portal */}
      {openMenuId && (() => {
        const emp = employees.find((e: any) => e.id === openMenuId);
        if (!emp) return null;
        const isDismissed = emp.status === 'DISMISSED';
        return (
          <>
          <div className="emp-menu-backdrop" onClick={() => setOpenMenuId(null)} />
          <div ref={menuRef} className="emp-dropdown-fixed" style={{
            top: menuPos.openUp ? 'auto' : menuPos.top,
            bottom: menuPos.openUp ? (window.innerHeight - menuPos.top + 4) : 'auto',
            left: menuPos.left,
          }}>
            <button className="emp-dropdown-item" onClick={() => { navigate(`/employees/${emp.id}/history`); setOpenMenuId(null); }}>
              → История
            </button>
            {!isDismissed && (
              <button className="emp-dropdown-item" onClick={() => { setEditingEmployee(emp); setIsModalOpen(true); setOpenMenuId(null); }}>
                ✎ Редактировать
              </button>
            )}
            <div className="emp-dropdown-divider" />
            {isDismissed ? (
              <button className="emp-dropdown-item success" onClick={() => { handleRestore(emp); setOpenMenuId(null); }}>
                ↩ Восстановить
              </button>
            ) : (
              <button className="emp-dropdown-item danger" onClick={() => { setDismissTarget(emp); setOpenMenuId(null); }}>
                Уволить
              </button>
            )}
          </div>
          </>
        );
      })()}

      {/* Dismiss Modal */}
      {dismissTarget && (
        <div className="emp-dismiss-overlay" onClick={() => { setDismissTarget(null); setDismissReason(''); }}>
          <div className="emp-dismiss-modal" onClick={e => e.stopPropagation()}>
            <h3>Увольнение сотрудника</h3>
            <p>Вы уверены, что хотите уволить <strong>{dismissTarget.lastName} {dismissTarget.firstName}</strong>?<br />
            Всё оборудование будет откреплено.</p>
            <textarea
              placeholder="Причина увольнения (необязательно)..."
              value={dismissReason}
              onChange={e => setDismissReason(e.target.value)}
            />
            <div className="emp-dismiss-actions">
              <button className="emp-btn emp-btn-cancel" onClick={() => { setDismissTarget(null); setDismissReason(''); }}>Отмена</button>
              <button className="emp-btn emp-btn-dismiss" onClick={handleDismiss} disabled={dismissLoading}>
                {dismissLoading ? 'Увольнение...' : 'Уволить'}
              </button>
            </div>
          </div>
        </div>
      )}

      <EmployeeModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingEmployee(null); }}
        onSuccess={() => { refetch(); setEditingEmployee(null); }}
        employee={editingEmployee}
      />
    </div>
  );
}
