import { spawn } from 'node:child_process';
import { access, readdir } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import net from 'node:net';

const root = fileURLToPath(new URL('../', import.meta.url));
const windows = process.platform === 'win32';
const python = join(root, '.venv', windows ? 'Scripts/python.exe' : 'bin/python');
const hardhat = join(root, 'node_modules', 'hardhat', 'internal', 'cli', 'cli.js');
const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const services = new Set();
const runtimeEnv = {
  ...process.env,
  UV_PYTHON_INSTALL_DIR: join(root, '.local-runtime', 'python'),
  UV_CACHE_DIR: join(root, '.local-runtime', 'cache'),
  HARDHAT_DISABLE_TELEMETRY_PROMPT: 'true',
  PYTHONDONTWRITEBYTECODE: '1'
};
let closing = false;

function shutdown(code) {
  if (closing) return;
  closing = true;
  for (const child of services) child.kill();
  process.exitCode = code;
}

function start(bin, args, { service, silent = false, cwd = root } = {}) {
  const child = spawn(bin, args, {
    cwd, env: runtimeEnv, windowsHide: true,
    stdio: silent ? ['ignore', 'ignore', 'inherit'] : ['ignore', 'inherit', 'inherit']
  });
  services.add(child);
  child.on('close', code => {
    services.delete(child);
    if (service && !closing) {
      console.error(service + ' stopped unexpectedly.');
      shutdown(code || 1);
    }
  });
  child.on('error', error => {
    if (service) {
      console.error(service + ' could not start. ' + error.message);
      shutdown(1);
    }
  });
  return child;
}

function run(bin, args, options) {
  return new Promise((resolve, reject) => {
    const child = start(bin, args, options);
    child.once('error', error => reject(new Error(basename(bin) + ' is unavailable. ' + error.message)));
    child.once('close', code => code === 0 ? resolve() : reject(new Error(basename(bin) + ' exited with code ' + code)));
  });
}

function occupied(port) {
  return new Promise(resolve => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => {socket.destroy(); resolve(true);});
    socket.once('error', () => {socket.destroy(); resolve(false);});
  });
}

async function ready(url, options) {
  for (let attempt = 0; attempt < 120 && !closing; attempt++) {
    try {
      const response = await fetch(url, {...options, signal: AbortSignal.timeout(1000)});
      if (response.ok) return response;
    } catch {}
    await sleep(250);
  }
  throw new Error('Service did not become ready at ' + url);
}

async function createVenv() {
  try {
    await run('uv', ['venv', '--python', '3.12', '.venv']);
  } catch (error) {
    // Some Windows sandboxes cannot create uv's optional minor-version link.
    // In that case use the extracted interpreter directly.
    const directory = runtimeEnv.UV_PYTHON_INSTALL_DIR;
    const installations = await readdir(directory).catch(() => []);
    for (const installation of installations.filter(name => /^cpython-3\.12\./.test(name)).sort().reverse()) {
      const interpreter = join(directory, installation, windows ? 'python.exe' : 'bin/python3.12');
      const exists = await access(interpreter).then(() => true, () => false);
      if (exists) {await run('uv', ['venv', '--python', interpreter, '.venv']);return;}
    }
    throw error;
  }
}

async function main() {
  await access(hardhat).catch(() => {throw new Error('Run npm ci before starting Citadel OS.');});
  for (const port of [5173, 8000, 8545]) if (await occupied(port)) throw new Error('Port ' + port + ' is already in use on loopback.');
  try {await access(python);} catch {await createVenv();}
  await run('uv', ['pip', 'install', '--python', python, '-r', 'backend/requirements.txt']);
  await run(process.execPath, [hardhat, 'compile']);
  start(process.execPath, [hardhat, 'node', '--hostname', '127.0.0.1'], {service: 'Hardhat', silent: true});
  const rpc = await ready('http://127.0.0.1:8545', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({jsonrpc:'2.0', id:1, method:'eth_chainId', params:[]})
  });
  if ((await rpc.json()).result !== '0x7a69') throw new Error('The loopback node is not Hardhat chain 31337.');
  await run(process.execPath, [join(root, 'scripts', 'deploy.cjs')]);
  start(python, ['-m', 'uvicorn', 'pokenet.api:app', '--host', '127.0.0.1', '--port', '8000'], {service:'Backend',cwd:resolve(root,'backend')});
  await ready('http://127.0.0.1:8000/api/health');
  start(process.execPath, [vite, '--host', '127.0.0.1', '--strictPort'], {service:'Frontend'});
  await ready('http://127.0.0.1:5173');
  console.log('Citadel OS ready at http://127.0.0.1:5173/');
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
main().catch(error => {console.error(error.message); shutdown(1);});

