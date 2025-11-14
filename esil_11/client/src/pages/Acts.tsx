import { useQuery } from '@tanstack/react-query';
import { actAPI } from '../api/api';

export default function Acts() {
  const { data: acts, isLoading } = useQuery({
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

  if (isLoading) return <div className="loading">Загрузка...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <h1>Акты передачи</h1>
        <button className="btn btn-primary">➕ Создать акт</button>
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
                <td>{act.actType}</td>
                <td>{new Date(act.actDate).toLocaleDateString('ru-RU')}</td>
                <td>
                  {act.receiver.firstName} {act.receiver.lastName}
                </td>
                <td>{act.equipment.length} шт.</td>
                <td>
                  <button
                    className="btn btn-secondary"
                    style={{ fontSize: '12px', padding: '5px 10px' }}
                    onClick={() => handleExportWord(act.id, act.actNumber)}
                  >
                    📝 Word
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
