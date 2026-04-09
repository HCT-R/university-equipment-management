import { useQuery } from '@tanstack/react-query';
import { useState, useMemo, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { actAPI } from '../api/api';
import { useAuthStore } from '../store/authStore';
import { ActModal } from '../components/ActModal';
import './Acts.css';

type SortField = 'actNumber' | 'actType' | 'actDate' | 'receiver';
type SortDir = 'asc' | 'desc';

export default function Acts() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN';
  const perms = user?.permissions;
  const canCreate = isAdmin || (perms?.allowedActTypes && perms.allowedActTypes.length > 0);
  const canDelete = isAdmin || !!perms?.canDeleteActs;
  const canExport = isAdmin || !!perms?.canExportActs;

  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Sort
  const [sortField, setSortField] = useState<SortField>('actDate');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // Pagination
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  // Selections
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Menus
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [openEquipId, setOpenEquipId] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const equipRef = useRef<HTMLDivElement>(null);

  const openEquipPopover = useCallback((actId: string, e: React.MouseEvent) => {
    if (openEquipId === actId) {
      setOpenEquipId(null);
      setPopoverPos(null);
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const popoverWidth = 360;
    let left = rect.left;
    let top = rect.bottom + 6;
    // Clamp horizontally
    if (left + popoverWidth > window.innerWidth - 16) {
      left = window.innerWidth - popoverWidth - 16;
    }
    if (left < 16) left = 16;
    setPopoverPos({ top, left });
    setOpenEquipId(actId);
  }, [openEquipId]);

  // Adjust popover position after render if it overflows viewport
  useLayoutEffect(() => {
    if (openEquipId && equipRef.current && popoverPos) {
      const el = equipRef.current;
      const rect = el.getBoundingClientRect();
      let { top, left } = popoverPos;
      let changed = false;
      if (rect.bottom > window.innerHeight - 12) {
        top = window.innerHeight - rect.height - 12;
        if (top < 12) top = 12;
        changed = true;
      }
      if (changed) {
        setPopoverPos({ top, left });
      }
    }
  }, [openEquipId, popoverPos]);

  const { data: acts, isLoading, refetch } = useQuery({
    queryKey: ['acts'],
    queryFn: () => actAPI.getAll().then((res) => res.data),
  });

  // Close menus on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (openMenuId && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
      if (openEquipId && equipRef.current && !equipRef.current.contains(e.target as Node)) {
        setOpenEquipId(null);
        setPopoverPos(null);
      }
    };
    const scrollHandler = () => {
      if (openEquipId) {
        setOpenEquipId(null);
        setPopoverPos(null);
      }
    };
    document.addEventListener('mousedown', handler);
    window.addEventListener('scroll', scrollHandler, true);
    return () => {
      document.removeEventListener('mousedown', handler);
      window.removeEventListener('scroll', scrollHandler, true);
    };
  }, [openMenuId, openEquipId]);

  // ============ Helpers ============
  const getTypeLabel = (type: string) => {
    const map: Record<string, string> = {
      TRANSFER: 'Передача',
      RETURN: 'Возврат',
      WRITE_OFF: 'Списание',
      REPAIR: 'Ремонт',
    };
    return map[type] || type;
  };

  const getTypeBadgeClass = (type: string) => {
    const map: Record<string, string> = {
      TRANSFER: 'transfer',
      RETURN: 'return',
      WRITE_OFF: 'write-off',
      REPAIR: 'repair',
    };
    return map[type] || '';
  };

  const getTypeIcon = (type: string) => {
    const map: Record<string, string> = {
      TRANSFER: '↗',
      RETURN: '↙',
      WRITE_OFF: '✕',
      REPAIR: '⚙',
    };
    return map[type] || '•';
  };

  // ============ Filter & Sort ============
  const filteredActs = useMemo(() => {
    if (!acts) return [];
    let result = [...acts];

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((act: any) =>
        act.actNumber?.toLowerCase().includes(q) ||
        act.receiver?.firstName?.toLowerCase().includes(q) ||
        act.receiver?.lastName?.toLowerCase().includes(q) ||
        act.receiver?.phone?.toLowerCase().includes(q)
      );
    }

    // Type filter
    if (typeFilter) {
      result = result.filter((act: any) => act.actType === typeFilter);
    }

    // Date range
    if (dateFrom) {
      result = result.filter((act: any) => new Date(act.actDate) >= new Date(dateFrom));
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59);
      result = result.filter((act: any) => new Date(act.actDate) <= to);
    }

    // Sort
    result.sort((a: any, b: any) => {
      let cmp = 0;
      switch (sortField) {
        case 'actNumber':
          cmp = (a.actNumber || '').localeCompare(b.actNumber || '', 'ru', { numeric: true });
          break;
        case 'actType':
          cmp = getTypeLabel(a.actType).localeCompare(getTypeLabel(b.actType), 'ru');
          break;
        case 'actDate':
          cmp = new Date(a.actDate).getTime() - new Date(b.actDate).getTime();
          break;
        case 'receiver': {
          const nameA = `${a.receiver?.lastName || ''} ${a.receiver?.firstName || ''}`;
          const nameB = `${b.receiver?.lastName || ''} ${b.receiver?.firstName || ''}`;
          cmp = nameA.localeCompare(nameB, 'ru');
          break;
        }
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [acts, search, typeFilter, dateFrom, dateTo, sortField, sortDir]);

  // KPI Stats
  const stats = useMemo(() => {
    if (!acts) return { total: 0, transfers: 0, returns: 0, thisMonth: 0 };
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      total: acts.length,
      transfers: acts.filter((a: any) => a.actType === 'TRANSFER').length,
      returns: acts.filter((a: any) => a.actType === 'RETURN').length,
      thisMonth: acts.filter((a: any) => new Date(a.actDate) >= monthStart).length,
    };
  }, [acts]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredActs.length / perPage));
  const pagedActs = filteredActs.slice((page - 1) * perPage, page * perPage);

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [search, typeFilter, dateFrom, dateTo, perPage]);

  // ============ Actions ============
  const handleExportPDF = async (actId: string, actNumber: string) => {
    try {
      const response = await actAPI.exportPDF(actId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `act-${actNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert('Ошибка при экспорте в PDF');
    }
  };

  const handleDeleteAct = async (actId: string, actNumber: string) => {
    if (confirm(`Удалить акт №${actNumber}? Это действие необратимо.`)) {
      try {
        await actAPI.delete(actId);
        setSelectedIds(prev => { const s = new Set(prev); s.delete(actId); return s; });
        refetch();
      } catch (error) {
        alert('Ошибка при удалении акта');
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Удалить ${selectedIds.size} выбранных актов?`)) return;
    try {
      await Promise.all([...selectedIds].map(id => actAPI.delete(id)));
      setSelectedIds(new Set());
      refetch();
    } catch {
      alert('Ошибка при массовом удалении');
    }
  };

  const handleBulkDownload = async () => {
    if (selectedIds.size === 0) return;
    const selected = (acts || []).filter((a: any) => selectedIds.has(a.id));
    for (const act of selected) {
      await handleExportPDF(act.id, act.actNumber);
    }
  };

  // Sort toggle
  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'actDate' ? 'desc' : 'asc');
    }
  };

  const SortArrow = ({ field }: { field: SortField }) => (
    <span className={`sort-arrow ${sortField === field ? 'active' : ''}`}>
      {sortField === field ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
    </span>
  );

  // Checkbox
  const allSelected = pagedActs.length > 0 && pagedActs.every((a: any) => selectedIds.has(a.id));
  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(prev => {
        const s = new Set(prev);
        pagedActs.forEach((a: any) => s.delete(a.id));
        return s;
      });
    } else {
      setSelectedIds(prev => {
        const s = new Set(prev);
        pagedActs.forEach((a: any) => s.add(a.id));
        return s;
      });
    }
  };
  const toggleOne = (id: string) => {
    setSelectedIds(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  };

  const hasActiveFilters = search || typeFilter || dateFrom || dateTo;
  const clearFilters = () => { setSearch(''); setTypeFilter(''); setDateFrom(''); setDateTo(''); };

  // ============ Render ============
  if (isLoading) return <div className="loading">Загрузка актов...</div>;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <h1>Акты передачи</h1>
        <div className="page-actions">
          {canCreate && (
            <button className="btn btn-primary btn-create-act" onClick={() => setIsModalOpen(true)}>
              <span className="btn-icon">+</span> Создать акт передачи
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats */}
      <div className="acts-stats">
        <div className="stat-card">
          <div className="stat-icon total">#</div>
          <div className="stat-info">
            <span className="stat-value">{stats.total}</span>
            <span className="stat-label">Всего актов</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon transfer">↗</div>
          <div className="stat-info">
            <span className="stat-value">{stats.transfers}</span>
            <span className="stat-label">Передач</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon return">↙</div>
          <div className="stat-info">
            <span className="stat-value">{stats.returns}</span>
            <span className="stat-label">Возвратов</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon month">+</div>
          <div className="stat-info">
            <span className="stat-value">+{stats.thisMonth}</span>
            <span className="stat-label">За текущий месяц</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="acts-filters">
        <div className="acts-filter-row">
          <div className="acts-search-wrapper">
            <span className="search-icon">⌕</span>
            <input
              type="text"
              placeholder="Поиск по номеру, ФИО, телефону..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            className="acts-filter-select"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            title="Фильтр по типу акта"
          >
            <option value="">Все типы</option>
            <option value="TRANSFER">Передача</option>
            <option value="RETURN">Возврат</option>
            <option value="WRITE_OFF">Списание</option>
            <option value="REPAIR">Ремонт</option>
          </select>
          <div className="acts-date-range">
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} title="Дата от" />
            <span>—</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} title="Дата до" />
          </div>
          {hasActiveFilters && (
            <button className="btn-clear-filters" onClick={clearFilters}>✕ Сбросить</button>
          )}
        </div>
        {hasActiveFilters && (
          <div className="acts-filter-info">
            <span>Найдено: <strong>{filteredActs.length}</strong> из {acts?.length || 0}</span>
          </div>
        )}
      </div>

      {/* Bulk actions */}
      {selectedIds.size > 0 && (
        <div className="bulk-actions-bar">
          <span>Выбрано: {selectedIds.size}</span>
          {canExport && (
            <button className="bulk-btn" onClick={handleBulkDownload}>
              ↓ Скачать PDF
            </button>
          )}
          {canDelete && (
            <button className="bulk-btn danger" onClick={handleBulkDelete}>
              Удалить
            </button>
          )}
          <button className="bulk-btn" onClick={() => setSelectedIds(new Set())}>
            ✕ Снять выбор
          </button>
        </div>
      )}

      {/* Table */}
      <div className="card acts-card desktop-only">
        {pagedActs.length > 0 ? (
          <div className="acts-table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th className="checkbox-cell">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} title="Выбрать все" />
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort('actNumber')}>
                    Номер <SortArrow field="actNumber" />
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort('actType')}>
                    Тип <SortArrow field="actType" />
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort('actDate')}>
                    Дата <SortArrow field="actDate" />
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort('receiver')}>
                    Получатель <SortArrow field="receiver" />
                  </th>
                  <th>Оборудование</th>
                  <th className="actions-col-header"></th>
                </tr>
              </thead>
              <tbody>
                {pagedActs.map((act: any) => (
                  <tr key={act.id}>
                    <td className="checkbox-cell">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(act.id)}
                        onChange={() => toggleOne(act.id)}
                        title={`Выбрать акт №${act.actNumber}`}
                      />
                    </td>
                    <td>
                      <span className="act-number">№{act.actNumber}</span>
                    </td>
                    <td>
                      <span className={`act-type-badge ${getTypeBadgeClass(act.actType)}`}>
                        {getTypeIcon(act.actType)} {getTypeLabel(act.actType)}
                      </span>
                    </td>
                    <td>{new Date(act.actDate).toLocaleDateString('ru-RU')}</td>
                    <td>
                      <div className="receiver-info">
                        <span className="receiver-name">
                          {act.receiver.lastName} {act.receiver.firstName}
                        </span>
                        {act.receiver.phone && (
                          <a href={`tel:${act.receiver.phone}`} className="receiver-phone-link">
                            {act.receiver.phone}
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="equipment-cell">
                      <span
                        className="equipment-count"
                        onClick={(e) => openEquipPopover(act.id, e)}
                      >
                        {act.equipment.length} уст-в <span className="eq-arrow">→</span>
                      </span>
                      {openEquipId === act.id && popoverPos && createPortal(
                        <div
                          className="equipment-popover"
                          ref={equipRef}
                          style={{ top: popoverPos.top, left: popoverPos.left }}
                        >
                          <div className="equipment-popover-header">
                            <h4>Оборудование в акте №{act.actNumber}</h4>
                            <button className="popover-close" onClick={() => { setOpenEquipId(null); setPopoverPos(null); }}>×</button>
                          </div>
                          <div className="equipment-popover-list">
                            {act.equipment.map((eq: any, i: number) => (
                              <div className="equipment-popover-item" key={i}>
                                <span className="eq-name">
                                  {eq.equipment?.name || eq.name || `Устройство ${i + 1}`}
                                </span>
                                <span className="eq-inv">
                                  {eq.equipment?.inventoryNumber || eq.inventoryNumber || '—'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>,
                        document.body
                      )}
                    </td>
                    <td className="actions-cell">
                      <button
                        className="actions-menu-trigger"
                        onClick={() => setOpenMenuId(openMenuId === act.id ? null : act.id)}
                        title="Действия"
                      >
                        ⋮
                      </button>
                      {openMenuId === act.id && (
                        <div className="actions-dropdown" ref={menuRef}>
                          {canExport && (
                            <button
                              className="actions-dropdown-item"
                              onClick={() => { handleExportPDF(act.id, act.actNumber); setOpenMenuId(null); }}
                            >
                              <span className="item-icon">↓</span> Скачать PDF
                            </button>
                          )}
                          {canDelete && (
                            <button
                              className="actions-dropdown-item danger"
                              onClick={() => { handleDeleteAct(act.id, act.actNumber); setOpenMenuId(null); }}
                            >
                              <span className="item-icon">✕</span> Удалить
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="acts-empty">
            <div className="acts-empty-icon">—</div>
            <h3>{hasActiveFilters ? 'Ничего не найдено' : 'Нет актов'}</h3>
            <p>
              {hasActiveFilters
                ? 'Попробуйте изменить параметры поиска или сбросить фильтры'
                : 'Создайте первый акт передачи оборудования'}
            </p>
          </div>
        )}
      </div>

      <div className="acts-mobile-list mobile-only">
        {pagedActs.length > 0 ? (
          pagedActs.map((act: any) => (
            <article key={act.id} className="acts-mobile-card">
              <div className="acts-mobile-card-top">
                <label className="acts-mobile-select" title={`Выбрать акт №${act.actNumber}`}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(act.id)}
                    onChange={() => toggleOne(act.id)}
                  />
                  <span>Выбрать</span>
                </label>
                <span className="act-number">№{act.actNumber}</span>
              </div>

              <div className="acts-mobile-main">
                <span className={`act-type-badge ${getTypeBadgeClass(act.actType)}`}>
                  {getTypeIcon(act.actType)} {getTypeLabel(act.actType)}
                </span>
                <span className="acts-mobile-date">{new Date(act.actDate).toLocaleDateString('ru-RU')}</span>
              </div>

              <div className="acts-mobile-receiver">
                <strong>{act.receiver.lastName} {act.receiver.firstName}</strong>
                {act.receiver.phone && (
                  <a href={`tel:${act.receiver.phone}`} className="receiver-phone-link">
                    {act.receiver.phone}
                  </a>
                )}
              </div>

              <div className="acts-mobile-equipment">
                <span className="equipment-count">{act.equipment.length} уст-в</span>
                <div className="acts-mobile-equipment-list">
                  {act.equipment.slice(0, 2).map((eq: any, i: number) => (
                    <div className="acts-mobile-equipment-item" key={i}>
                      <span>{eq.equipment?.name || eq.name || `Устройство ${i + 1}`}</span>
                      <span>{eq.equipment?.inventoryNumber || eq.inventoryNumber || '—'}</span>
                    </div>
                  ))}
                  {act.equipment.length > 2 && (
                    <div className="acts-mobile-equipment-more">+ еще {act.equipment.length - 2}</div>
                  )}
                </div>
              </div>

              <div className="acts-mobile-actions">
                {canExport && (
                  <button className="bulk-btn" onClick={() => handleExportPDF(act.id, act.actNumber)}>
                    ↓ PDF
                  </button>
                )}
                {canDelete && (
                  <button className="bulk-btn danger" onClick={() => handleDeleteAct(act.id, act.actNumber)}>
                    Удалить
                  </button>
                )}
              </div>
            </article>
          ))
        ) : (
          <div className="acts-empty">
            <div className="acts-empty-icon">—</div>
            <h3>{hasActiveFilters ? 'Ничего не найдено' : 'Нет актов'}</h3>
            <p>
              {hasActiveFilters
                ? 'Попробуйте изменить параметры поиска или сбросить фильтры'
                : 'Создайте первый акт передачи оборудования'}
            </p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {filteredActs.length > 0 && (
        <div className="acts-pagination">
          <div className="pagination-info">
            <span>
              {(page - 1) * perPage + 1}–{Math.min(page * perPage, filteredActs.length)} из {filteredActs.length}
            </span>
            <span>|</span>
            <span>Показывать:</span>
            <select className="per-page-select" value={perPage} onChange={e => setPerPage(Number(e.target.value))} title="Количество на странице">
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
          <div className="pagination-buttons">
            <button className="pagination-btn" disabled={page <= 1} onClick={() => setPage(1)}>«</button>
            <button className="pagination-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>‹</button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let p: number;
              if (totalPages <= 5) {
                p = i + 1;
              } else if (page <= 3) {
                p = i + 1;
              } else if (page >= totalPages - 2) {
                p = totalPages - 4 + i;
              } else {
                p = page - 2 + i;
              }
              return (
                <button key={p} className={`pagination-btn ${page === p ? 'active' : ''}`} onClick={() => setPage(p)}>
                  {p}
                </button>
              );
            })}
            <button className="pagination-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>›</button>
            <button className="pagination-btn" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>»</button>
          </div>
        </div>
      )}

      <ActModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => refetch()}
      />
    </div>
  );
}
