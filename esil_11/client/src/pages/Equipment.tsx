import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { equipmentAPI, employeeAPI, importExportAPI, actAPI } from '../api/api';
import { EquipmentModal } from '../components/EquipmentModal';
import { useAuthStore } from '../store/authStore';
import './Equipment.css';

/* ═══════════════════════════════════════
   Константы
   ═══════════════════════════════════════ */
const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  AVAILABLE:  { label: 'Доступно',        cls: 'eq-status-available' },
  IN_USE:     { label: 'В использовании', cls: 'eq-status-in_use' },
  IN_REPAIR:  { label: 'В ремонте',       cls: 'eq-status-in_repair' },
  RETIRED:    { label: 'Списано',          cls: 'eq-status-retired' },
  LOST:       { label: 'Утеряно',          cls: 'eq-status-lost' },
};

const TYPE_MAP: Record<string, string> = {
  LAPTOP: 'Ноутбук', DESKTOP: 'ПК', MONITOR: 'Монитор', PRINTER: 'Принтер',
  SCANNER: 'Сканер', PROJECTOR: 'Проектор', SERVER: 'Сервер', ROUTER: 'Роутер',
  SWITCH: 'Коммутатор', UPS: 'ИБП', OTHER: 'Другое',
};

const PAGE_SIZES = [25, 50, 100];

type SortKey = 'inventoryNumber' | 'name' | 'type' | 'status' | 'assignedTo' | 'createdAt';
type SortDir = 'asc' | 'desc';

/* ═══════════════════════════════════════
   Transfer Modal  (быстрая передача)
   ═══════════════════════════════════════ */
