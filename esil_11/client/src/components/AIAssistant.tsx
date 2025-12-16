import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import './AIAssistant.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  data?: any;
  type?: string;
}

export const AIAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Здравствуйте! Я ассистент системы учета оборудования. Чем могу помочь?',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/api/ai/query`,
        { query: input },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.data.message,
        data: response.data.data,
        type: response.data.type,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Извините, произошла ошибка при обработке запроса.',
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const renderData = (message: Message) => {
    if (!message.data || !message.type) return null;

    switch (message.type) {
      case 'equipment_list':
        return (
          <div className="data-list">
            {message.data.map((item: any) => (
              <div key={item.id} className="data-item" onClick={() => {
                navigate(`/equipment/${item.id}`);
                setIsOpen(false);
              }}>
                <div className="data-item-title">{item.name}</div>
                <div className="data-item-subtitle">
                  Инв. №{item.inventoryNumber} • {item.model || 'без модели'}
                </div>
              </div>
            ))}
          </div>
        );

      case 'employee_equipment':
        return (
          <div className="data-list">
            {message.data.map((employee: any) => (
              <div key={employee.id} className="employee-card">
                <div className="employee-name">
                  {employee.lastName} {employee.firstName} {employee.middleName}
                </div>
                <div className="employee-dept">{employee.department}</div>
                {employee.equipment.length > 0 ? (
                  <div className="equipment-items">
                    {employee.equipment.map((eq: any) => (
                      <div key={eq.id} className="equipment-tag" onClick={() => {
                        navigate(`/equipment/${eq.id}`);
                        setIsOpen(false);
                      }}>
                        {eq.name}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="no-equipment">Нет закрепленного оборудования</div>
                )}
              </div>
            ))}
          </div>
        );

      case 'stats':
        return (
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{message.data.total}</div>
              <div className="stat-label">Всего</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{message.data.available}</div>
              <div className="stat-label">Доступно</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{message.data.inUse}</div>
              <div className="stat-label">В использовании</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{message.data.repair}</div>
              <div className="stat-label">В ремонте</div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <button className="ai-fab" onClick={() => setIsOpen(!isOpen)} title="AI Ассистент">
        AI
      </button>

      {isOpen && (
        <div className="ai-chat-window">
          <div className="ai-chat-header">
            <div className="ai-chat-title">
              AI Ассистент
            </div>
            <button className="ai-close" onClick={() => setIsOpen(false)}>×</button>
          </div>

          <div className="ai-chat-messages">
            {messages.map(msg => (
              <div key={msg.id} className={`ai-message ai-message-${msg.role}`}>
                <div className="ai-message-content">
                  {msg.content}
                  {renderData(msg)}
                </div>
              </div>
            ))}
            {loading && (
              <div className="ai-message ai-message-assistant">
                <div className="ai-message-content ai-typing">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="ai-chat-input">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Задайте вопрос..."
              disabled={loading}
            />
            <button onClick={handleSend} disabled={loading || !input.trim()}>
              Отправить
            </button>
          </div>
        </div>
      )}
    </>
  );
};
