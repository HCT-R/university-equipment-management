import { useState } from 'react';
import { authAPI, twofaAPI } from '../api/api';
import { useAuthStore } from '../store/authStore';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { setAuth } = useAuthStore();

  // 2FA state
  const [needs2FA, setNeeds2FA] = useState(false);
  const [twoFAUserId, setTwoFAUserId] = useState('');
  const [twoFAToken, setTwoFAToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authAPI.login(email, password);

      if (response.data.requiresTwoFactor) {
        // Пользователь имеет 2FA — переключаемся на ввод кода
        setNeeds2FA(true);
        setTwoFAUserId(response.data.userId);
      } else {
        setAuth(response.data.user, response.data.token);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  };

  const handle2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await twofaAPI.validate(twoFAUserId, twoFAToken);
      if (response.data.valid) {
        setAuth(response.data.user, response.data.token);
      } else {
        setError('Неверный код 2FA');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Неверный код 2FA');
    } finally {
      setLoading(false);
    }
  };

  if (needs2FA) {
    return (
      <div className="login-container">
        <div className="login-card">
          <h1>Двухфакторная аутентификация</h1>
          <p>Введите код из приложения-аутентификатора или резервный код</p>

          {error && <div className="error">{error}</div>}

          <form onSubmit={handle2FA}>
            <div className="form-group">
              <label>Код 2FA:</label>
              <input
                type="text"
                value={twoFAToken}
                onChange={(e) => setTwoFAToken(e.target.value)}
                required
                placeholder="123456"
                autoFocus
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={8}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Проверка...' : 'Подтвердить'}
            </button>

            <button
              type="button"
              className="btn login-back-btn"
              onClick={() => { setNeeds2FA(false); setTwoFAToken(''); setError(''); }}
            >
              ← Назад
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>Вход в систему</h1>
        <p>Система учета оборудования университета</p>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email:</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="your@email.com"
            />
          </div>

          <div className="form-group">
            <label>Пароль:</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Вход...' : 'Войти'}
          </button>
        </form>
      </div>
    </div>
  );
}
