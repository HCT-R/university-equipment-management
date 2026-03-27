/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  clearMocks: true,
  // Don't load .env automatically in tests — each test sets its own
  setupFiles: [],
  // Mock ESM-only modules that Jest cannot parse
  moduleNameMapper: {
    '^otplib$': '<rootDir>/src/__mocks__/otplib.ts',
  },
};
