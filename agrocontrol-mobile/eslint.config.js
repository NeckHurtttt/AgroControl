// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*'],
  },
  {
    // Pregunta 20: nada de console.* en el código de la app (un log puede filtrar el token).
    // El único punto permitido es src/infra/log/registro.ts, que redacta tokens y solo escribe en desarrollo.
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'no-console': 'error' },
  },
]);
