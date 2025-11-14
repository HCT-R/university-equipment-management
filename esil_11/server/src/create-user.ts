import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

async function createTestUser() {
  try {
    console.log('Создание тестового пользователя...');
    
    const response = await axios.post(`${API_URL}/auth/register`, {
      email: 'admin@university.com',
      password: 'admin123',
      firstName: 'Админ',
      lastName: 'Системы',
      role: 'ADMIN'
    });

    console.log('✅ Пользователь успешно создан!');
    console.log('\n📧 Email: admin@university.com');
    console.log('🔑 Пароль: admin123');
    console.log('👤 Роль: ADMIN');
    console.log('\nТокен:', response.data.token);
  } catch (error: any) {
    if (error.response?.data?.error === 'Пользователь уже существует') {
      console.log('✅ Пользователь уже создан ранее!');
      console.log('\n📧 Email: admin@university.com');
      console.log('🔑 Пароль: admin123');
    } else {
      console.error('❌ Ошибка:', error.response?.data || error.message);
    }
  }
}

createTestUser();
