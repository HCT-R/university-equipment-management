import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  TextRun,
  HeadingLevel,
  AlignmentType,
  WidthType,
  BorderStyle,
  ShadingType,
  VerticalAlign,
} from 'docx';
import * as fs from 'fs';
import * as path from 'path';

// ─── Вспомогательные функции ──────────────────────────────────────────────────

function headerCell(text: string): TableCell {
  return new TableCell({
    shading: { type: ShadingType.SOLID, color: '1F3864', fill: '1F3864' },
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text, bold: true, color: 'FFFFFF', size: 20 }),
        ],
      }),
    ],
  });
}

function sectionTitle(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 160 },
    children: [new TextRun({ text, bold: true, size: 28, color: '1F3864' })],
  });
}

function buildTable(headers: string[], rows: string[][], colWidths: number[]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(h => headerCell(h)),
  });

  const tableRows = [
    headerRow,
    ...rows.map(
      (row, i) =>
        new TableRow({
          children: row.map((v, j) => {
            const tc = new TableCell({
              shading:
                i % 2 === 1
                  ? { type: ShadingType.SOLID, color: 'EEF1F7', fill: 'EEF1F7' }
                  : undefined,
              verticalAlign: VerticalAlign.CENTER,
              children: [
                new Paragraph({
                  alignment:
                    j === 0 || j === 2 ? AlignmentType.CENTER : AlignmentType.LEFT,
                  children: [new TextRun({ text: v, size: 20 })],
                }),
              ],
            });
            return tc;
          }),
        })
    ),
  ];

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: colWidths,
    rows: tableRows,
    borders: {
      top:              { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' },
      bottom:           { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' },
      left:             { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' },
      right:            { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' },
      insideVertical:   { style: BorderStyle.SINGLE, size: 1, color: 'AAAAAA' },
    },
  });
}

// ─── Данные ────────────────────────────────────────────────────────────────────

const backendHeaders = ['№', 'Компонент', 'Библиотека / Технология', 'Версия', 'Назначение'];
const backendColWidths = [500, 1500, 2000, 900, 4100];
const backendRows: string[][] = [
  ['1',  'Среда выполнения',            'Node.js',                  '≥ 18 LTS',      'Серверная JavaScript-платформа'],
  ['2',  'Веб-фреймворк',               'Express',                  '^4.22',         'HTTP-сервер, маршрутизация запросов'],
  ['3',  'Язык программирования',        'TypeScript',               '^5.3',          'Статическая типизация, компиляция в JS'],
  ['4',  'ORM',                          'Prisma',                   '^5.22',         'Взаимодействие с базой данных'],
  ['5',  'База данных',                  'PostgreSQL',               '≥ 14',          'Реляционное хранение данных'],
  ['6',  'Аутентификация',               'jsonwebtoken (JWT)',        '^9.0.3',        'Генерация и проверка токенов доступа'],
  ['7',  'Хеширование паролей',          'bcryptjs',                 '^2.4.3',        'Безопасное хранение паролей (10 rounds)'],
  ['8',  'Двухфакторная аутентификация', 'otplib + qrcode',          '^13.3',         'TOTP-коды и QR для Google Authenticator'],
  ['9',  'Валидация данных',             'Zod',                      '^4.3.6',        'Схемная проверка всех входящих запросов'],
  ['10', 'Безопасные заголовки',         'Helmet',                   '^8.1',          'CSP, X-Frame-Options, XSS Protection, HSTS'],
  ['11', 'Защита от DDoS / брутфорса',   'express-rate-limit',       '^8.3',          '100 req/15 мин (API), 5 попыток/15 мин (вход)'],
  ['12', 'Политика CORS',                'cors',                     '^2.8.6',        'Whitelist доменов через ALLOWED_ORIGINS'],
  ['13', 'Работа с Excel',               'ExcelJS',                  '^4.4',          'Импорт и экспорт файлов .xlsx'],
  ['14', 'Генерация документов Word',    'docxtemplater + PizZip',   '^3.68',         'Создание актов передачи в формате .docx'],
  ['15', 'Генерация PDF',                'Puppeteer',                '^24.38',        'Рендеринг HTML → PDF через Chromium'],
  ['16', 'AI-ассистент',                 'OpenAI SDK',               '^6.27',         'Запросы к GPT для поиска по оборудованию'],
  ['17', 'Загрузка файлов',              'multer',                   '^1.4.5-lts',    'Обработка multipart/form-data (фото техники)'],
  ['18', 'Логирование',                  'Winston',                  '^3.19',         'Структурированные логи (файл + консоль)'],
  ['19', 'Метрики',                      'prom-client',              '^15.1',         'Экспорт метрик в формате Prometheus'],
  ['20', 'Мониторинг ошибок',            '@sentry/node',             '^8.55',         'Realtime отслеживание исключений (Sentry)'],
  ['21', 'HTTP-клиент',                  'axios',                    '^1.13',         'Исходящие HTTP-запросы к внешним API'],
  ['22', 'Переменные окружения',         'dotenv',                   '^17.3',         'Загрузка конфигурации из .env файлов'],
];

const frontendHeaders = ['№', 'Компонент', 'Библиотека / Технология', 'Версия', 'Назначение'];
const frontendColWidths = [500, 1600, 2000, 900, 4000];
const frontendRows: string[][] = [
  ['1', 'UI-библиотека',           'React + React DOM',          '^19.2',  'Компонентный интерфейс пользователя'],
  ['2', 'Язык программирования',   'TypeScript',                 '^5.3',   'Статическая типизация'],
  ['3', 'Сборщик / Dev-сервер',    'Vite',                       '^7.3',   'Сборка проекта, HMR при разработке'],
  ['4', 'Плагин React для Vite',   '@vitejs/plugin-react',       '^5.1',   'Поддержка JSX и Fast Refresh'],
  ['5', 'Маршрутизация',           'React Router DOM',           '^7.13',  'SPA-навигация между страницами'],
  ['6', 'Серверный стейт / Кэш',   'TanStack Query',             '^5.90',  'Кэширование и синхронизация данных с API'],
  ['7', 'Глобальный стейт',        'Zustand',                    '^5.0',   'Хранение auth-состояния'],
  ['8', 'HTTP-клиент',             'axios',                      '^1.13',  'Запросы к Backend API'],
  ['9', 'Мониторинг ошибок',       '@sentry/react',              '^8.55',  'ErrorBoundary + Sentry'],
];

const infraHeaders = ['№', 'Компонент', 'Технология', 'Назначение'];
const infraColWidths = [500, 1800, 2200, 4500];
const infraRows: string[][] = [
  ['1', 'Контейнеризация',           'Docker + Docker Compose',   'Сборка и оркестрация сервисов'],
  ['2', 'Reverse-proxy / веб-сервер','Nginx',                     'Раздача статики, gzip-сжатие, кэш'],
  ['3', 'Базовые образы',            'Alpine Linux',              'Минимальный размер Docker-образов'],
  ['4', 'SSL-сертификаты',           "Let's Encrypt / Certbot",   'HTTPS для production'],
  ['5', 'Сборка образов',            'Docker multi-stage build',  'Оптимизация размера production-образа'],
  ['6', 'CI/CD миграции',            'Prisma migrate deploy',     'Применение миграций БД на production'],
];

const devHeaders = ['№', 'Инструмент', 'Версия', 'Назначение'];
const devColWidths = [500, 2200, 1000, 5300];
const devRows: string[][] = [
  ['1', 'nodemon',          '^3.1',   'Перезапуск сервера при изменении файлов'],
  ['2', 'ts-node',          '^10.9',  'Запуск TypeScript-файлов без компиляции'],
  ['3', 'Prisma CLI',       '^5.22',  'Управление миграциями и Prisma Studio'],
  ['4', 'Jest + ts-jest',   '^30.2',  'Юнит и интеграционное тестирование'],
  ['5', 'supertest',        '^7.2',   'HTTP-тестирование REST-эндпоинтов'],
];

// ─── Создание документа ────────────────────────────────────────────────────────

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: 'Times New Roman', size: 24 },
      },
    },
  },
  sections: [
    {
      properties: {
        page: {
          margin: { top: 1134, bottom: 1134, left: 1701, right: 850 },
        },
      },
      children: [
        // ── Заголовок ──
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: 'Технологический стек',
              bold: true,
              size: 36,
              color: '1F3864',
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 600 },
          children: [
            new TextRun({
              text: 'Система учёта оборудования университета',
              size: 28,
              color: '555555',
            }),
          ],
        }),

        // ── Backend ──
        sectionTitle('1. Backend'),
        buildTable(backendHeaders, backendRows, backendColWidths),

        new Paragraph({ spacing: { after: 200 } }),

        // ── Frontend ──
        sectionTitle('2. Frontend'),
        buildTable(frontendHeaders, frontendRows, frontendColWidths),

        new Paragraph({ spacing: { after: 200 } }),

        // ── Инфраструктура ──
        sectionTitle('3. Инфраструктура и DevOps'),
        buildTable(infraHeaders, infraRows, infraColWidths),

        new Paragraph({ spacing: { after: 200 } }),

        // ── Инструменты разработки ──
        sectionTitle('4. Инструменты разработки'),
        buildTable(devHeaders, devRows, devColWidths),

        new Paragraph({ spacing: { after: 400 } }),

        // ── Подпись ──
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: `Дата формирования: ${new Date().toLocaleDateString('ru-RU')}`,
              size: 18,
              color: '888888',
              italics: true,
            }),
          ],
        }),
      ],
    },
  ],
});

// ─── Запись файла ──────────────────────────────────────────────────────────────

const outDir  = path.resolve(__dirname, '../../');
const outFile = path.join(outDir, 'tech-stack-report.docx');

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync(outFile, buffer);
  console.log(`✅ Файл сохранён: ${outFile}`);
});
