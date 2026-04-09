import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { equipmentAPI, employeeAPI, actAPI } from '../api/api';
import { useAuthStore } from '../store/authStore';
import { EquipmentModal } from '../components/EquipmentModal';
import { EmployeeModal } from '../components/EmployeeModal';
import { ActModal } from '../components/ActModal';
import './Dashboard.css';

/* ── Helpers ── */
const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Администратор',
  MANAGER: 'Менеджер',
  USER: 'Пользователь',
};

const TYPE_LABEL: Record<string, string> = {
  LAPTOP: 'Ноутбук', DESKTOP: 'ПК', PRINTER: 'Принтер', SCANNER: 'Сканер',
  PROJECTOR: 'Проектор', MONITOR: 'Монитор', PHONE: 'Телефон', TABLET: 'Планшет',
  ROUTER: 'Роутер', SERVER: 'Сервер', OTHER: 'Другое',
};

const TYPE_SHORT: Record<string, string> = {
  LAPTOP: 'LT', DESKTOP: 'PC', PRINTER: 'PR', SCANNER: 'SC',
  PROJECTOR: 'PJ', MONITOR: 'MN', PHONE: 'PH', TABLET: 'TB',
  ROUTER: 'RT', SERVER: 'SV', OTHER: '...',
};

const ACT_FEED_CLASS: Record<string, string> = {
  TRANSFER: 'transfer', RETURN: 'return', WRITE_OFF: 'write_off', REPAIR: 'repair',
};
const ACT_LABEL: Record<string, string> = {
  TRANSFER: 'Передача', RETURN: 'Возврат', WRITE_OFF: 'Списание', REPAIR: 'Ремонт',
};

function fmtDate(d: string) {
  const dt = new Date(d);
  const now = new Date();
  const diff = now.getTime() - dt.getTime();
  if (diff < 60_000) return 'только что';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} мин назад`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} ч назад`;
  if (diff < 172800_000) return 'вчера';
  return dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

