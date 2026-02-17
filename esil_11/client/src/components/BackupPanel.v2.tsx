import React, { useState, useEffect } from 'react';
import { api } from '../api/api';
import './BackupPanel.v2.css';

interface BackupStats {
  employees: number;
  equipment: number;
  acts: number;
  history: number;
  equipmentByStatus: Record<string, number>;
  equipmentByType: Record<string, number>;
  totalValue: number;
  lastBackupDate: string;
}

type LoadingState = 'idle' | 'loading' | 'success' | 'error';

interface ToastMessage {
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ImportResult {
  type: 'employees' | 'equipment' | 'full';
  imported: number;
  skipped: number;
  errors?: number;
  details?: string;
}

const BackupPanel: React.FC = () => {
  const [stats, setStats] = useState<BackupStats | null>(null);
  const [loading, setLoading] = useState<Record<string, LoadingState>>({});
  const [toasts, setToasts] = useState<(ToastMessage & { id: number })[]>([]);
  const [importConfirm, setImportConfirm] = useState(false);
  const [importResults, setImportResults] = useState<ImportResult[]>([]);
  const [importInfoOpen, setImportInfoOpen] = useState(false);
  const [lastBackupTime, setLastBackupTime] = useState<Date | null>(null);

  useEffect(() => {
    loadStats();
  }, []);

  const showToast = (type: ToastMessage['type'], message: string) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { type, message, id }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
  };

  const loadStats = async () => {
    try {
      setLoading(prev => ({ ...prev, stats: 'loading' }));
      const response = await api.get('/backup/stats');
      setStats(response.data);
      setLoading(prev => ({ ...prev, stats: 'success' }));
    } catch (err: any) {
      showToast('error', err.response?.data?.error || 'Ошибка загрузки статистики');
      setLoading(prev => ({ ...prev, stats: 'error' }));
    }
  };

