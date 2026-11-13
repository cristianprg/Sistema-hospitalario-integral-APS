const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const env = { ...process.env };

// Evita heredar configuración del ciclo de vida de npm del proceso padre.
for (const key of Object.keys(env)) {
  if (key.startsWith('npm_')) delete env[key];
}

// En Windows no se puede ejecutar npm.cmd con shell:false (EINVAL).
// Preferimos invocar el CLI de npm directamente con el mismo Node.
function resolveNpmCli() {
  if (process.env.npm_execpath && existsSync(process.env.npm_execpath)) {
    return process.env.npm_execpath;
  }

  const nodeDir = path.dirname(process.execPath);
  const candidates = [
    path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(nodeDir, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ];
  return candidates.find((candidate) => existsSync(candidate)) || null;
}

const npmCli = resolveNpmCli();
const command = npmCli ? process.execPath : 'npm';
const prefixArgs = npmCli ? [npmCli] : [];

for (const workspace of ['server', 'client']) {
  console.log(`\n[setup] Instalando dependencias de ${workspace}...`);
  const result = spawnSync(
    command,
    [...prefixArgs, 'install', '--no-audit', '--no-fund'],
    {
      cwd: path.join(root, workspace),
      stdio: 'inherit',
      env,
      // Sin npm-cli.js disponible, en Windows hace falta el shell para npm.cmd.
      shell: !npmCli && process.platform === 'win32',
    },
  );

  if (result.error) {
    console.error(`[setup] No se pudo ejecutar npm: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

console.log('\n[setup] Dependencias instaladas. Ejecuta: npm run dev');
