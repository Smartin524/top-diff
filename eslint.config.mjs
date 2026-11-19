// The game is plain <script> files sharing one global scope (see index.html for load order),
// so every top-level declaration in src/ is registered as a global for every file.
import { readFileSync, readdirSync } from 'node:fs';
import * as espree from 'espree';
import globals from 'globals';

const files = readdirSync('src', { recursive: true })
  .filter(f => f.endsWith('.js'))
  .map(f => 'src/' + f);
const shared = {};
const collect = id => {
  if (!id) return;
  if (id.type === 'Identifier') shared[id.name] = 'writable';
  else if (id.type === 'ObjectPattern') id.properties.forEach(p => collect(p.value || p.argument));
  else if (id.type === 'ArrayPattern') id.elements.forEach(collect);
  else if (id.type === 'AssignmentPattern') collect(id.left);
  else if (id.type === 'RestElement') collect(id.argument);
};
for (const file of files) {
  const ast = espree.parse(readFileSync(file, 'utf8'), { ecmaVersion: 2023, sourceType: 'script' });
  for (const node of ast.body) {
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') collect(node.id);
    if (node.type === 'VariableDeclaration') node.declarations.forEach(d => collect(d.id));
  }
}

export default [
  { ignores: ['dist/', 'vendor/', 'node_modules/', 'src/render/pose-samples.js'] },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: { ...globals.browser, THREE: 'readonly', ...shared }
    },
    rules: {
      'no-undef': 'error',
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }],
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-self-assign': 'error',
      'no-cond-assign': ['error', 'except-parens'],
      curly: ['error', 'all'],
      eqeqeq: ['warn', 'smart']
    }
  },
  {
    files: ['tools/**/*.{js,cjs,mjs}', 'tests/**/*.mjs', '*.mjs'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node } }
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } }
];
