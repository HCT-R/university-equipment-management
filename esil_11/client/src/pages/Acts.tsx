import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { actAPI } from '../api/api';
import { ActModal } from '../components/ActModal';

export default function Acts() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const { data: acts, isLoading, refetch } = useQuery({
    queryKey: ['acts'],
    queryFn: () => actAPI.getAll().then((res) => res.data),
  });

  const handleExportWord = async (actId: string, actNumber: string) => {
    try {
      const response = await actAPI.exportWord(actId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `act-${actNumber}.docx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      alert('Ошибка при экспорте акта');
    }
  };

  const handlePreview = (actId: string) => {
    const token = localStorage.getItem('token');
    const url = `http://localhost:5000/api/acts/${actId}/preview?token=${token}`;
    window.open(url, '_blank');
  };

  const handleDeleteAct = async (actId: string, actNumber: string) => {
    if (confirm(`Вы уверены, что хотите удалить акт №${actNumber}?`)) {
      try {
        await actAPI.delete(actId);
        refetch();
      } catch (error) {
        alert('Ошибка при удалении акта');
      }
    }
  };

  const getActTypeLabel = (type: string) => {
    const labels: any = {
      TRANSFER: 'Передача',
      RETURN: 'Возврат',
      WRITE_OFF: 'Списание',
      REPAIR: 'Ремонт',
    };
    return labels[type] || type;
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <h1>Акты передачи</h1>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          Создать акт
        </button>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Номер</th>
              <th>Тип</th>
              <th>Дата</th>
              <th>Получатель</th>
              <th>Оборудование</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {acts?.map((act: any) => (
              <tr key={act.id}>
                <td>{act.actNumber}</td>
                <td>{getActTypeLabel(act.actType)}</td>
                <td>{new Date(act.actDate).toLocaleDateString('ru-RU')}</td>
                <td>
                  {act.receiver.firstName} {act.receiver.lastName}
                </td>
                <td>{act.equipment.length} шт.</td>
                <td>
                  <div className="action-buttons">
                    <button
                      className="btn btn-secondary action-button"
                      onClick={() => handlePreview(act.id)}
                      title="Просмотр и печать"
                    >
                      Печать
                    </button>
                    <button
                      className="btn btn-secondary action-button"
                      onClick={() => handleExportWord(act.id, act.actNumber)}
                      title="Скачать Word"
                    >
                      Word
                    </button>
                    <button
                      className="btn btn-danger action-button"
                      onClick={() => handleDeleteAct(act.id, act.actNumber)}
                      title="Удалить акт"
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

      <ActModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => refetch()}
      />
    </div>
  );
}
