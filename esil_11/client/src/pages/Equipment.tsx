import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { equipmentAPI, importExportAPI } from '../api/api';
import { EquipmentModal } from '../components/EquipmentModal';

export default function Equipment() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<any>(null);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: equipment, isLoading } = useQuery({
    queryKey: ['equipment', sort],
    queryFn: () => equipmentAPI.getAll({ sort }).then((res) => res.data),
  });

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
    } catch (error) {
      alert('Ошибка при экспорте');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await importExportAPI.importEquipment(file);
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      alert('Импорт выполнен успешно');
    } catch (error) {
      alert('Ошибка при импорте');
    }
  };

  const handleDeleteEquipment = async (equipmentId: string, inventoryNumber: string) => {
    if (confirm(`Вы уверены, что хотите удалить оборудование "${inventoryNumber}"?`)) {
      try {
        await equipmentAPI.delete(equipmentId);
        queryClient.invalidateQueries({ queryKey: ['equipment'] });
      } catch (error) {
        alert('Ошибка при удалении оборудования');
      }
    }
  };

  const handleUnassignEquipment = async (equipmentId: string, inventoryNumber: string) => {
    if (confirm(`Открепить оборудование "${inventoryNumber}" от сотрудника?`)) {
      try {
        await equipmentAPI.update(equipmentId, {
          assignedToId: null,
          status: 'AVAILABLE'
        });
        queryClient.invalidateQueries({ queryKey: ['equipment'] });
      } catch (error) {
        alert('Ошибка при откреплении оборудования');
      }
    }
  };

  const getStatusLabel = (status: string) => {
    const statusLabels: Record<string, string> = {
      AVAILABLE: 'Доступно',
      IN_USE: 'В использовании',
      IN_REPAIR: 'В ремонте',
      RETIRED: 'Списано',
      LOST: 'Утеряно',
    };
    return statusLabels[status] || status;
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Оборудование</h1>
        <div className="page-actions">
          <select value={sort} onChange={e => setSort(e.target.value as any)} className="sort-select" title="Сортировка оборудования">
            <option value="newest">Сначала новые</option>
            <option value="oldest">Сначала старые</option>
          </select>
          <button className="btn btn-secondary" onClick={handleExport}>
            Экспорт в Excel
          </button>
          <label className="btn btn-secondary import-label">
            Импорт из Excel
            <input type="file" accept=".xlsx,.xls" onChange={handleImport} className="import-input" />
          </label>
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            Добавить оборудование
          </button>
        </div>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Инв. №</th>
              <th>Название</th>
              <th>Категория</th>
              <th>Тип</th>
              <th>Модель</th>
              <th>Статус</th>
              <th>Закреплен за</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {equipment?.map((item: any) => (
              <tr key={item.id}>
                <td>{item.inventoryNumber}</td>
                <td>
                  <a 
                    href="#" 
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/equipment/${item.id}`);
                    }}
                    className="equipment-link"
                  >
                    {item.name}
                  </a>
                </td>
                <td>{item.category || '-'}</td>
                <td>{item.type}</td>
                <td>{item.model}</td>
                <td>{getStatusLabel(item.status)}</td>
                <td>
                  {item.assignedTo ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}` : '-'}
                </td>
                <td>
                  <div className="action-buttons">
                    <button 
                      className="btn btn-secondary action-button"
                      onClick={() => {
                        setEditingEquipment(item);
                        setIsModalOpen(true);
                      }}
                      title="Редактировать оборудование"
                    >
                      Редактировать
                    </button>
                    {item.assignedTo && item.status === 'IN_USE' && (
                      <button 
                        className="btn btn-warning action-button"
                        onClick={() => handleUnassignEquipment(item.id, item.inventoryNumber)}
                        title="Открепить от сотрудника"
                      >
                        Открепить
                      </button>
                    )}
                    <button 
                      className="btn btn-danger action-button"
                      onClick={() => handleDeleteEquipment(item.id, item.inventoryNumber)}
                      title="Удалить оборудование"
                    >
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EquipmentModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEquipment(null);
        }}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['equipment'] });
          setEditingEquipment(null);
        }}
        equipment={editingEquipment}
      />
    </div>
  );
}
