import axios from 'axios';
import { log } from './utils/logger';

const API_URL = 'http://localhost:5000/api';

async function createTestUser() {
  try {
    log.info('Создание тестового пользователя...');
    
    const response = await axios.post(`${API_URL}/auth/register`, {
      email: 'admin@university.com',
      password: 'admin123',
      firstName: 'Админ',
      lastName: 'Системы',
      role: 'ADMIN'
    });

    log.info('✅ Пользователь успешно создан!');
    log.info('\n📧 Email: admin@university.com');
    log.info('🔑 Пароль: admin123');
    log.info('👤 Роль: ADMIN');
    log.info('\nТокен:', response.data.token);
  } catch (error: any) {
    if (error.response?.data?.error === 'Пользователь уже существует') {
      console.log('✅ Пользователь уже создан ранее!');
      console.log('\n📧 Email: admin@university.com');
      console.log('🔑 Пароль: admin123');
    } else {
      log.error('❌ Ошибка:', error.response?.data || error.message);
    }
  }
}

createTestUser();