/* ── Component ── */
export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const canAddEquipment = isAdmin || user?.permissions?.canAddEquipment;
  const canAddEmployee = isAdmin || user?.permissions?.canAddEmployee;
  const canCreateAct = isAdmin || (user?.permissions?.allowedActTypes && user.permissions.allowedActTypes.length > 0);

  const queryClient = useQueryClient();
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [showEquipModal, setShowEquipModal] = useState(false);
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [showActModal, setShowActModal] = useState(false);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['equipment'] });
    queryClient.invalidateQueries({ queryKey: ['employees-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['acts-dashboard'] });
  };

  /* --- Data --- */
  const { data: equipment = [] } = useQuery({
    queryKey: ['equipment'],
    queryFn: () => equipmentAPI.getAll().then((r) => r.data),
  });

  const { data: employeesData } = useQuery({
    queryKey: ['employees-dashboard'],
    queryFn: () => employeeAPI.getAll().then((r) => r.data),
  });

  const { data: actsRaw = [] } = useQuery({
    queryKey: ['acts-dashboard'],
    queryFn: () => actAPI.getAll().then((r) => r.data),
  });

  const employees: any[] = employeesData?.employees || employeesData || [];
  const acts: any[] = Array.isArray(actsRaw) ? actsRaw : [];

  /* --- KPI --- */
  const kpi = useMemo(() => {
    const eq = Array.isArray(equipment) ? equipment : [];
    return {
      total:     eq.length,
      available: eq.filter((e: any) => e.status === 'AVAILABLE').length,
      inUse:     eq.filter((e: any) => e.status === 'IN_USE').length,
      inRepair:  eq.filter((e: any) => e.status === 'IN_REPAIR').length,
      retired:   eq.filter((e: any) => e.status === 'RETIRED').length,
      lost:      eq.filter((e: any) => e.status === 'LOST').length,
      empActive: employeesData?.stats?.active ?? (Array.isArray(employees) ? employees.filter((e: any) => e.status !== 'DISMISSED').length : 0),
    };
  }, [equipment, employeesData, employees]);

  /* --- Alerts --- */
  const alerts = useMemo(() => {
    const eq = Array.isArray(equipment) ? equipment : [];
    const emps = Array.isArray(employees) ? employees : [];
    const items: { type: string; icon: string; text: string; count: number }[] = [];

    const noInv = eq.filter((e: any) => !e.inventoryNumber).length;
    if (noInv) items.push({ type: 'alert-danger', icon: '', text: 'Без инвентарного номера', count: noInv });

    if (kpi.inRepair) items.push({ type: 'alert-warning', icon: '', text: 'В ремонте', count: kpi.inRepair });
    if (kpi.lost) items.push({ type: 'alert-danger', icon: '', text: 'Утеряно', count: kpi.lost });

    const noEquipEmps = emps.filter((e: any) => e.status !== 'DISMISSED' && (!e.equipment || e.equipment.length === 0)).length;
    if (noEquipEmps) items.push({ type: 'alert-info', icon: '', text: 'Сотрудники без оборудования', count: noEquipEmps });

    return items;
  }, [equipment, employees, kpi]);

  /* --- Activity Feed (latest acts) --- */
  const activityFeed = useMemo(() => {
    return [...acts]
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);
  }, [acts]);

  /* --- Distribution --- */
  const distribution = useMemo(() => {
    const total = kpi.total || 1;
    return [
      { label: 'Доступно', value: kpi.available, pct: (kpi.available / total) * 100, bar: 'bar-green' },
      { label: 'Используется', value: kpi.inUse, pct: (kpi.inUse / total) * 100, bar: 'bar-blue' },
      { label: 'В ремонте', value: kpi.inRepair, pct: (kpi.inRepair / total) * 100, bar: 'bar-amber' },
      { label: 'Списано', value: kpi.retired, pct: (kpi.retired / total) * 100, bar: 'bar-gray' },
      { label: 'Утеряно', value: kpi.lost, pct: (kpi.lost / total) * 100, bar: 'bar-red' },
    ];
  }, [kpi]);

  /* --- Top Departments --- */
  const topDepartments = useMemo(() => {
    const emps = Array.isArray(employees) ? employees : [];
    const map: Record<string, number> = {};
    emps.forEach((emp: any) => {
      if (emp.status !== 'DISMISSED' && emp.department) {
        const eqs = emp.equipment?.length || 0;
        map[emp.department] = (map[emp.department] || 0) + eqs;
      }
    });
    return Object.entries(map)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));
  }, [employees]);

  /* --- Recently Added --- */
  const recentEquipment = useMemo(() => {
    const eq = Array.isArray(equipment) ? equipment : [];
    return [...eq]
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [equipment]);

  const recentEmployees = useMemo(() => {
    const emps = Array.isArray(employees) ? employees : [];
    return [...emps]
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [employees]);

  /* ── Render ── */
  return (
    <div className="dashboard">
      {/* --- Header --- */}
      <div className="dash-header">
        <h1>Панель управления</h1>
        {user && (
          <div className="dash-user-badge">
            {user.firstName} {user.lastName}
            <span className="role">{user.position || ROLE_LABEL[user.role] || user.role}</span>
          </div>
        )}
      </div>

      {/* --- KPI --- */}
      <div className="dash-kpi-row">
        <div className="dash-kpi kpi-green" onClick={() => navigate('/equipment')}>
          <div className="kpi-info">
            <span className="kpi-value">{kpi.total}</span>
            <span className="kpi-label">Всего техники</span>
          </div>
        </div>
        <div className="dash-kpi kpi-green" onClick={() => navigate('/equipment?status=AVAILABLE')}>
          <div className="kpi-info">
            <span className="kpi-value">{kpi.available}</span>
            <span className="kpi-label">Доступно</span>
          </div>
        </div>
        <div className="dash-kpi kpi-blue" onClick={() => navigate('/equipment?status=IN_USE')}>
          <div className="kpi-info">
            <span className="kpi-value">{kpi.inUse}</span>
            <span className="kpi-label">Используется</span>
          </div>
        </div>
        <div className="dash-kpi kpi-amber" onClick={() => navigate('/equipment?status=IN_REPAIR')}>
          <div className="kpi-info">
            <span className="kpi-value">{kpi.inRepair}</span>
            <span className="kpi-label">В ремонте</span>
          </div>
        </div>
        <div className="dash-kpi kpi-gray" onClick={() => navigate('/equipment?status=RETIRED')}>
          <div className="kpi-info">
            <span className="kpi-value">{kpi.retired}</span>
            <span className="kpi-label">Списано</span>
          </div>
        </div>
        <div className="dash-kpi kpi-purple" onClick={() => navigate('/employees')}>
          <div className="kpi-info">
            <span className="kpi-value">{kpi.empActive}</span>
            <span className="kpi-label">Сотрудников</span>
          </div>
        </div>
      </div>

      {/* --- Quick Actions --- */}
      <div className="dash-actions">
        {canAddEquipment && <button className="dash-action-btn" onClick={() => setShowEquipModal(true)}>+ Добавить технику</button>}
        {canAddEmployee && <button className="dash-action-btn" onClick={() => setShowEmpModal(true)}>+ Добавить сотрудника</button>}
        {canCreateAct && <button className="dash-action-btn" onClick={() => setShowActModal(true)}>+ Создать акт</button>}
        <button className="dash-action-btn" onClick={() => navigate('/equipment')}>Оборудование</button>
        {isAdmin && <button className="dash-action-btn" onClick={() => navigate('/backup')}>Бэкап</button>}
      </div>

      {/* --- Main Grid --- */}
      <div className="dash-grid">
        {/* Activity Feed */}
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Лента событий <span className="badge-count">{acts.length}</span></h3>
            <button className="dash-card-link" onClick={() => navigate('/acts')}>Все акты →</button>
          </div>
          <div className="dash-card-body">
            {activityFeed.length === 0 ? (
              <div className="dash-empty">
                Нет событий
              </div>
            ) : (
              activityFeed.map((act: any) => (
                <div className="feed-item" key={act.id}>
                  <div className={`feed-dot ${ACT_FEED_CLASS[act.type] || 'new'}`} />
                  <div className="feed-body">
                    <div className="feed-text">
                      <strong>{ACT_LABEL[act.type] || act.type}</strong>
                      {act.actNumber && ` №${act.actNumber}`}
                      {act.equipment && act.equipment.length > 0 && (
                        <> — {act.equipment.length} ед. техники</>
                      )}
                    </div>
                    <div className="feed-date">{fmtDate(act.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Alerts / Notifications */}
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>
              Уведомления
              {alerts.length > 0 && <span className="badge-count badge-warn">{alerts.length}</span>}
            </h3>
          </div>
          <div className="dash-card-body">
            {alerts.length === 0 ? (
              <div className="dash-empty">
                Проблем не обнаружено
              </div>
            ) : (
              alerts.map((a, i) => (
                <div className={`alert-item ${a.type}`} key={i}>
                  {a.text}
                  <span className="alert-count">{a.count}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Distribution Chart */}
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Распределение техники</h3>
          </div>
          <div className="dash-card-body">
            {distribution.map((d) => (
              <div className="dist-row" key={d.label}>
                <span className="dist-label">{d.label}</span>
                <div className="dist-bar-bg">
                  <div className={`dist-bar ${d.bar}`} style={{ width: `${Math.max(d.pct, d.value > 0 ? 3 : 0)}%` }} />
                </div>
                <span className="dist-value">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Departments */}
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Топ отделов</h3>
            <button className="dash-card-link" onClick={() => navigate('/employees')}>Все сотрудники →</button>
          </div>
          <div className="dash-card-body">
            {topDepartments.length === 0 ? (
              <div className="dash-empty">
                Нет данных
              </div>
            ) : (
              topDepartments.map((d) => (
                <div className="dept-row" key={d.name}>
                  <span className="dept-name">{d.name}</span>
                  <span className="dept-count">{d.count} ед.</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Added Equipment */}
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Новая техника</h3>
            <button className="dash-card-link" onClick={() => navigate('/equipment')}>Все →</button>
          </div>
          <div className="dash-card-body">
            {recentEquipment.length === 0 ? (
              <div className="dash-empty">
                Пока нет техники
              </div>
            ) : (
              recentEquipment.map((eq: any) => (
                <div className="recent-item" key={eq.id} onClick={() => navigate(`/equipment/${eq.id}`)}>
                  <span className="ri-icon">{TYPE_SHORT[eq.type] || '•'}</span>
                  <div className="ri-info">
                    <div className="ri-name">{eq.name}{eq.model ? ` ${eq.model}` : ''}</div>
                    <div className="ri-sub">{TYPE_LABEL[eq.type] || eq.type}{eq.inventoryNumber ? ` · ${eq.inventoryNumber}` : ''}</div>
                  </div>
                  <span className="ri-date">{fmtDate(eq.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Added Employees */}
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Новые сотрудники</h3>
            <button className="dash-card-link" onClick={() => navigate('/employees')}>Все →</button>
          </div>
          <div className="dash-card-body">
            {recentEmployees.length === 0 ? (
              <div className="dash-empty">
                Пока нет сотрудников
              </div>
            ) : (
              recentEmployees.map((emp: any) => (
                <div className="recent-item" key={emp.id} onClick={() => navigate(`/employees/${emp.id}/history`)}>
                  <span className="ri-icon">{(emp.firstName?.[0] || '') + (emp.lastName?.[0] || '')}</span>
                  <div className="ri-info">
                    <div className="ri-name">{emp.lastName} {emp.firstName}</div>
                    <div className="ri-sub">{emp.department || '—'}{emp.position ? ` · ${emp.position}` : ''}</div>
                  </div>
                  <span className="ri-date">{fmtDate(emp.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* --- Welcome (collapsible) --- */}
      <div className="dash-welcome">
        <div className="dash-welcome-header" onClick={() => setWelcomeOpen(!welcomeOpen)}>
          <h3>О системе</h3>
          <span className={`chevron ${welcomeOpen ? 'open' : ''}`}>▼</span>
        </div>
        {welcomeOpen && (
          <div className="dash-welcome-body">
            Система учёта оборудования университета. Управляйте техникой, ведите учёт сотрудников,
            создавайте акты передачи/возврата/списания, импортируйте и экспортируйте данные в Excel,
            генерируйте документы Word. Для вопросов используйте AI-ассистента.
          </div>
        )}
      </div>

      {/* --- Modals --- */}
      <EquipmentModal
        isOpen={showEquipModal}
        onClose={() => setShowEquipModal(false)}
        onSuccess={() => { setShowEquipModal(false); refreshAll(); }}
      />
      <EmployeeModal
        isOpen={showEmpModal}
        onClose={() => setShowEmpModal(false)}
        onSuccess={() => { setShowEmpModal(false); refreshAll(); }}
      />
      <ActModal
        isOpen={showActModal}
        onClose={() => setShowActModal(false)}
        onSuccess={() => { setShowActModal(false); refreshAll(); }}
      />
    </div>
  );
}