function TransferModal({ equipItem, onClose, onSuccess }: {
  equipItem: any;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [employeeId, setEmployeeId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
  const [empSearchInput, setEmpSearchInput] = useState(''); // Локальное состояние для input

  const { data: employees } = useQuery({
    queryKey: ['employees'],
    queryFn: () => employeeAPI.getAll({ status: 'active', limit: '1000' }).then(r => r.data?.data || r.data),
  });

  // Debounce employee search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setEmpSearch(empSearchInput);
    }, 300);

    return () => clearTimeout(timer);
  }, [empSearchInput]);

  const filtered = useMemo(() => {
    if (!employees) return [];
    const active = employees.filter((e: any) => e.status !== 'DISMISSED');
    if (!empSearch) return active;
    const q = empSearch.toLowerCase();
    return active.filter((e: any) =>
      `${e.firstName} ${e.lastName} ${e.middleName || ''}`.toLowerCase().includes(q) ||
      e.department?.toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  const handleTransfer = async () => {
    if (!employeeId) return;
    setLoading(true);
    try {
      await equipmentAPI.assign(equipItem.id, employeeId);
      const emp = employees?.find((e: any) => e.id === employeeId);
      await actAPI.create({
        actType: 'TRANSFER',
        actDate: new Date().toISOString(),
        receiverId: employeeId,
        equipmentIds: [equipItem.id],
        transferFrom: equipItem.assignedTo
          ? `${equipItem.assignedTo.firstName} ${equipItem.assignedTo.lastName}`
          : 'Склад',
        notes: notes || `Передача ${equipItem.name} → ${emp?.firstName} ${emp?.lastName}`,
      });
      onSuccess();
      onClose();
    } catch {
      alert('Ошибка при передаче оборудования');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="transfer-modal-overlay" onClick={onClose}>
      <div className="transfer-modal" onClick={e => e.stopPropagation()}>
        <h3>Передать оборудование</h3>
        <div className="transfer-equip-name">{equipItem.name} — {equipItem.inventoryNumber}</div>

        <div className="form-group">
          <label>Кому передать</label>
          <input
            placeholder="Поиск сотрудника..."
            value={empSearchInput}
            onChange={e => setEmpSearchInput(e.target.value)}
          />
          <select
            value={employeeId}
            onChange={e => setEmployeeId(e.target.value)}
            className="transfer-employee-select"
            title="Выберите сотрудника"
          >
            <option value="">— Выберите сотрудника —</option>
            {filtered.map((e: any) => (
              <option key={e.id} value={e.id}>
                {e.lastName} {e.firstName} — {e.department}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Примечание</label>
          <input
            placeholder="Необязательно"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
        </div>

        <div className="transfer-modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={loading}>Отмена</button>
          <button className="btn btn-primary" onClick={handleTransfer} disabled={!employeeId || loading}>
            {loading ? 'Передача...' : 'Передать'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ═══════════════════════════════════════
   Equipment Page
   ═══════════════════════════════════════ */
export default function Equipment() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const canAddEquipment = isAdmin || user?.permissions?.canAddEquipment;

  /* --- Modal states --- */
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<any>(null);
  const [transferItem, setTransferItem] = useState<any>(null);

  /* --- Filters --- */
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState(''); // Локальное состояние для input
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [recentOnly, setRecentOnly] = useState(false);

  /* --- Sort --- */
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  /* --- Pagination --- */
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  /* --- Bulk --- */
  const [selected, setSelected] = useState<Set<string>>(new Set());

  /* --- Action menu --- */
  const [menuId, setMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  /* --- Data --- */
  const { data: equipment, isLoading } = useQuery({
    queryKey: ['equipment'],
    queryFn: () => equipmentAPI.getAll().then(r => r.data),
  });

  /* Close action menu on outside click / scroll */
  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    document.addEventListener('click', close);
    document.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [menuId]);

  /* --- KPI --- */
  const kpi = useMemo(() => {
    if (!equipment) return { total: 0, available: 0, inUse: 0, inRepair: 0, retired: 0, lost: 0 };
    return {
      total: equipment.length,
      available: equipment.filter((e: any) => e.status === 'AVAILABLE').length,
      inUse: equipment.filter((e: any) => e.status === 'IN_USE').length,
      inRepair: equipment.filter((e: any) => e.status === 'IN_REPAIR').length,
      retired: equipment.filter((e: any) => e.status === 'RETIRED').length,
      lost: equipment.filter((e: any) => e.status === 'LOST').length,
    };
  }, [equipment]);

  /* --- Filter + sort + paginate pipeline --- */
  const filtered = useMemo(() => {
    if (!equipment) return [];
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    return equipment.filter((item: any) => {
      const q = searchQuery.toLowerCase();
      const matchSearch = !searchQuery ||
        item.name?.toLowerCase().includes(q) ||
        item.inventoryNumber?.toLowerCase().includes(q) ||
        item.serialNumber?.toLowerCase().includes(q) ||
        item.model?.toLowerCase().includes(q) ||
        item.manufacturer?.toLowerCase().includes(q) ||
        (item.assignedTo && `${item.assignedTo.firstName} ${item.assignedTo.lastName}`.toLowerCase().includes(q));
      const matchStatus = !statusFilter || item.status === statusFilter;
      const matchType = !typeFilter || item.type === typeFilter;
      const matchRecent = !recentOnly || new Date(item.createdAt).getTime() > weekAgo;
      return matchSearch && matchStatus && matchType && matchRecent;
    });
  }, [equipment, searchQuery, statusFilter, typeFilter, recentOnly]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a: any, b: any) => {
      let va: any, vb: any;
      switch (sortKey) {
        case 'inventoryNumber': va = a.inventoryNumber || ''; vb = b.inventoryNumber || ''; break;
        case 'name': va = a.name || ''; vb = b.name || ''; break;
        case 'type': va = TYPE_MAP[a.type] || a.type; vb = TYPE_MAP[b.type] || b.type; break;
        case 'status': va = STATUS_MAP[a.status]?.label || a.status; vb = STATUS_MAP[b.status]?.label || b.status; break;
        case 'assignedTo':
          va = a.assignedTo ? `${a.assignedTo.lastName} ${a.assignedTo.firstName}` : '';
          vb = b.assignedTo ? `${b.assignedTo.lastName} ${b.assignedTo.firstName}` : '';
          break;
        case 'createdAt': va = new Date(a.createdAt).getTime(); vb = new Date(b.createdAt).getTime(); break;
        default: va = ''; vb = '';
      }
      if (typeof va === 'string') { va = va.toLowerCase(); vb = (vb as string).toLowerCase(); }
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, safePage, pageSize]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [searchQuery, statusFilter, typeFilter, recentOnly, pageSize]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 300); // Задержка 300ms

    return () => clearTimeout(timer);
  }, [searchInput]);

  /* --- Helpers --- */
  const toggleSort = useCallback((key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  }, [sortKey]);

  const getLastLocation = (item: any) => {
    if (!item.history || item.history.length === 0) return null;
    for (const h of item.history) {
      if (h.toLocation) return h.toLocation;
    }
    return null;
  };

  const openMenu = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement;
    const rect = btn.getBoundingClientRect();
    let top = rect.bottom + 4;
    let left = rect.right - 210;
    if (left < 8) left = 8;
    if (top + 280 > window.innerHeight) top = rect.top - 280;
    setMenuPos({ top, left });
    setMenuId(prev => prev === id ? null : id);
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selected.size === paginated.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(paginated.map((i: any) => i.id)));
    }
  }, [paginated, selected.size]);

  const handleArchive = async (item: any) => {
    if (!confirm(`Списать оборудование «${item.name}» (${item.inventoryNumber})?`)) return;
    try {
      await equipmentAPI.update(item.id, { status: 'RETIRED', assignedToId: null });
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
    } catch { alert('Ошибка при списании'); }
  };

  const handleDelete = async (item: any) => {
    if (!confirm(`УДАЛИТЬ оборудование «${item.name}» (${item.inventoryNumber})?\nЭто действие необратимо!`)) return;
    try {
      await equipmentAPI.delete(item.id);
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
    } catch { alert('Ошибка при удалении'); }
  };

  const handleBulkArchive = async () => {
    if (!confirm(`Списать ${selected.size} ед. оборудования?`)) return;
    try {
      await Promise.all(
        Array.from(selected).map(id => equipmentAPI.update(id, { status: 'RETIRED', assignedToId: null }))
      );
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      setSelected(new Set());
    } catch { alert('Ошибка при массовом списании'); }
  };

  const handleBulkExport = async () => {
    try {
      const response = await importExportAPI.exportEquipment();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'equipment.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch { alert('Ошибка экспорта'); }
  };

  const handleExport = async () => {
    try {
      const response = await importExportAPI.exportEquipment();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'equipment.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch { alert('Ошибка при экспорте'); }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importExportAPI.importEquipment(file);
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      alert('Импорт выполнен успешно');
    } catch { alert('Ошибка при импорте'); }
  };

  /* --- Sort header helper --- */
  const SortTh = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <th className={className} onClick={() => toggleSort(k)}>
      {children}
      <span className={`sort-arrow ${sortKey === k ? 'active' : ''}`}>
        {sortKey === k ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
      </span>
    </th>
  );

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      {/* ========== HEADER ========== */}
      <div className="page-header">
        <h1>Оборудование</h1>
        <div className="page-actions">
          {isAdmin && <button className="btn btn-secondary" onClick={handleExport}>↓ Экспорт</button>}
          {isAdmin && (
            <label className="btn btn-secondary import-label">
              ↑ Импорт
              <input type="file" accept=".xlsx,.xls" onChange={handleImport} className="import-input" />
            </label>
          )}
          {canAddEquipment && (
            <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
              + Добавить
            </button>
          )}
        </div>
      </div>

      {/* ========== KPI ========== */}
      <div className="eq-kpi-row">
        {[
          { key: '', icon: '#', label: 'Всего', value: kpi.total },
          { key: 'AVAILABLE', icon: '●', label: 'Доступно', value: kpi.available },
          { key: 'IN_USE', icon: '●', label: 'В использовании', value: kpi.inUse },
          { key: 'IN_REPAIR', icon: '●', label: 'В ремонте', value: kpi.inRepair },
          { key: 'RETIRED', icon: '●', label: 'Списано', value: kpi.retired },
          ...(kpi.lost > 0 ? [{ key: 'LOST', icon: '●', label: 'Утеряно', value: kpi.lost }] : []),
        ].map(k => (
          <div
            key={k.key}
            className={`eq-kpi-card ${statusFilter === k.key ? 'active' : ''}`}
            onClick={() => setStatusFilter(prev => prev === k.key ? '' : k.key)}
          >
            <span className="eq-kpi-icon">{k.icon}</span>
            <div className="eq-kpi-info">
              <span className="eq-kpi-value">{k.value}</span>
              <span className="eq-kpi-label">{k.label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ========== TOOLBAR ========== */}
      <div className="eq-toolbar">
        <div className="eq-search-wrap">
          <span className="eq-search-icon">⌕</span>
          <input
            className="eq-search"
            type="text"
            placeholder="Поиск по названию, инв. номеру, серийному номеру, сотруднику..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
        </div>
        <div
          className={`eq-recent-toggle ${recentOnly ? 'active' : ''}`}
          onClick={() => setRecentOnly(r => !r)}
        >
          Недавние (7д)
        </div>
      </div>

      {/* ========== STATUS CHIPS ========== */}
      <div className="eq-chips">
        {[
          { key: '', label: 'Все', count: kpi.total },
          { key: 'AVAILABLE', label: 'Доступно', count: kpi.available },
          { key: 'IN_USE', label: 'В использовании', count: kpi.inUse },
          { key: 'IN_REPAIR', label: 'В ремонте', count: kpi.inRepair },
          { key: 'RETIRED', label: 'Списано', count: kpi.retired },
          ...(kpi.lost > 0 ? [{ key: 'LOST', label: 'Утеряно', count: kpi.lost }] : []),
        ].map(c => (
          <div
            key={c.key}
            className={`eq-chip ${statusFilter === c.key ? 'active' : ''}`}
            onClick={() => setStatusFilter(prev => prev === c.key ? '' : c.key)}
          >
            {c.label} <span className="chip-count">{c.count}</span>
          </div>
        ))}
      </div>

      {/* ========== TYPE CHIPS ========== */}
      <div className="eq-chips eq-type-chips">
        {Object.entries(TYPE_MAP).map(([code, label]) => {
          const cnt = equipment?.filter((e: any) => e.type === code).length || 0;
          if (cnt === 0) return null;
          return (
            <div
              key={code}
              className={`eq-chip ${typeFilter === code ? 'active' : ''}`}
              onClick={() => setTypeFilter(prev => prev === code ? '' : code)}
            >
              {label} <span className="chip-count">{cnt}</span>
            </div>
          );
        })}
      </div>

      {/* ========== BULK BAR ========== */}
      {selected.size > 0 && (
        <div className="eq-bulk-bar">
          <span className="bulk-count">Выбрано: {selected.size}</span>
          <button className="btn-bulk" onClick={handleBulkExport}>↓ Экспорт</button>
          <button className="btn-bulk" onClick={handleBulkArchive}>Списать</button>
          <button className="btn-bulk-cancel" onClick={() => setSelected(new Set())}>✕ Снять выбор</button>
        </div>
      )}

      {/* ========== TABLE ========== */}
      <div className="eq-table-wrapper desktop-only">
        <div className="eq-table-scroll">
          <table className="eq-table">
            <thead>
              <tr>
                <th className="col-check no-sort">
                  <input
                    type="checkbox"
                    checked={paginated.length > 0 && selected.size === paginated.length}
                    onChange={toggleSelectAll}
                    title="Выбрать все"
                  />
                </th>
                <SortTh k="inventoryNumber" className="col-inv">Инв. №</SortTh>
                <SortTh k="name" className="col-name">Оборудование</SortTh>
                <SortTh k="type" className="col-type">Тип</SortTh>
                <SortTh k="status" className="col-status">Статус</SortTh>
                <SortTh k="assignedTo" className="col-employee">Закреплён за</SortTh>
                <th className="col-location no-sort">Местоположение</th>
                <th className="col-actions no-sort"></th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="eq-empty">
                      <div className="eq-empty-icon">—</div>
                      <div className="eq-empty-text">
                        {searchInput || statusFilter || typeFilter || recentOnly
                          ? 'Ничего не найдено по заданным фильтрам'
                          : 'Нет оборудования'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((item: any) => {
                  const st = STATUS_MAP[item.status] || { label: item.status, cls: '' };
                  const loc = getLastLocation(item);
                  return (
                    <tr key={item.id}>
                      {/* Checkbox */}
                      <td className="col-check">
                        <input
                          type="checkbox"
                          checked={selected.has(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          title={`Выбрать ${item.name}`}
                        />
                      </td>

                      {/* Inv # */}
                      <td className="col-inv">
                        <span className="eq-inv-num">{item.inventoryNumber}</span>
                      </td>

                      {/* Name + model */}
                      <td className="col-name">
                        <div className="eq-name-cell">
                          <a
                            className="eq-name-link"
                            onClick={(e) => { e.preventDefault(); navigate(`/equipment/${item.id}`); }}
                            href="#"
                          >
                            {item.name}
                          </a>
                          {item.model && <span className="eq-name-model">{item.model}</span>}
                        </div>
                      </td>

                      {/* Type */}
                      <td className="col-type">
                        <span className="eq-type-tag">{TYPE_MAP[item.type] || item.type}</span>
                      </td>

                      {/* Status badge */}
                      <td className="col-status">
                        <span className={`eq-status-badge ${st.cls}`}>
                          <span className="status-dot"></span>
                          {st.label}
                        </span>
                      </td>

                      {/* Employee */}
                      <td className="col-employee">
                        {item.assignedTo ? (
                          <div>
                            <a
                              className="eq-employee-link"
                              onClick={(e) => { e.preventDefault(); navigate(`/employees/${item.assignedTo.id}/history`); }}
                              href="#"
                            >
                              {item.assignedTo.lastName} {item.assignedTo.firstName}
                            </a>
                            {item.assignedTo.department && (
                              <div className="eq-employee-dept">{item.assignedTo.department}</div>
                            )}
                          </div>
                        ) : (
                          <span className="eq-location-empty">—</span>
                        )}
                      </td>

                      {/* Location */}
                      <td className="col-location">
                        {loc
                          ? <span className="eq-location">{loc}</span>
                          : <span className="eq-location-empty">—</span>
                        }
                      </td>

                      {/* Actions menu */}
                      <td className="col-actions">
                        <div className="eq-action-wrap">
                          <button
                            className="eq-action-btn"
                            onClick={(e) => openMenu(e, item.id)}
                            title="Действия"
                          >
                            ⋮
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="eq-mobile-list mobile-only">
        {paginated.length === 0 ? (
          <div className="eq-empty eq-mobile-empty">
            <div className="eq-empty-icon">—</div>
            <div className="eq-empty-text">
              {searchInput || statusFilter || typeFilter || recentOnly
                ? 'Ничего не найдено по заданным фильтрам'
                : 'Нет оборудования'}
            </div>
          </div>
        ) : (
          paginated.map((item: any) => {
            const st = STATUS_MAP[item.status] || { label: item.status, cls: '' };
            const loc = getLastLocation(item);
            return (
              <article key={item.id} className="eq-mobile-card">
                <div className="eq-mobile-card-head">
                  <label className="eq-mobile-select" title={`Выбрать ${item.name}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(item.id)}
                      onChange={() => toggleSelect(item.id)}
                    />
                    <span>Выбрать</span>
                  </label>
                  <span className={`eq-status-badge ${st.cls}`}>
                    <span className="status-dot"></span>
                    {st.label}
                  </span>
                </div>

                <a
                  className="eq-mobile-name"
                  onClick={(e) => { e.preventDefault(); navigate(`/equipment/${item.id}`); }}
                  href="#"
                >
                  {item.name}
                </a>

                <div className="eq-mobile-meta">
                  <span className="eq-mobile-meta-item"><strong>Инв. №:</strong> {item.inventoryNumber}</span>
                  <span className="eq-mobile-meta-item"><strong>Тип:</strong> {TYPE_MAP[item.type] || item.type}</span>
                  {item.model && <span className="eq-mobile-meta-item"><strong>Модель:</strong> {item.model}</span>}
                  <span className="eq-mobile-meta-item">
                    <strong>Сотрудник:</strong>{' '}
                    {item.assignedTo
                      ? `${item.assignedTo.lastName} ${item.assignedTo.firstName}`
                      : '—'}
                  </span>
                  <span className="eq-mobile-meta-item"><strong>Местоположение:</strong> {loc || '—'}</span>
                </div>

                <div className="eq-mobile-actions">
                  <button className="btn btn-secondary" onClick={() => navigate(`/equipment/${item.id}`)}>Карточка</button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => { setEditingEquipment(item); setIsModalOpen(true); }}
                  >
                    Редактировать
                  </button>
                  {item.status !== 'RETIRED' && (
                    <button className="btn btn-primary" onClick={() => setTransferItem(item)}>Передать</button>
                  )}
                  <button className="btn btn-secondary" onClick={(e) => openMenu(e, item.id)}>Еще</button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* ========== PAGINATION ========== */}
      {sorted.length > 0 && (
        <div className="eq-pagination">
          <div className="eq-pagination-info">
            Показано <strong>{(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)}</strong> из <strong>{sorted.length}</strong>
            {filtered.length !== (equipment?.length || 0) && ` (всего ${equipment?.length})`}
          </div>
          <div className="eq-pagination-controls">
            <button className="eq-page-btn" disabled={safePage <= 1} onClick={() => setPage(1)}>«</button>
            <button className="eq-page-btn" disabled={safePage <= 1} onClick={() => setPage(p => p - 1)}>‹</button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              let p: number;
              if (totalPages <= 7) { p = i + 1; }
              else if (safePage <= 4) { p = i + 1; }
              else if (safePage >= totalPages - 3) { p = totalPages - 6 + i; }
              else { p = safePage - 3 + i; }
              return (
                <button
                  key={p}
                  className={`eq-page-btn ${safePage === p ? 'active' : ''}`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              );
            })}
            <button className="eq-page-btn" disabled={safePage >= totalPages} onClick={() => setPage(p => p + 1)}>›</button>
            <button className="eq-page-btn" disabled={safePage >= totalPages} onClick={() => setPage(totalPages)}>»</button>
            <select
              className="eq-page-size"
              value={pageSize}
              onChange={e => setPageSize(Number(e.target.value))}
              title="Записей на странице"
            >
              {PAGE_SIZES.map(s => (
                <option key={s} value={s}>{s} / стр</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* ========== ACTION MENU PORTAL ========== */}
      {menuId && menuPos && createPortal(
        <>
        <div className="eq-action-menu-backdrop" onClick={() => setMenuId(null)} />
        <div
          ref={menuRef}
          className="eq-action-menu"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={e => e.stopPropagation()}
        >
          {(() => {
            const item = equipment?.find((e: any) => e.id === menuId);
            if (!item) return null;
            return (
              <>
                <button className="eq-action-menu-item" onClick={() => { setMenuId(null); navigate(`/equipment/${item.id}`); }}>
                  <span className="menu-icon">→</span> Карточка оборудования
                </button>
                <button className="eq-action-menu-item" onClick={() => { setMenuId(null); setEditingEquipment(item); setIsModalOpen(true); }}>
                  <span className="menu-icon">✎</span> Редактировать
                </button>
                {item.status !== 'RETIRED' && (
                  <button className="eq-action-menu-item" onClick={() => { setMenuId(null); setTransferItem(item); }}>
                    <span className="menu-icon">↗</span> Передать сотруднику
                  </button>
                )}
                <div className="eq-action-menu-sep" />
                {item.status !== 'RETIRED' && (
                  <button className="eq-action-menu-item" onClick={() => { setMenuId(null); handleArchive(item); }}>
                    <span className="menu-icon">—</span> Списать
                  </button>
                )}
                <button className="eq-action-menu-item danger" onClick={() => { setMenuId(null); handleDelete(item); }}>
                  <span className="menu-icon">✕</span> Удалить
                </button>
              </>
            );
          })()}
        </div>
        </>,
        document.body
      )}

      {/* ========== MODALS ========== */}
      <EquipmentModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingEquipment(null); }}
        onSuccess={() => { queryClient.invalidateQueries({ queryKey: ['equipment'] }); setEditingEquipment(null); }}
        equipment={editingEquipment}
      />

      {transferItem && (
        <TransferModal
          equipItem={transferItem}
          onClose={() => setTransferItem(null)}
          onSuccess={() => { queryClient.invalidateQueries({ queryKey: ['equipment'] }); }}
        />
      )}
    </div>
  );
}
