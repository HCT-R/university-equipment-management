import { useState, useRef, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { equipmentAPI } from '../api/api';
import axios from 'axios';
import './EquipmentDetail.css';

interface EquipmentImage {
  id: string;
  imageUrl: string;
  isPrimary: boolean;
  createdAt: string;
}

interface Equipment {
  id: string;
  inventoryNumber: string;
  name: string;
  category?: string;
  type: string;
  model?: string;
  serialNumber?: string;
  manufacturer?: string;
  purchaseDate?: string;
  price?: number;
  warrantyExpiry?: string;
  repairCost?: number;
  status: string;
  description?: string;
  imageUrl?: string;
  qrCode?: string;
  images?: EquipmentImage[];
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    middleName?: string;
    department: string;
    position: string;
    phone?: string;
  };
  history: Array<{
    id: string;
    action: string;
    date: string;
    notes?: string;
    fromLocation?: string;
    toLocation?: string;
  }>;
}

export default function EquipmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const { data: equipment, isLoading } = useQuery<Equipment>({
    queryKey: ['equipment', id],
    queryFn: () => equipmentAPI.getById(id!).then(res => res.data),
    enabled: !!id,
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const formData = new FormData();
    Array.from(files).forEach(file => {
      formData.append('images', file);
    });

    setUploading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `/api/equipment/${id}/images`,
        formData,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      queryClient.invalidateQueries({ queryKey: ['equipment', id] });
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      alert('Ошибка при загрузке изображений');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!confirm('Удалить это изображение?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`/api/equipment/${id}/images/${imageId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      queryClient.invalidateQueries({ queryKey: ['equipment', id] });
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      setSelectedImageIndex(0);
    } catch (error) {
      alert('Ошибка при удалении изображения');
    }
  };

  const handleSetPrimaryImage = async (imageId: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `/api/equipment/${id}/images/${imageId}/primary`,
        {},
        {
          headers: { 'Authorization': `Bearer ${token}` },
        }
      );
      queryClient.invalidateQueries({ queryKey: ['equipment', id] });
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
    } catch (error) {
      alert('Ошибка при установке основного изображения');
    }
  };

  const handlePrintQR = useCallback(() => {
    if (!equipment) return;
    const printWindow = window.open('', '_blank', 'width=400,height=500');
    if (!printWindow) return;

    // Приоритет: сохранённый QR из БД (base64 PNG), fallback — SVG из DOM
    let qrHtml: string;
    if (equipment.qrCode) {
      qrHtml = `<img src="${equipment.qrCode}" alt="QR" style="width:45mm;height:45mm;" />`;
    } else {
      const qrSvg = document.getElementById('equipment-qr-svg');
      qrHtml = qrSvg ? qrSvg.outerHTML : '';
    }

    printWindow.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>QR - ${equipment.inventoryNumber}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
  .label { text-align: center; padding: 12mm; width: 60mm; }
  .label svg { width: 45mm; height: 45mm; }
  .label img { width: 45mm; height: 45mm; image-rendering: pixelated; }
  .inv-number { font-size: 14pt; font-weight: bold; margin-top: 3mm; }
  .eq-name { font-size: 9pt; color: #333; margin-top: 2mm; word-break: break-word; }
  .eq-model { font-size: 8pt; color: #666; margin-top: 1mm; }
  @media print { body { margin: 0; } @page { size: 62mm auto; margin: 0; } }
</style></head><body>
<div class="label">
  ${qrHtml}
  <div class="inv-number">${equipment.inventoryNumber}</div>
  <div class="eq-name">${equipment.name}</div>
  ${equipment.model ? `<div class="eq-model">${equipment.model}</div>` : ''}
</div>
<script>window.onload=function(){window.print();window.onafterprint=function(){window.close();}}<\/script>
</body></html>`);
    printWindow.document.close();
  }, [equipment]);

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      AVAILABLE: 'Доступно',
      IN_USE: 'В использовании',
      MAINTENANCE: 'На обслуживании',
      REPAIR: 'В ремонте',
      RETIRED: 'Списано',
    };
    return labels[status] || status;
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      LAPTOP: 'Ноутбук',
      DESKTOP: 'Настольный ПК',
      PRINTER: 'Принтер',
      SCANNER: 'Сканер',
      MONITOR: 'Монитор',
      OTHER: 'Другое',
    };
    return labels[type] || type;
  };

  if (isLoading) return <div className="loading">Загрузка...</div>;
  if (!equipment) return <div className="error">Оборудование не найдено</div>;

  const images = equipment.images || [];
  const currentImage = images[selectedImageIndex];

  // Если нет записей в images, но есть старое imageUrl, показываем его
  const hasLegacyImage = !images.length && equipment.imageUrl;

  return (
    <div className="equipment-detail">
      <div className="detail-header">
        <button className="btn-back" onClick={() => navigate('/equipment')}>
          ← Назад
        </button>
        <h1>{equipment.name}</h1>
      </div>

      <div className="detail-content">
        <div className="detail-main">
          <div className="image-section">
            {images.length > 0 ? (
              <>
                <div className="equipment-image-container">
                  <img
                    src={currentImage.imageUrl}
                    alt={equipment.name}
                    className="equipment-image"
                  />
                  <button
                    className="btn-delete-image"
                    onClick={() => handleDeleteImage(currentImage.id)}
                    title="Удалить изображение"
                  >
                    ×
                  </button>
                  {!currentImage.isPrimary && (
                    <button
                      className="btn-set-primary"
                      onClick={() => handleSetPrimaryImage(currentImage.id)}
                      title="Сделать основным"
                    >
                      ★
                    </button>
                  )}
                  {currentImage.isPrimary && (
                    <span className="primary-badge" title="Основное изображение">★</span>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="image-thumbnails">
                    {images.map((img, index) => (
                      <div
                        key={img.id}
                        className={`thumbnail ${index === selectedImageIndex ? 'active' : ''} ${img.isPrimary ? 'primary' : ''}`}
                        onClick={() => setSelectedImageIndex(index)}
                      >
                        <img src={img.imageUrl} alt={`${equipment.name} ${index + 1}`} />
                        {img.isPrimary && <span className="thumbnail-star">★</span>}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : hasLegacyImage ? (
              <div className="equipment-image-container">
                <img
                  src={equipment.imageUrl}
                  alt={equipment.name}
                  className="equipment-image"
                />
              </div>
            ) : (
              <div className="equipment-image-placeholder">
                <span>Нет изображений</span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="file-input-hidden"
              aria-label="Загрузить изображения оборудования"
            />
            <div className="image-upload-controls">
              <button
                className="btn-upload"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Загрузка...' : images.length > 0 ? 'Добавить фото' : 'Загрузить фото'}
              </button>
              {images.length > 0 && (
                <span className="image-count">{images.length} фото</span>
              )}
            </div>
          </div>

          <div className="info-section">
            <div className="info-grid">
              <div className="info-item">
                <label>Инвентарный номер</label>
                <span>{equipment.inventoryNumber}</span>
              </div>

              <div className="info-item">
                <label>Цена покупки</label>
                <span>{equipment.price ? `$${equipment.price.toFixed(2)}` : '-'}</span>
              </div>

              <div className="info-item">
                <label>Тип</label>
                <span>{getTypeLabel(equipment.type)}</span>
              </div>

              <div className="info-item">
                <label>Стоимость ремонта</label>
                <span>{equipment.repairCost ? `$${equipment.repairCost.toFixed(2)}` : '-'}</span>
              </div>

              <div className="info-item">
                <label>Категория</label>
                <span>{equipment.category || '-'}</span>
              </div>

              <div className="info-item">
                <label>Статус</label>
                <span className={`status-badge status-${equipment.status.toLowerCase()}`}>
                  {getStatusLabel(equipment.status)}
                </span>
              </div>

              <div className="info-item">
                <label>Модель</label>
                <span>{equipment.model || '-'}</span>
              </div>

              <div className="info-item">
                <label>Серийный номер</label>
                <span>{equipment.serialNumber || '-'}</span>
              </div>

              <div className="info-item">
                <label>Производитель</label>
                <span>{equipment.manufacturer || '-'}</span>
              </div>

              <div className="info-item">
                <label>Дата покупки</label>
                <span>
                  {equipment.purchaseDate
                    ? new Date(equipment.purchaseDate).toLocaleDateString('ru-RU')
                    : '-'}
                </span>
              </div>

              <div className="info-item">
                <label>Окончание гарантии</label>
                <span>
                  {equipment.warrantyExpiry
                    ? new Date(equipment.warrantyExpiry).toLocaleDateString('ru-RU')
                    : '-'}
                </span>
              </div>

              {equipment.assignedTo && (
                <div className="info-item full-width">
                  <label>Закреплено за</label>
                  <div className="assignee-info">
                    <div>
                      <strong>
                        {equipment.assignedTo.lastName} {equipment.assignedTo.firstName}{' '}
                        {equipment.assignedTo.middleName}
                      </strong>
                    </div>
                    <div>{equipment.assignedTo.position}</div>
                    <div>{equipment.assignedTo.department}</div>
                    {equipment.assignedTo.phone && <div>{equipment.assignedTo.phone}</div>}
                  </div>
                </div>
              )}
            </div>

            {equipment.description && (
              <div className="description-section">
                <label>Описание</label>
                <p>{equipment.description}</p>
              </div>
            )}
          </div>
        </div>

        <div className="detail-sidebar">
          <div className="qr-section">
            <h3>QR-код оборудования</h3>
            <div className="qr-code-wrapper">
              {equipment.qrCode ? (
                <img
                  src={equipment.qrCode}
                  alt={`QR: ${equipment.inventoryNumber}`}
                  className="qr-code-image"
                />
              ) : (
                <QRCodeSVG
                  id="equipment-qr-svg"
                  value={equipment.inventoryNumber}
                  size={200}
                  level="H"
                  marginSize={1}
                />
              )}
            </div>
            <div className="qr-inventory-number">{equipment.inventoryNumber}</div>
            <button className="btn-print-qr" onClick={handlePrintQR}>
              Распечатать QR
            </button>
          </div>

          <div className="history-section">
            <h3>История изменений</h3>
            {equipment.history && equipment.history.length > 0 ? (
              <div className="history-list">
                {equipment.history.map(item => (
                  <div key={item.id} className="history-item">
                    <div className="history-date">
                      {new Date(item.date).toLocaleString('ru-RU')}
                    </div>
                    <div className="history-action">{item.action}</div>
                    {(item.fromLocation || item.toLocation) && (
                      <div className="history-location">
                        {item.fromLocation && <span className="location-from">{item.fromLocation}</span>}
                        {item.fromLocation && item.toLocation && <span className="location-arrow"> → </span>}
                        {item.toLocation && <span className="location-to">{item.toLocation}</span>}
                      </div>
                    )}
                    {item.notes && <div className="history-notes">{item.notes}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="no-history">История пуста</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
