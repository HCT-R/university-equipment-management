import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { AIAssistant } from './AIAssistant';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore();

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
          <div className="nav-user">
            <span>
              {user?.firstName} {user?.lastName}
            </span>
            <button onClick={logout} className="btn btn-secondary">
              Выход
            </button>
          </div>
        </div>
      </nav>
      <main className="main-content">{children}</main>
      <AIAssistant />
    </div>
  );
}
