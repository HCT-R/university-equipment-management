import React, { useState, useEffect } from 'react';
import { api } from '../api/api';
import './BackupPanel.css';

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

const BackupPanel: React.FC = () => {
  const [stats, setStats] = useState<BackupStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importLoading, setImportLoading] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setLoading(true);
      const response = await api.get('/backup/stats');
      setStats(response.data);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка загрузки статистики');
    } finally {
      setLoading(false);
    }
  };

  const handleExportEmployees = async () => {
    try {
      setLoading(true);
      const response = await api.get('/backup/export/employees', {
        responseType: 'blob',
      });
      
      const blob = new Blob([response.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `employees_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert('Бэкап сотрудников успешно создан!');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка создания бэкапа сотрудников');
    } finally {
      setLoading(false);
    }
  };

  const handleExportEquipment = async () => {
    try {
      setLoading(true);
      const response = await api.get('/backup/export/equipment', {
        responseType: 'blob',
      });
      
      const blob = new Blob([response.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `equipment_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert('Бэкап оборудования успешно создан!');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка создания бэкапа оборудования');
    } finally {
      setLoading(false);
    }
  };

  const handleExportJson = async () => {
    try {
      setLoading(true);
      const response = await api.get('/backup/export/json', {
        responseType: 'blob',
      });
      
      const blob = new Blob([response.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `full_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert('Полный бэкап успешно создан!');
      await loadStats();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка создания полного бэкапа');
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      setLoading(true);
      const response = await api.get('/backup/export/excel', {
        responseType: 'blob',
      });
      
      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `backup_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      alert('Excel бэкап успешно создан!');
      await loadStats();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка создания Excel бэкапа');
    } finally {
      setLoading(false);
    }
  };

  const handleImportEmployees = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setError('Пожалуйста, выберите JSON файл');
      return;
    }

    try {
      setImportLoading(true);
      setError(null);

      const text = await file.text();
      const data = JSON.parse(text);

      const response = await api.post('/backup/import/employees', data);

      if (response.data.success) {
        const result = response.data.result;
        alert(`Импорт сотрудников завершен!\n\nИмпортировано: ${result.imported}\nПропущено: ${result.skipped}\nВсего в файле: ${result.total}`);
        await loadStats();
      }
    } catch (err: any) {
      if (err instanceof SyntaxError) {
        setError('Неверный формат JSON файла');
      } else {
        setError(err.response?.data?.error || 'Ошибка импорта сотрудников');
      }
    } finally {
      setImportLoading(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleImportEquipment = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setError('Пожалуйста, выберите JSON файл');
      return;
    }

    try {
      setImportLoading(true);
      setError(null);

      const text = await file.text();
      const data = JSON.parse(text);

      const response = await api.post('/backup/import/equipment', data);

      if (response.data.success) {
        const result = response.data.result;
        alert(`Импорт оборудования завершен!\n\nИмпортировано: ${result.imported}\nПропущено: ${result.skipped}\nВсего в файле: ${result.total}`);
        await loadStats();
      }
    } catch (err: any) {
      if (err instanceof SyntaxError) {
        setError('Неверный формат JSON файла');
      } else {
        setError(err.response?.data?.error || 'Ошибка импорта оборудования');
      }
    } finally {
      setImportLoading(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setError('Пожалуйста, выберите JSON файл');
      return;
    }

    try {
      setImportLoading(true);
      setError(null);

      const text = await file.text();
      const backupData = JSON.parse(text);

      const response = await api.post('/backup/import/json', backupData);

      if (response.data.success) {
        const result = response.data.result;
        alert(`Полный импорт завершен!\n\nИмпортировано:\n- Сотрудников: ${result.importedEmployees}\n- Оборудования: ${result.importedEquipment}\n- Актов: ${result.importedActs}\n\nПропущено:\n- Сотрудников: ${result.skippedEmployees}\n- Оборудования: ${result.skippedEquipment}`);
        await loadStats();
      }
    } catch (err: any) {
      if (err instanceof SyntaxError) {
        setError('Неверный формат JSON файла');
      } else {
        setError(err.response?.data?.error || 'Ошибка импорта данных');
      }
    } finally {
      setImportLoading(false);
      if (event.target) event.target.value = '';
    }
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      'AVAILABLE': 'Доступно',
      'IN_USE': 'Используется',
      'IN_REPAIR': 'В ремонте',
      'RETIRED': 'Списано',
      'LOST': 'Утрачено'
    };
    return labels[status] || status;
  };

  const getTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      'LAPTOP': 'Ноутбуки',
      'DESKTOP': 'Настольные ПК',
      'MONITOR': 'Мониторы',
      'PRINTER': 'Принтеры',
      'SCANNER': 'Сканеры',
      'PROJECTOR': 'Проекторы',
      'OTHER': 'Прочее'
    };
    return labels[type] || type;
  };

  if (loading && !stats) {
    return <div className="backup-loading">Загрузка...</div>;
  }

  return (
    <div className="backup-panel">
      <div className="backup-header">
        <h2>Система бэкапа данных</h2>
        <p>Создание резервных копий всех данных системы</p>
      </div>

      {error && (
        <div className="backup-error">
          Ошибка: {error}
        </div>
      )}

      {stats && (
        <div className="backup-stats">
          <div className="backup-stats-grid">
            <div className="backup-stat-card">
              <div className="backup-stat-icon">Люди</div>
              <div className="backup-stat-content">
                <div className="backup-stat-number">{stats.employees}</div>
                <div className="backup-stat-label">Сотрудников</div>
              </div>
            </div>
            
            <div className="backup-stat-card">
              <div className="backup-stat-icon">ПК</div>
              <div className="backup-stat-content">
                <div className="backup-stat-number">{stats.equipment}</div>
                <div className="backup-stat-label">Единиц оборудования</div>
              </div>
            </div>
            
            <div className="backup-stat-card">
              <div className="backup-stat-icon">Док.</div>
              <div className="backup-stat-content">
                <div className="backup-stat-number">{stats.acts}</div>
                <div className="backup-stat-label">Актов</div>
              </div>
            </div>
            
            <div className="backup-stat-card">
              <div className="backup-stat-icon">Тенге</div>
              <div className="backup-stat-content">
                <div className="backup-stat-number">{stats.totalValue.toLocaleString()}</div>
                <div className="backup-stat-label">₸ общая стоимость</div>
              </div>
            </div>
          </div>

          <div className="stats-details">
            <div className="detail-section">
              <h3>Оборудование по статусам</h3>
              <div className="status-list">
                {Object.entries(stats.equipmentByStatus).map(([status, count]) => (
                  <div key={status} className="status-item">
                    <span className={`status-badge status-${status.toLowerCase()}`}>
                      {getStatusLabel(status)}
                    </span>
                    <span className="status-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="detail-section">
              <h3>Оборудование по типам</h3>
              <div className="type-list">
                {Object.entries(stats.equipmentByType).map(([type, count]) => (
                  <div key={type} className="type-item">
                    <span className="type-label">{getTypeLabel(type)}</span>
                    <span className="type-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="backup-actions">
        <h3>Отдельные бэкапы</h3>
        <div className="backup-buttons">
          <button
            className="backup-btn backup-btn-employees"
            onClick={handleExportEmployees}
            disabled={loading}
          >
            {loading ? 'Создание...' : 'Сотрудники'}
            <span className="btn-description">
              Бэкап только сотрудников с их оборудованием
            </span>
          </button>

          <button
            className="backup-btn backup-btn-equipment"
            onClick={handleExportEquipment}
            disabled={loading}
          >
            {loading ? 'Создание...' : 'Оборудование'}
            <span className="btn-description">
              Бэкап только оборудования с назначениями
            </span>
          </button>
        </div>
      </div>

      <div className="backup-actions">
        <h3>Полный бэкап базы</h3>
        <div className="backup-buttons">
          <button
            className="backup-btn backup-btn-json"
            onClick={handleExportJson}
            disabled={loading}
          >
            {loading ? 'Создание...' : 'Полный JSON'}
            <span className="btn-description">
              Полный бэкап всех данных (сотрудники, оборудование, акты, история)
            </span>
          </button>

          <button
            className="backup-btn backup-btn-excel"
            onClick={handleExportExcel}
            disabled={loading}
          >
            {loading ? 'Создание...' : 'Excel отчет'}
            <span className="btn-description">
              Структурированный отчет в Excel с несколькими листами
            </span>
          </button>
        </div>
      </div>

      <div className="backup-import">
        <h3>Импорт данных</h3>
        
        {/* Отдельный импорт */}
        <div className="import-buttons-grid">
          <div className="import-card">
            <h4>Импорт сотрудников</h4>
            <p>Загрузите JSON файл с данными сотрудников</p>
            <input
              type="file"
              id="import-employees"
              accept=".json"
              onChange={handleImportEmployees}
              disabled={importLoading}
              className="hidden-input"
            />
            <label
              htmlFor="import-employees"
              className={`import-btn import-btn-employees ${importLoading ? 'loading' : ''}`}
            >
              {importLoading ? 'Импорт...' : 'Импорт сотрудников'}
            </label>
          </div>

          <div className="import-card">
            <h4>Импорт оборудования</h4>
            <p>Загрузите JSON файл с данными оборудования</p>
            <input
              type="file"
              id="import-equipment"
              accept=".json"
              onChange={handleImportEquipment}
              disabled={importLoading}
              className="hidden-input"
            />
            <label
              htmlFor="import-equipment"
              className={`import-btn import-btn-equipment ${importLoading ? 'loading' : ''}`}
            >
              {importLoading ? 'Импорт...' : 'Импорт оборудования'}
            </label>
          </div>

          <div className="import-card import-card-full">
            <h4>Полный импорт базы</h4>
            <p>Загрузите полный бэкап (сотрудники, оборудование, акты)</p>
            <input
              type="file"
              id="import-file"
              accept=".json"
              onChange={handleImportJson}
              disabled={importLoading}
              className="hidden-input"
            />
            <label
              htmlFor="import-file"
              className={`import-btn import-btn-full ${importLoading ? 'loading' : ''}`}
            >
              {importLoading ? 'Импорт...' : 'Полный импорт'}
            </label>
          </div>
        </div>

        {importLoading && (
          <div className="import-progress">
            <div className="progress-text">Обработка данных...</div>
          </div>
        )}

        <div className="import-info">
          <p><strong>Примечание:</strong></p>
          <ul>
            <li>Существующие записи не будут дублироваться</li>
            <li>Проверка сотрудников: по ИИН или ФИО</li>
            <li>Проверка оборудования: по инвентарному номеру</li>
          </ul>
        </div>
      </div>

      <div className="backup-info">
        <h3>Информация</h3>
        <ul>
          <li><strong>JSON бэкап</strong> - полная копия всех данных для восстановления системы</li>
          <li><strong>Excel отчет</strong> - структурированная таблица для анализа и печати</li>
          <li>Все данные экспортируются с учетом связей между таблицами</li>
          <li>Дата и время создания бэкапа записывается в метаданные файла</li>
        </ul>
      </div>

      <div className="backup-refresh">
        <button 
          className="refresh-btn" 
          onClick={loadStats}
          disabled={loading}
        >
          Обновить статистику
        </button>
        <span className="last-update">
          Последнее обновление: {new Date(stats?.lastBackupDate || '').toLocaleString('ru-RU')}
        </span>
      </div>
    </div>
  );
};

export default BackupPanel;