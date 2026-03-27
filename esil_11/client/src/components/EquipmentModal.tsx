import { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, equipmentAPI, employeeAPI } from '../api/api';
import './Modal.css';
import './EquipmentModal.css';

/* ═══════════════════════════════════════
   Константы
   ═══════════════════════════════════════ */
const CATEGORIES = [
  'Компьютеры и ноутбуки',
  'Оргтехника',
  'Мониторы и дисплеи',
  'Сетевое оборудование',
  'Серверное оборудование',
  'Периферия',
  'Электропитание',
  'Мультимедиа',
  'Другое',
];

const EQUIPMENT_TYPES: { code: string; label: string; icon: string }[] = [
  { code: 'LAPTOP',    label: 'Ноутбук',    icon: 'NB' },
  { code: 'DESKTOP',   label: 'ПК',         icon: 'PC' },
  { code: 'MONITOR',   label: 'Монитор',    icon: 'MN' },
  { code: 'PRINTER',   label: 'Принтер',    icon: 'PR' },
  { code: 'SCANNER',   label: 'Сканер',     icon: 'SC' },
  { code: 'PROJECTOR', label: 'Проектор',   icon: 'PJ' },
  { code: 'SERVER',    label: 'Сервер',     icon: 'SV' },
  { code: 'ROUTER',    label: 'Роутер',     icon: 'RT' },
  { code: 'SWITCH',    label: 'Коммутатор', icon: 'SW' },
  { code: 'UPS',       label: 'ИБП',        icon: 'UP' },
  { code: 'OTHER',     label: 'Другое',     icon: '...' },
];

/** Dynamic spec fields per type */
const TYPE_SPECS: Record<string, { key: string; label: string; placeholder: string }[]> = {
  LAPTOP:  [
    { key: 'cpu', label: 'Процессор', placeholder: 'Intel Core i5-1235U' },
    { key: 'ram', label: 'Оперативная память', placeholder: '16 ГБ' },
    { key: 'storage', label: 'Накопитель', placeholder: 'SSD 512 ГБ' },
    { key: 'display', label: 'Дисплей', placeholder: '15.6" FHD IPS' },
  ],
  DESKTOP: [
    { key: 'cpu', label: 'Процессор', placeholder: 'AMD Ryzen 5 5600' },
    { key: 'ram', label: 'Оперативная память', placeholder: '16 ГБ' },
    { key: 'storage', label: 'Накопитель', placeholder: 'SSD 256 ГБ + HDD 1 ТБ' },
    { key: 'gpu', label: 'Видеокарта', placeholder: 'Интегрированная' },
  ],
  PRINTER: [
    { key: 'printType', label: 'Тип печати', placeholder: 'Лазерная / Струйная' },
    { key: 'cartridge', label: 'Картридж', placeholder: 'TK-1170' },
    { key: 'format', label: 'Формат', placeholder: 'A4' },
    { key: 'duplex', label: 'Дуплекс', placeholder: 'Да / Нет' },
  ],
  MONITOR: [
    { key: 'diagonal', label: 'Диагональ', placeholder: '27"' },
    { key: 'resolution', label: 'Разрешение', placeholder: '2560x1440' },
    { key: 'panel', label: 'Тип матрицы', placeholder: 'IPS' },
  ],
  SERVER: [
    { key: 'cpu', label: 'Процессор', placeholder: 'Xeon E-2388G' },
    { key: 'ram', label: 'Оперативная память', placeholder: '64 ГБ ECC' },
    { key: 'storage', label: 'Накопители', placeholder: '2x SSD 960 ГБ RAID 1' },
    { key: 'formFactor', label: 'Форм-фактор', placeholder: '1U / Tower' },
  ],
  SCANNER: [
    { key: 'scanType', label: 'Тип сканера', placeholder: 'Планшетный / Протяжной' },
    { key: 'resolution', label: 'Разрешение', placeholder: '600x600 dpi' },
    { key: 'format', label: 'Формат', placeholder: 'A4' },
  ],
  UPS: [
    { key: 'power', label: 'Мощность', placeholder: '1500 ВА / 900 Вт' },
    { key: 'batteryTime', label: 'Время работы', placeholder: '15 мин при 50% нагрузке' },
  ],
};

