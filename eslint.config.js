import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'functions/**/*', 'server.ts', '*.ts', '*.js'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
