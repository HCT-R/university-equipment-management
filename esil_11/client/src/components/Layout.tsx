import { ReactNode, useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { AIAssistant } from './AIAssistant';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore();
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowAdminMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="layout">
      <nav className="navbar">
        <div className="nav-container">
          <div className="nav-brand">
            <h2>Учет оборудования</h2>
          </div>
          <div className="nav-links">
            <Link to="/">Главная</Link>
            <Link to="/equipment">Оборудование</Link>
            <Link to="/employees">Сотрудники</Link>
            <Link to="/acts">Акты</Link>
            <Link to="/history">История</Link>
          </div>
          <div className="nav-user" ref={menuRef}>
            <div className="user-profile" onClick={() => setShowAdminMenu(!showAdminMenu)}>
              <span className="user-name">
                {user?.firstName} {user?.lastName}
              </span>
              {user?.role === 'ADMIN' && (
                <span className="admin-badge">ADMIN</span>
              )}
              <span className="dropdown-arrow">{showAdminMenu ? '▲' : '▼'}</span>
            </div>
            
            {showAdminMenu && user?.role === 'ADMIN' && (
              <div className="admin-dropdown">
                <Link to="/backup" className="dropdown-item" onClick={() => setShowAdminMenu(false)}>
                  Система бэкапа
                </Link>
                <div className="dropdown-divider"></div>
                <button onClick={logout} className="dropdown-item logout-item">
                  Выход
                </button>
              </div>
            )}
            
            {(!showAdminMenu || user?.role !== 'ADMIN') && (
              <button onClick={logout} className="btn btn-secondary">
                Выход
              </button>
            )}
          </div>
        </div>
      </nav>
      <main className="main-content">{children}</main>
      <AIAssistant />
    </div>
  );
}