const LOCATIONS = [
  'Корпус A, 1 этаж', 'Корпус A, 2 этаж', 'Корпус A, 3 этаж',
  'Корпус B, 1 этаж', 'Корпус B, 2 этаж',
  'Серверная', 'Библиотека', 'Актовый зал', 'Склад',
];

function formatPrice(v: string | number): string {
  const n = typeof v === 'string' ? parseInt(v.replace(/\D/g, ''), 10) : v;
  if (!n && n !== 0) return '';
  return n.toLocaleString('ru-RU');
}

function todayStr() { return new Date().toISOString().split('T')[0]; }
function yesterdayStr() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
}

/* ═══════════════════════════════════════
   Component
   ═══════════════════════════════════════ */
interface EquipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (equipmentId?: string) => void;
  equipment?: any;
}

export const EquipmentModal = ({ isOpen, onClose, onSuccess, equipment }: EquipmentModalProps) => {
  // --- Form state ---
  const [inventoryNumber, setInventoryNumber] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('LAPTOP');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [price, setPrice] = useState('');
  const [status, setStatus] = useState('AVAILABLE');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [locationRoom, setLocationRoom] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [specs, setSpecs] = useState<Record<string, string>>({});

  // --- UI state ---
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showCatDropdown, setShowCatDropdown] = useState(false);
  const [customCat, setCustomCat] = useState('');
  const [snChecking, setSnChecking] = useState(false);
  const [snDuplicate, setSnDuplicate] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
  const [success, setSuccess] = useState<{ name: string; id: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Data queries ---
  const { data: allEquipment } = useQuery({
    queryKey: ['equipment'],
    queryFn: () => equipmentAPI.getAll().then(r => r.data),
    enabled: isOpen,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees-modal'],
    queryFn: () => employeeAPI.getAll({ status: 'active', limit: '1000' }).then(r => r.data?.data || r.data),
    enabled: isOpen,
  });

  const filteredEmployees = useMemo(() => {
    if (!employees) return [];
    const active = employees.filter((e: any) => e.status !== 'DISMISSED');
    if (!empSearch) return active;
    const q = empSearch.toLowerCase();
    return active.filter((e: any) =>
      `${e.firstName} ${e.lastName} ${e.middleName || ''} ${e.department || ''}`.toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  // --- SN duplicate check ---
  useEffect(() => {
    if (!serialNumber || serialNumber.length < 3 || !allEquipment) {
      setSnDuplicate(false);
      return;
    }
    const timer = setTimeout(() => {
      setSnChecking(true);
      const dup = allEquipment.some((e: any) =>
        e.serialNumber?.toLowerCase() === serialNumber.toLowerCase() &&
        (!equipment || e.id !== equipment.id)
      );
      setSnDuplicate(dup);
      setSnChecking(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [serialNumber, allEquipment, equipment]);

  // --- Auto-status based on assignment ---
  useEffect(() => {
    if (!equipment) {
      setStatus(assignedToId ? 'IN_USE' : 'AVAILABLE');
    }
  }, [assignedToId, equipment]);

  // --- Populate form on edit / reset on open ---
  useEffect(() => {
    if (equipment) {
      setInventoryNumber(equipment.inventoryNumber || '');
      setName(equipment.name || '');
      setCategory(equipment.category || '');
      setType(equipment.type || 'LAPTOP');
      setModel(equipment.model || '');
      setSerialNumber(equipment.serialNumber || '');
      setManufacturer(equipment.manufacturer || '');
      setPurchaseDate(equipment.purchaseDate ? new Date(equipment.purchaseDate).toISOString().split('T')[0] : '');
      setPrice(equipment.price ? String(equipment.price) : '');
      setStatus(equipment.status || 'AVAILABLE');
      setDescription(equipment.description || '');
      setAssignedToId(equipment.assignedToId || '');
      setImagePreview(equipment.imageUrl || null);
      // Try to parse location from description or history
      setLocation('');
      setLocationRoom('');
      setSpecs({});
    } else {
      resetForm();
    }
    setImageFile(null);
    setSuccess(null);
  }, [equipment, isOpen]);

  const resetForm = () => {
    setInventoryNumber('');
    setName('');
    setCategory('');
    setType('LAPTOP');
    setModel('');
    setSerialNumber('');
    setManufacturer('');
    setPurchaseDate('');
    setPrice('');
    setStatus('AVAILABLE');
    setDescription('');
    setLocation('');
    setLocationRoom('');
    setAssignedToId('');
    setSpecs({});
    setImageFile(null);
    setImagePreview(null);
    setEmpSearch('');
    setCustomCat('');
  };

  // --- Handlers ---
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    setPrice(raw);
  };

  const handleSpecChange = (key: string, value: string) => {
    setSpecs(prev => ({ ...prev, [key]: value }));
  };

  const buildDescription = () => {
    const parts: string[] = [];
    if (description) parts.push(description);
    // Add specs
    const typeSpecs = TYPE_SPECS[type] || [];
    for (const s of typeSpecs) {
      if (specs[s.key]) parts.push(`${s.label}: ${specs[s.key]}`);
    }
    // Add location
    const loc = [location, locationRoom].filter(Boolean).join(', ');
    if (loc) parts.push(`Местоположение: ${loc}`);
    return parts.join('\n') || description;
  };

  const generateInvNumber = () => {
    const year = new Date().getFullYear();
    const count = (allEquipment?.length || 0) + 1;
    return `INV-${year}-${String(count).padStart(4, '0')}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const invNum = inventoryNumber || generateInvNumber();
      const fullDescription = buildDescription();

      const submitData: any = {
        inventoryNumber: invNum,
        name,
        category: category || null,
        type,
        model: model || null,
        serialNumber: serialNumber || null,
        manufacturer: manufacturer || null,
        purchaseDate: purchaseDate ? new Date(purchaseDate).toISOString() : null,
        price: price ? parseFloat(price) : null,
        status,
        description: fullDescription || null,
      };

      // Assign employee if selected (only for new)
      if (assignedToId && !equipment) {
        submitData.assignedToId = assignedToId;
        submitData.status = 'IN_USE';
      }

      let savedEquipment;
      if (equipment) {
        const response = await api.put(`/equipment/${equipment.id}`, submitData);
        savedEquipment = response.data;
      } else {
        const response = await api.post('/equipment', submitData);
        savedEquipment = response.data;
      }

      // Upload photo
      if (imageFile && savedEquipment?.id) {
        await equipmentAPI.uploadImage(savedEquipment.id, imageFile);
      }

      // Assign equipment to employee if needed (for new)
      if (assignedToId && !equipment && savedEquipment?.id) {
        try {
          await equipmentAPI.assign(savedEquipment.id, assignedToId);
        } catch { /* assignment already done via submitData */ }
      }

      if (equipment) {
        // Edit mode - just close
        onSuccess(savedEquipment?.id);
        handleClose();
      } else {
        // Create mode - show success
        setSuccess({ name: name || invNum, id: savedEquipment.id });
        onSuccess(savedEquipment?.id);
      }
    } catch (error: any) {
      console.error('Failed to save equipment:', error);
      alert(error.response?.data?.error || 'Ошибка при сохранении оборудования');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    resetForm();
    setSuccess(null);
    onClose();
  };

  const handleSuccessAction = (action: 'open' | 'transfer' | 'another') => {
    if (!success) return;
    const id = success.id;
    if (action === 'open') {
      handleClose();
      window.location.href = `/equipment/${id}`;
    } else if (action === 'transfer') {
      handleClose();
      // Navigate handled by parent
    } else {
      resetForm();
      setSuccess(null);
    }
  };

  if (!isOpen) return null;

  /* ═══════ Success Screen ═══════ */
  if (success) {
    return (
      <div className="modal-overlay eqm-modal" onClick={handleClose}>
        <div className="modal-content" onClick={e => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Готово!</h2>
            <button className="close-button" onClick={handleClose}>×</button>
          </div>
          <div className="eqm-success">
            <div className="eqm-success-icon">✓</div>
            <div className="eqm-success-title">Оборудование добавлено</div>
            <div className="eqm-success-sub">{success.name}</div>
            <div className="eqm-success-btns">
              <button className="btn btn-primary" onClick={() => handleSuccessAction('open')}>
                Открыть карточку
              </button>
              <button className="btn btn-secondary" onClick={() => handleSuccessAction('another')}>
                + Добавить ещё
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════ Form ═══════ */
  const typeSpecs = TYPE_SPECS[type] || [];

  return (
    <div className="modal-overlay eqm-modal" onClick={handleClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{equipment ? 'Редактировать оборудование' : '+ Новое оборудование'}</h2>
          <button className="close-button" onClick={handleClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="eqm-form">

          {/* ═══ SECTION: Основное ═══ */}
          <div className="eqm-section">
            <div className="eqm-section-title">
              <span className="eqm-section-icon">#</span> Основное
            </div>

            {/* Inventory number */}
            <div className="form-group">
              <label htmlFor="eqm-inv">Инвентарный номер</label>
              <input
                id="eqm-inv"
                type="text"
                value={inventoryNumber}
                onChange={e => setInventoryNumber(e.target.value)}
                placeholder={`Авто: ${generateInvNumber()}`}
              />
              <div className="eqm-inv-hint">Оставьте пустым для автогенерации</div>
            </div>

            {/* Name */}
            <div className="form-group">
              <label htmlFor="eqm-name">Наименование *</label>
              <input
                id="eqm-name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                placeholder="Ноутбук Dell Latitude 5540"
              />
            </div>

            {/* Category dropdown */}
            <div className="form-group">
              <label>Категория</label>
              <div className="eqm-category-wrap">
                <input
                  type="text"
                  className="eqm-category-input"
                  value={category}
                  readOnly
                  onClick={() => setShowCatDropdown(v => !v)}
                  placeholder="Выберите категорию"
                />
                {showCatDropdown && (
                  <div className="eqm-category-list">
                    {CATEGORIES.map(c => (
                      <div
                        key={c}
                        className={`eqm-category-item ${category === c ? 'active' : ''}`}
                        onClick={() => { setCategory(c); setShowCatDropdown(false); }}
                      >
                        {c}
                      </div>
                    ))}
                    {customCat ? (
                      <div className="eqm-category-add" onClick={() => { setCategory(customCat); setShowCatDropdown(false); setCustomCat(''); }}>
                        + Добавить «{customCat}»
                      </div>
                    ) : (
                      <div className="eqm-category-custom-wrap">
                        <input
                          type="text"
                          className="eqm-category-custom-input"
                          placeholder="+ Своя категория..."
                          value={customCat}
                          onChange={e => setCustomCat(e.target.value)}
                          onClick={e => e.stopPropagation()}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Type selector (visual grid) */}
            <div className="form-group">
              <label>Тип оборудования *</label>
              <div className="eqm-type-grid">
                {EQUIPMENT_TYPES.map(t => (
                  <div
                    key={t.code}
                    className={`eqm-type-btn ${type === t.code ? 'active' : ''}`}
                    onClick={() => { setType(t.code); setSpecs({}); }}
                  >
                    <span className="eqm-type-icon">{t.icon}</span>
                    <span className="eqm-type-label">{t.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ═══ SECTION: Характеристики ═══ */}
          <div className="eqm-section">
            <div className="eqm-section-title">
              <span className="eqm-section-icon">⚙</span> Характеристики
            </div>

            <div className="eqm-row-2">
              <div className="form-group">
                <label htmlFor="eqm-model">Модель</label>
                <input id="eqm-model" type="text" value={model} onChange={e => setModel(e.target.value)} placeholder="Latitude 5540" />
              </div>
              <div className="form-group">
                <label htmlFor="eqm-manufacturer">Производитель</label>
                <input id="eqm-manufacturer" type="text" value={manufacturer} onChange={e => setManufacturer(e.target.value)} placeholder="Dell" />
              </div>
            </div>

            {/* Serial number with duplicate check */}
            <div className="form-group">
              <label htmlFor="eqm-sn">Серийный номер</label>
              <input
                id="eqm-sn"
                type="text"
                value={serialNumber}
                onChange={e => setSerialNumber(e.target.value)}
                placeholder="SN-xxxxxxxxxx"
              />
              {serialNumber.length >= 3 && (
                <div className="eqm-sn-status">
                  {snChecking ? (
                    <span className="eqm-sn-checking">... Проверка...</span>
                  ) : snDuplicate ? (
                    <span className="eqm-sn-warn">! Такое устройство уже зарегистрировано</span>
                  ) : (
                    <span className="eqm-sn-ok">✓ Уникальный</span>
                  )}
                </div>
              )}
            </div>

            {/* Dynamic specs based on type */}
            {typeSpecs.length > 0 && (
              <div className="eqm-specs-grid">
                {typeSpecs.map(s => (
                  <div className="form-group" key={s.key}>
                    <label htmlFor={`spec-${s.key}`}>{s.label}</label>
                    <input
                      id={`spec-${s.key}`}
                      type="text"
                      value={specs[s.key] || ''}
                      onChange={e => handleSpecChange(s.key, e.target.value)}
                      placeholder={s.placeholder}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ═══ SECTION: Учёт ═══ */}
          <div className="eqm-section">
            <div className="eqm-section-title">
              <span className="eqm-section-icon">#</span> Учёт
            </div>

            {/* Date + quick buttons */}
            <div className="eqm-date-row">
              <div className="form-group">
                <label htmlFor="eqm-date">Дата приобретения</label>
                <input
                  id="eqm-date"
                  type="date"
                  value={purchaseDate}
                  onChange={e => setPurchaseDate(e.target.value)}
                />
              </div>
              <div className="eqm-date-btns">
                <button type="button" className="eqm-date-btn" onClick={() => setPurchaseDate(todayStr())}>Сегодня</button>
                <button type="button" className="eqm-date-btn" onClick={() => setPurchaseDate(yesterdayStr())}>Вчера</button>
              </div>
            </div>

            {/* Price with formatting */}
            <div className="form-group">
              <label htmlFor="eqm-price">Цена</label>
              <div className="eqm-price-wrap">
                <input
                  id="eqm-price"
                  type="text"
                  value={price ? formatPrice(price) : ''}
                  onChange={handlePriceChange}
                  placeholder="250 000"
                  inputMode="numeric"
                />
                {price && <span className="eqm-price-display">₸</span>}
              </div>
            </div>

            {/* Status (auto or manual in edit mode) */}
            {equipment ? (
              <div className="form-group">
                <label htmlFor="eqm-status">Статус</label>
                <select
                  id="eqm-status"
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                  title="Статус оборудования"
                >
                  <option value="AVAILABLE">Доступно</option>
                  <option value="IN_USE">В использовании</option>
                  <option value="IN_REPAIR">В ремонте</option>
                  <option value="RETIRED">Списано</option>
                  <option value="LOST">Утеряно</option>
                </select>
              </div>
            ) : (
              <div className="eqm-auto-status">
                <span className={`status-dot ${assignedToId ? 'dot-in-use' : 'dot-available'}`}></span>
                Статус: <strong>{assignedToId ? 'В использовании' : 'Доступно'}</strong>
                <span className="eqm-auto-hint">(авто)</span>
              </div>
            )}
          </div>

          {/* ═══ SECTION: Местоположение ═══ */}
          <div className="eqm-section">
            <div className="eqm-section-title">
              <span className="eqm-section-icon">○</span> Местоположение
            </div>
            <div className="eqm-location-row">
              <div className="form-group">
                <label htmlFor="eqm-loc">Корпус / зона</label>
                <select id="eqm-loc" value={location} onChange={e => setLocation(e.target.value)} title="Корпус">
                  <option value="">— Не указано —</option>
                  {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="eqm-room">Кабинет / помещение</label>
                <input
                  id="eqm-room"
                  type="text"
                  value={locationRoom}
                  onChange={e => setLocationRoom(e.target.value)}
                  placeholder="каб. 305"
                />
              </div>
            </div>
          </div>

          {/* ═══ SECTION: Закрепление (new only) ═══ */}
          {!equipment && (
            <div className="eqm-section">
              <div className="eqm-section-title">
                <span className="eqm-section-icon">—</span> Закрепить за сотрудником
              </div>
              <div className="eqm-assign-wrap">
                <input
                  className="eqm-assign-search"
                  type="text"
                  placeholder="Поиск сотрудника..."
                  value={empSearch}
                  onChange={e => setEmpSearch(e.target.value)}
                />
                <select
                  value={assignedToId}
                  onChange={e => setAssignedToId(e.target.value)}
                  title="Закрепить за сотрудником"
                >
                  <option value="">— Никому (на складе) —</option>
                  {filteredEmployees.map((e: any) => (
                    <option key={e.id} value={e.id}>
                      {e.lastName} {e.firstName} — {e.department}
                    </option>
                  ))}
                </select>
                {assignedToId && (
                  <div className="eqm-assign-badge">
                    — {(() => { const e = employees?.find((x: any) => x.id === assignedToId); return e ? `${e.lastName} ${e.firstName}` : ''; })()}
                    <button type="button" onClick={() => setAssignedToId('')} title="Убрать закрепление">✕</button>
                  </div>
                )}
                <div className="eqm-assign-info">Статус автоматически изменится на «В использовании»</div>
              </div>
            </div>
          )}

          {/* ═══ SECTION: Дополнительно ═══ */}
          <div className="eqm-section">
            <div className="eqm-section-title">
              <span className="eqm-section-icon">…</span> Дополнительно
            </div>

            {/* Description */}
            <div className="form-group">
              <label htmlFor="eqm-desc">Описание / заметки</label>
              <textarea
                id="eqm-desc"
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={2}
                placeholder="Дополнительная информация..."
              />
            </div>

            {/* Photo */}
            <div className="form-group">
              <label>Фото оборудования</label>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageChange}
                hidden
                title="Выберите фото"
              />
              <div
                className={`eqm-photo-area ${imagePreview ? 'has-image' : ''}`}
                onClick={() => !imagePreview && fileInputRef.current?.click()}
              >
                {imagePreview ? (
                  <>
                    <img
                      src={imagePreview.startsWith('data:') ? imagePreview : `/api/uploads/equipment/${imagePreview}`}
                      alt="Preview"
                      className="eqm-photo-preview"
                    />
                    <button type="button" className="eqm-photo-remove" onClick={e => { e.stopPropagation(); removeImage(); }}>✕</button>
                  </>
                ) : (
                  <>
                    <span className="eqm-photo-icon">□</span>
                    <span className="eqm-photo-text">Нажмите для загрузки фото</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* ═══ Actions ═══ */}
          <div className="eqm-actions">
            <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={loading}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || snDuplicate}>
              {loading ? <><span className="eqm-spinner"></span> Сохранение...</> : equipment ? 'Сохранить' : '+ Добавить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