  const handleExport = async (
    endpoint: string, filename: string, loadingKey: string,
    toastLabel: string, contentType: string = 'application/json'
  ) => {
    try {
      setLoading(prev => ({ ...prev, [loadingKey]: 'loading' }));
      showToast('info', `Подготовка: ${toastLabel}...`);
      const response = await api.get(endpoint, { responseType: 'blob' });
      const blob = new Blob([response.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      setLoading(prev => ({ ...prev, [loadingKey]: 'success' }));
      setLastBackupTime(new Date());
      showToast('success', `✓ ${toastLabel} — скачивание началось`);
      await loadStats();
      setTimeout(() => setLoading(prev => ({ ...prev, [loadingKey]: 'idle' })), 3000);
    } catch (err: any) {
      setLoading(prev => ({ ...prev, [loadingKey]: 'error' }));
      showToast('error', `Ошибка: ${err.response?.data?.error || 'Не удалось создать бэкап'}`);
      setTimeout(() => setLoading(prev => ({ ...prev, [loadingKey]: 'idle' })), 3000);
    }
  };

  const handleImport = async (
    event: React.ChangeEvent<HTMLInputElement>,
    endpoint: string, loadingKey: string, resultType: ImportResult['type']
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      showToast('error', 'Пожалуйста, выберите JSON файл');
      return;
    }
    try {
      setLoading(prev => ({ ...prev, [loadingKey]: 'loading' }));
      showToast('info', 'Обработка файла...');
      const text = await file.text();
      const data = JSON.parse(text);
      const response = await api.post(endpoint, data);
      if (response.data.success) {
        const result = response.data.result;
        setLoading(prev => ({ ...prev, [loadingKey]: 'success' }));
        let importResult: ImportResult;
        if (resultType === 'full') {
          importResult = {
            type: 'full',
            imported: (result.importedEmployees || 0) + (result.importedEquipment || 0) + (result.importedActs || 0),
            skipped: (result.skippedEmployees || 0) + (result.skippedEquipment || 0),
            details: `Сотрудники: +${result.importedEmployees} (${result.skippedEmployees} пропущено) · Оборудование: +${result.importedEquipment} (${result.skippedEquipment} пропущено) · Акты: +${result.importedActs}`
          };
        } else {
          importResult = { type: resultType, imported: result.imported || 0, skipped: result.skipped || 0 };
        }
        setImportResults(prev => [importResult, ...prev.slice(0, 4)]);
        showToast('success', `Импорт завершён! Добавлено: ${importResult.imported}, Пропущено: ${importResult.skipped}`);
        await loadStats();
        setTimeout(() => setLoading(prev => ({ ...prev, [loadingKey]: 'idle' })), 3000);
      }
    } catch (err: any) {
      setLoading(prev => ({ ...prev, [loadingKey]: 'error' }));
      showToast('error', err instanceof SyntaxError ? 'Неверный формат JSON файла' : (err.response?.data?.error || 'Ошибка импорта'));
      setTimeout(() => setLoading(prev => ({ ...prev, [loadingKey]: 'idle' })), 3000);
    } finally {
      if (event.target) event.target.value = '';
      setImportConfirm(false);
    }
  };

  const getStatusLabel = (s: string) => ({ AVAILABLE: 'Доступно', IN_USE: 'Используется', IN_REPAIR: 'В ремонте', RETIRED: 'Списано', LOST: 'Утрачено' }[s] || s);
  const getTypeLabel = (t: string) => ({ LAPTOP: 'Ноутбуки', DESKTOP: 'Настольные ПК', MONITOR: 'Мониторы', PRINTER: 'Принтеры', SCANNER: 'Сканеры', PROJECTOR: 'Проекторы', OTHER: 'Прочее' }[t] || t);
  const getImportTypeLabel = (t: string) => ({ employees: 'Сотрудники', equipment: 'Оборудование', full: 'Полный импорт' }[t] || t);

  const formatMoney = (v: number): string => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} млн`;
    if (v >= 1_000) return `${(v / 1_000).toFixed(1)} тыс`;
    if (v === 0) return '0';
    return v.toLocaleString('ru-RU');
  };

  const formatDate = (d: string | Date | null) => {
    if (!d) return '—';
    return new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  if (loading.stats === 'loading' && !stats) {
    return <div className="backup-loading"><span className="spinner-lg"></span><p>Загрузка данных...</p></div>;
  }

  const dateNow = new Date().toISOString().split('T')[0];

  return (
    <div className="backup-panel-v2">
      {/* Toast stack */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span className="toast-icon">{t.type === 'success' ? '✓' : t.type === 'error' ? '✕' : '⟳'}</span>
            <span className="toast-message">{t.message}</span>
            <button className="toast-close" onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}>×</button>
          </div>
        ))}
      </div>

      {/* ===== HEADER ===== */}
      <div className="backup-header-v2">
        <div className="header-content">
          <h1>Система бэкапа данных</h1>
          <p className="header-subtitle">Создание резервных копий и восстановление данных</p>
        </div>
        <div className="header-actions">
          <div className="header-primary-group">
            <button className="btn btn-primary btn-lg"
              onClick={() => handleExport('/backup/export/json', `full_backup_${dateNow}.json`, 'fullBackup', 'Полный бэкап')}
              disabled={loading.fullBackup === 'loading'}>
              {loading.fullBackup === 'loading' && <span className="spinner"></span>}
              {loading.fullBackup === 'success' ? '✓ Бэкап создан' : '📦 Сделать полный бэкап'}
            </button>
            <div className="last-backup-hint">
              <span className="pulse-dot"></span>
              Последний: {formatDate(lastBackupTime || stats?.lastBackupDate || null)}
            </div>
          </div>
          <button className="btn btn-ghost" onClick={loadStats} disabled={loading.stats === 'loading'}>
            {loading.stats === 'loading' ? <span className="spinner-small spinner-dark"></span> : '↻'} Обновить
          </button>
        </div>
      </div>

      {/* ===== KPI ===== */}
      {stats && (
        <div className="kpi-section">
          <div className="kpi-grid">
            <div className="kpi-card"><div className="kpi-icon">👥</div><div className="kpi-content"><div className="kpi-number">{stats.employees}</div><div className="kpi-label">сотрудников <span className="kpi-hint">в системе</span></div></div></div>
            <div className="kpi-card"><div className="kpi-icon">💻</div><div className="kpi-content"><div className="kpi-number">{stats.equipment}</div><div className="kpi-label">оборудования <span className="kpi-hint">ед.</span></div></div></div>
            <div className="kpi-card"><div className="kpi-icon">📄</div><div className="kpi-content"><div className="kpi-number">{stats.acts}</div><div className="kpi-label">актов <span className="kpi-hint">док.</span></div></div></div>
            <div className="kpi-card"><div className="kpi-icon">💰</div><div className="kpi-content"><div className="kpi-number">{formatMoney(stats.totalValue)} <span className="kpi-currency">₸</span></div><div className="kpi-label">стоимость <span className="kpi-hint">тенге</span></div></div></div>
          </div>
        </div>
      )}

      {/* ===== EXPORT ===== */}
      <section className="section">
        <h2 className="section-title">Экспорт данных</h2>
        <div className="export-grid-2x2">
          <div className="export-card export-card-highlight">
            <div className="card-header"><h3>Полный бэкап</h3><span className="badge badge-json">JSON</span></div>
            <p className="card-description">Все данные для полного восстановления системы</p>
            <button className="btn btn-success btn-block"
              onClick={() => handleExport('/backup/export/json', `full_backup_${dateNow}.json`, 'fullJson', 'Полный JSON')}
              disabled={loading.fullJson === 'loading'}>
              {loading.fullJson === 'loading' && <span className="spinner-small"></span>}
              {loading.fullJson === 'success' ? '✓ Скачано' : '↓ Скачать JSON'}
            </button>
          </div>
          <div className="export-card">
            <div className="card-header"><h3>Excel отчёт</h3><span className="badge badge-excel">XLSX</span></div>
            <p className="card-description">Структурированная таблица для анализа и печати</p>
            <button className="btn btn-outline btn-block"
              onClick={() => handleExport('/backup/export/excel', `backup_${dateNow}.xlsx`, 'excel', 'Excel отчёт', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
              disabled={loading.excel === 'loading'}>
              {loading.excel === 'loading' && <span className="spinner-small spinner-blue"></span>}
              {loading.excel === 'success' ? '✓ Скачано' : '↓ Скачать Excel'}
            </button>
          </div>
          <div className="export-card export-card-muted">
            <div className="card-header"><h3>Только сотрудники</h3><span className="badge badge-muted">JSON</span></div>
            <p className="card-description">Частичный бэкап сотрудников</p>
            <button className="btn btn-secondary btn-block btn-sm"
              onClick={() => handleExport('/backup/export/employees', `employees_${dateNow}.json`, 'employees', 'Бэкап сотрудников')}
              disabled={loading.employees === 'loading'}>
              {loading.employees === 'loading' && <span className="spinner-small"></span>}
              {loading.employees === 'success' ? '✓ Скачано' : '↓ Скачать'}
            </button>
          </div>
          <div className="export-card export-card-muted">
            <div className="card-header"><h3>Только оборудование</h3><span className="badge badge-muted">JSON</span></div>
            <p className="card-description">Частичный бэкап оборудования</p>
            <button className="btn btn-secondary btn-block btn-sm"
              onClick={() => handleExport('/backup/export/equipment', `equipment_${dateNow}.json`, 'equipment', 'Бэкап оборудования')}
              disabled={loading.equipment === 'loading'}>
              {loading.equipment === 'loading' && <span className="spinner-small"></span>}
              {loading.equipment === 'success' ? '✓ Скачано' : '↓ Скачать'}
            </button>
          </div>
        </div>
      </section>

      {/* ===== ANALYTICS WITH PROGRESS BARS ===== */}
      {stats && (
        <section className="section">
          <h2 className="section-title">Аналитика данных</h2>
          <div className="analytics-grid">
            <div className="analytics-card">
              <h3>По статусам</h3>
              <div className="analytics-list">
                {Object.entries(stats.equipmentByStatus).map(([status, count]) => {
                  const total = Object.values(stats.equipmentByStatus).reduce((a, b) => a + b, 0);
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={status} className="analytics-item">
                      <div className="item-top">
                        <div className="item-label"><span className={`status-dot status-${status.toLowerCase()}`}></span>{getStatusLabel(status)}</div>
                        <div className="item-value"><span className="item-count">{count}</span><span className="item-percent">{pct}%</span></div>
                      </div>
                      <div className="progress-bar"><div className={`progress-fill progress-${status.toLowerCase()}`} style={{ width: `${pct}%` }}></div></div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="analytics-card">
              <h3>По типам</h3>
              <div className="analytics-list">
                {Object.entries(stats.equipmentByType).map(([type, count]) => {
                  const total = Object.values(stats.equipmentByType).reduce((a, b) => a + b, 0);
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={type} className="analytics-item">
                      <div className="item-top">
                        <div className="item-label">{getTypeLabel(type)}</div>
                        <div className="item-value"><span className="item-count">{count}</span><span className="item-percent">{pct}%</span></div>
                      </div>
                      <div className="progress-bar"><div className="progress-fill progress-type" style={{ width: `${pct}%` }}></div></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== IMPORT ===== */}
      <section className="section section-danger">
        <div className="section-header">
          <h2 className="section-title">⚠️ Импорт данных</h2>
          <p className="section-subtitle danger-text">Импорт изменяет данные в базе. Создайте бэкап перед импортом.</p>
        </div>

        <div className="import-grid">
          <div className="import-card">
            <h4>Импорт: сотрудники</h4><span className="badge badge-json">JSON</span>
            <p>Сопоставление по ИИН, затем по ФИО</p>
            <input type="file" id="import-emp" accept=".json" onChange={(e) => handleImport(e, '/backup/import/employees', 'importEmp', 'employees')} disabled={loading.importEmp === 'loading'} className="hidden-input" />
            <label htmlFor="import-emp" className={`btn btn-import btn-block ${loading.importEmp === 'loading' ? 'loading' : ''}`}>
              {loading.importEmp === 'loading' && <span className="spinner-small spinner-blue"></span>}
              {loading.importEmp === 'success' ? '✓ Импортировано' : '📂 Выбрать JSON файл'}
            </label>
          </div>
          <div className="import-card">
            <h4>Импорт: оборудование</h4><span className="badge badge-json">JSON</span>
            <p>Сопоставление по инв. номеру</p>
            <input type="file" id="import-equip" accept=".json" onChange={(e) => handleImport(e, '/backup/import/equipment', 'importEquip', 'equipment')} disabled={loading.importEquip === 'loading'} className="hidden-input" />
            <label htmlFor="import-equip" className={`btn btn-import btn-block ${loading.importEquip === 'loading' ? 'loading' : ''}`}>
              {loading.importEquip === 'loading' && <span className="spinner-small spinner-blue"></span>}
              {loading.importEquip === 'success' ? '✓ Импортировано' : '📂 Выбрать JSON файл'}
            </label>
          </div>
          <div className="import-card import-card-full">
            <h4>Полный импорт</h4><span className="badge badge-danger">ОПАСНО</span>
            <p>Восстановление из полного бэкапа</p>
            <div className="import-confirm">
              <label className="checkbox-label"><input type="checkbox" checked={importConfirm} onChange={(e) => setImportConfirm(e.target.checked)} /><span>Я понимаю, что данные будут обновлены</span></label>
            </div>
            <input type="file" id="import-full" accept=".json" onChange={(e) => handleImport(e, '/backup/import/json', 'importFull', 'full')} disabled={!importConfirm || loading.importFull === 'loading'} className="hidden-input" />
            <label htmlFor="import-full" className={`btn btn-danger btn-block ${!importConfirm || loading.importFull === 'loading' ? 'disabled' : ''}`}>
              {loading.importFull === 'loading' && <span className="spinner-small"></span>}
              {loading.importFull === 'success' ? '✓ Импортировано' : '📂 Выбрать JSON файл'}
            </label>
          </div>
        </div>

        {/* Import Results */}
        {importResults.length > 0 && (
          <div className="import-results">
            <h4>Результаты импорта</h4>
            {importResults.map((r, i) => (
              <div key={i} className="result-row">
                <span className="result-type-badge">{getImportTypeLabel(r.type)}</span>
                <span className="result-stat stat-ok">✓ {r.imported}</span>
                <span className="result-stat stat-skip">⟳ {r.skipped}</span>
                {r.errors && r.errors > 0 && <span className="result-stat stat-err">⚠ {r.errors}</span>}
                {r.details && <div className="result-details">{r.details}</div>}
              </div>
            ))}
          </div>
        )}

        {/* Accordion */}
        <button className="accordion-toggle" onClick={() => setImportInfoOpen(!importInfoOpen)}>
          {importInfoOpen ? '▾' : '▸'} Как работает импорт
        </button>
        {importInfoOpen && (
          <div className="accordion-body">
            <ul>
              <li>Существующие записи не дублируются — обновляются</li>
              <li>Сотрудники: проверка по ИИН (приоритет), затем по ФИО</li>
              <li>Оборудование: проверка по инвентарному номеру</li>
              <li>После импорта отображается детальный отчёт</li>
            </ul>
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="backup-footer">
        Данные обновлены: {formatDate(stats?.lastBackupDate || null)}
      </footer>
    </div>
  );
};

export default BackupPanel;
