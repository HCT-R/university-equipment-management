import { useState, useRef, useEffect } from 'react';
import { api, equipmentAPI } from '../api/api';
import './Modal.css';

interface EquipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (equipmentId?: string) => void;
  equipment?: any;
}

export const EquipmentModal = ({ isOpen, onClose, onSuccess, equipment }: EquipmentModalProps) => {
  const [formData, setFormData] = useState({
    inventoryNumber: '',
    name: '',
    category: '',
    type: 'LAPTOP',
    model: '',
    serialNumber: '',
    manufacturer: '',
    purchaseDate: '',
    price: '',
    status: 'AVAILABLE',
    description: '',
  });
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Обновляем форму при изменении equipment
  useEffect(() => {
    if (equipment) {
      setFormData({
        inventoryNumber: equipment.inventoryNumber || '',
        name: equipment.name || '',
        category: equipment.category || '',
        type: equipment.type || 'LAPTOP',
        model: equipment.model || '',
        serialNumber: equipment.serialNumber || '',
        manufacturer: equipment.manufacturer || '',
        purchaseDate: equipment.purchaseDate ? new Date(equipment.purchaseDate).toISOString().split('T')[0] : '',
        price: equipment.price || '',
        status: equipment.status || 'AVAILABLE',
        description: equipment.description || '',
      });
      setImagePreview(equipment.imageUrl || null);
    } else {
      setFormData({
        inventoryNumber: '',
        name: '',
        category: '',
        type: 'LAPTOP',
        model: '',
        serialNumber: '',
        manufacturer: '',
        purchaseDate: '',
        price: '',
        status: 'AVAILABLE',
        description: '',
      });
      setImagePreview(null);
    }
    setImageFile(null);
  }, [equipment, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.name === 'price' ? (e.target.value ? parseFloat(e.target.value) : '') : e.target.value;
    setFormData({
      ...formData,
      [e.target.name]: value,
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const submitData = {
        ...formData,
        price: formData.price ? parseFloat(formData.price as any) : null,
        purchaseDate: formData.purchaseDate ? new Date(formData.purchaseDate).toISOString() : null,
      };

      let savedEquipment;
      if (equipment) {
        const response = await api.put(`/equipment/${equipment.id}`, submitData);
        savedEquipment = response.data;
      } else {
        const response = await api.post('/equipment', submitData);
        savedEquipment = response.data;
      }

      // Загрузка фото если выбрано
      if (imageFile && savedEquipment?.id) {
        await equipmentAPI.uploadImage(savedEquipment.id, imageFile);
      }

      onSuccess(savedEquipment?.id);
      handleClose();
    } catch (error: any) {
      console.error('Failed to save equipment:', error);
      alert(error.response?.data?.error || 'Ошибка при сохранении оборудования');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFormData({
      inventoryNumber: '',
      name: '',
      category: '',
      type: 'LAPTOP',
      model: '',
      serialNumber: '',
      manufacturer: '',
      purchaseDate: '',
      price: '',
      status: 'AVAILABLE',
      description: '',
    });
    setImageFile(null);
    setImagePreview(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{equipment ? 'Редактировать оборудование' : 'Добавить оборудование'}</h2>
          <button className="close-button" onClick={handleClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="inventoryNumber">Инвентарный номер *</label>
            <input
              id="inventoryNumber"
              type="text"
              name="inventoryNumber"
              value={formData.inventoryNumber}
              onChange={handleChange}
              required
              placeholder="INV-001"
            />
          </div>

          <div className="form-group">
            <label htmlFor="name">Наименование *</label>
            <input
              id="name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="Ноутбук Dell Latitude"
            />
          </div>

          <div className="form-group">
            <label htmlFor="category">Категория</label>
            <input
              id="category"
              type="text"
              name="category"
              value={formData.category}
              onChange={handleChange}
              placeholder="Вычислительная техника"
            />
          </div>

          <div className="form-group">
            <label htmlFor="type">Тип оборудования *</label>
            <select
              id="type"
              name="type"
              value={formData.type}
              onChange={handleChange}
              required
              title="Выберите тип оборудования"
            >
              <option value="LAPTOP">Ноутбук</option>
              <option value="DESKTOP">Настольный ПК</option>
              <option value="MONITOR">Монитор</option>
              <option value="PRINTER">Принтер</option>
              <option value="SCANNER">Сканер</option>
              <option value="PROJECTOR">Проектор</option>
              <option value="SERVER">Сервер</option>
              <option value="ROUTER">Маршрутизатор</option>
              <option value="SWITCH">Коммутатор</option>
              <option value="UPS">ИБП</option>
              <option value="OTHER">Другое</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="model">Модель</label>
            <input
              id="model"
              type="text"
              name="model"
              value={formData.model}
              onChange={handleChange}
              placeholder="Latitude 5520"
            />
          </div>

          <div className="form-group">
            <label htmlFor="serialNumber">Серийный номер</label>
            <input
              id="serialNumber"
              type="text"
              name="serialNumber"
              value={formData.serialNumber}
              onChange={handleChange}
              placeholder="SN123456789"
            />
          </div>

          <div className="form-group">
            <label htmlFor="manufacturer">Производитель</label>
            <input
              id="manufacturer"
              type="text"
              name="manufacturer"
              value={formData.manufacturer}
              onChange={handleChange}
              placeholder="Dell"
            />
          </div>

          <div className="form-group">
            <label htmlFor="purchaseDate">Дата приобретения</label>
            <input
              id="purchaseDate"
              type="date"
              name="purchaseDate"
              value={formData.purchaseDate}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="price">Цена (тг)</label>
            <input
              id="price"
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              placeholder="250000"
              step="0.01"
              min="0"
            />
          </div>

          <div className="form-group">
            <label htmlFor="status">Статус *</label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              required
              title="Выберите статус"
            >
              <option value="AVAILABLE">Доступно</option>
              <option value="IN_USE">В использовании</option>
              <option value="IN_REPAIR">В ремонте</option>
              <option value="RETIRED">Списано</option>
              <option value="LOST">Утеряно</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="description">Описание</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={3}
              placeholder="Дополнительная информация"
            />
          </div>

          <div className="form-group">
            <label>Фото оборудования</label>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleImageChange}
              className="file-input-hidden"
              title="Выберите изображение оборудования"
            />
            <div className="file-upload-container">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="file-upload-button"
              >
                {imagePreview ? 'Изменить фото' : 'Выбрать фото'}
              </button>
              {imageFile && <span className="file-name-text">{imageFile.name}</span>}
            </div>
            {imagePreview && (
              <div className="image-preview-container">
                <img
                  src={imagePreview.startsWith('data:') ? imagePreview : `http://localhost:5000${imagePreview}`}
                  alt="Preview"
                  className="image-preview"
                />
              </div>
            )}
          </div>

          <div className="modal-actions">
            <button type="button" onClick={handleClose} disabled={loading}>
              Отмена
            </button>
            <button type="submit" disabled={loading}>
              {loading ? 'Сохранение...' : equipment ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
