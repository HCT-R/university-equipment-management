import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { equipmentAPI, importExportAPI } from '../api/api';
import { EquipmentModal } from '../components/EquipmentModal';

export default function Equipment() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: equipment, isLoading } = useQuery({
    queryKey: ['equipment'],
    queryFn: () => equipmentAPI.getAll().then((res) => res.data),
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

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <h1>Оборудование</h1>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-secondary" onClick={handleExport}>
            Экспорт в Excel
          </button>
          <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            Импорт из Excel
            <input type="file" accept=".xlsx,.xls" onChange={handleImport} style={{ display: 'none' }} />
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
                <td>{item.name}</td>
                <td>{item.type}</td>
                <td>{item.model}</td>
                <td>{item.status}</td>
                <td>
                  {item.assignedTo ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}` : '-'}
                </td>
                <td>
                  <div className="action-buttons">
                    <button className="btn btn-secondary action-button">
                      Редактировать
                    </button>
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
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['equipment'] })}
      />
    </div>
  );
}
