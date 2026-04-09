import { ReactNode, useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { AIAssistant } from './AIAssistant';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore();
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowAdminMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <div className="layout">
      <nav className="navbar">
        <div className="nav-container">
          <div className="nav-brand">
            <h2>Учет оборудования</h2>
          </div>

          <div className="nav-links">
            <Link to="/" className={isActive('/') ? 'active' : ''}>Главная</Link>
            <Link to="/equipment" className={isActive('/equipment') ? 'active' : ''}>Оборудование</Link>
            <Link to="/employees" className={isActive('/employees') ? 'active' : ''}>Сотрудники</Link>
            <Link to="/acts" className={isActive('/acts') ? 'active' : ''}>Акты</Link>
            <Link to="/history" className={isActive('/history') ? 'active' : ''}>История</Link>
          </div>

          <div className="nav-user" ref={menuRef}>
            <div className="user-profile" onClick={() => setShowAdminMenu(!showAdminMenu)}>
              <span className="user-name">{user?.firstName} {user?.lastName}</span>
              {user?.role === 'ADMIN' && <span className="admin-badge">ADMIN</span>}
              {user?.role === 'MANAGER' && (
                <span className="admin-badge" style={{ background: '#dbeafe', color: '#1e40af' }}>
                  {user.position || 'ЦИТ'}
                </span>
              )}
              <span className="dropdown-arrow">{showAdminMenu ? '▲' : '▼'}</span>
            </div>

            {showAdminMenu && user?.role === 'ADMIN' && (
              <div className="admin-dropdown">
                <Link to="/users" className="dropdown-item" onClick={() => setShowAdminMenu(false)}>
                  Учетные записи
                </Link>
                <Link to="/backup" className="dropdown-item" onClick={() => setShowAdminMenu(false)}>
                  Система бэкапа
                </Link>
                <div className="dropdown-divider"></div>
                <button onClick={logout} className="dropdown-item logout-item">Выход</button>
              </div>
            )}

            {showAdminMenu && user?.role === 'MANAGER' && (
              <div className="admin-dropdown">
                <button onClick={logout} className="dropdown-item logout-item">Выход</button>
              </div>
            )}

            {!showAdminMenu && (
              <button onClick={logout} className="btn btn-secondary nav-logout-btn">Выход</button>
            )}
          </div>

          <button
            className="nav-hamburger"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Открыть меню"
          >
            <span className={`hamburger-icon ${mobileMenuOpen ? 'open' : ''}`}>
              <span></span>
              <span></span>
              <span></span>
            </span>
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="mobile-nav-overlay" onClick={() => setMobileMenuOpen(false)}>
            <div className="mobile-nav-drawer" onClick={e => e.stopPropagation()}>
              <div className="mobile-nav-user">
                <span className="mobile-nav-username">{user?.firstName} {user?.lastName}</span>
                {user?.role === 'ADMIN' && <span className="admin-badge">ADMIN</span>}
                {user?.role === 'MANAGER' && (
                  <span className="admin-badge" style={{ background: '#dbeafe', color: '#1e40af' }}>
                    {user.position || 'ЦИТ'}
                  </span>
                )}
              </div>
              <Link to="/" className={isActive('/') ? 'active' : ''}>Главная</Link>
              <Link to="/equipment" className={isActive('/equipment') ? 'active' : ''}>Оборудование</Link>
              <Link to="/employees" className={isActive('/employees') ? 'active' : ''}>Сотрудники</Link>
              <Link to="/acts" className={isActive('/acts') ? 'active' : ''}>Акты</Link>
              <Link to="/history" className={isActive('/history') ? 'active' : ''}>История</Link>
              {user?.role === 'ADMIN' && (
                <Link to="/users" className={isActive('/users') ? 'active' : ''}>Пользователи</Link>
              )}
              {user?.role === 'ADMIN' && (
                <Link to="/backup" className={isActive('/backup') ? 'active' : ''}>Бэкап</Link>
              )}
              <button onClick={logout} className="mobile-nav-logout">Выход</button>
            </div>
          </div>
        )}
      </nav>

      <main className="main-content">{children}</main>

      <nav className="bottom-nav" aria-label="Навигация">
        <Link to="/" className={`bottom-nav-item ${isActive('/') ? 'active' : ''}`}>
          <span className="bottom-nav-label">Главная</span>
        </Link>
        <Link to="/equipment" className={`bottom-nav-item ${isActive('/equipment') ? 'active' : ''}`}>
          <span className="bottom-nav-label">Устройства</span>
        </Link>
        <Link to="/employees" className={`bottom-nav-item ${isActive('/employees') ? 'active' : ''}`}>
          <span className="bottom-nav-label">Сотрудники</span>
        </Link>
        <Link to="/acts" className={`bottom-nav-item ${isActive('/acts') ? 'active' : ''}`}>
          <span className="bottom-nav-label">Акты</span>
        </Link>
        <button className="bottom-nav-item" onClick={() => setMobileMenuOpen(true)}>
          <span className="bottom-nav-label">Меню</span>
        </button>
      </nav>

      <AIAssistant />
    </div>
  );
}
