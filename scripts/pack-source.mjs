import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
export const sourcePackageDirectory = join(root, 'dist', 'source-packages');
const workspaces = ['core', 'vue', 'react', 'framework7', 'svelte'];
const officialLicenseSha256 = 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const run = (command, args) => execFileSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });

// Read one generated npm tar entry in memory. Never extract a path from an archive.
function archiveEntry(archive, wanted) {
  const tar = gunzipSync(archive, { maxOutputLength: 32 * 1024 * 1024 });
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(byte => byte === 0)) break;
    const text = (start, end) => header.subarray(start, end).toString('utf8').replace(/\0.*$/s, '');
    const name = text(0, 100), prefix = text(345, 500), sizeText = text(124, 136).trim();
    if (!/^[0-7]+$/.test(sizeText)) throw new Error('Unsupported generated tar size');
    const size = Number.parseInt(sizeText, 8), start = offset + 512;
    if (start + size > tar.length) throw new Error('Truncated generated tar');
    if ((prefix ? prefix + '/' : '') + name === wanted && ['0', '\0'].includes(text(156, 157) || '\0')) {
      return tar.subarray(start, start + size);
    }
    offset = start + Math.ceil(size / 512) * 512;
  }
  throw new Error(`Generated archive is missing ${wanted}`);
}

export async function packSourcePackages({ outputDir = sourcePackageDirectory, build = true } = {}) {
  if (build !== true) throw new Error('Source archives require a fresh SDK build');
  const destination = resolve(outputDir);
  if (!destination.startsWith(join(root, 'dist') + sep)) throw new Error('Package output must be inside dist/');
  const license = await readFile(join(root, 'LICENSE'));
  if (sha256(license) !== officialLicenseSha256) throw new Error('Canonical Apache-2.0 text changed');
  const manifests = await Promise.all(workspaces.map(async workspace => {
    const text = await readFile(join(root, workspace, 'LICENSE'));
    if (!text.equals(license)) throw new Error(`${workspace} license differs from the canonical text`);
    return JSON.parse(await readFile(join(root, workspace, 'package.json'), 'utf8'));
  }));
  run(npm, ['run', 'build']);
  await rm(destination, { recursive: true, force: true });
  await mkdir(destination, { recursive: true });
  const packs = JSON.parse(run(npm, ['pack', '--ignore-scripts', ...workspaces.map(name => '--workspace=' + name), '--pack-destination', destination, '--json']));
  if (packs.length !== workspaces.length) throw new Error('Unexpected source package count');
  const packages = [];
  for (const pack of packs) {
    const manifest = manifests.find(item => item.name === pack.name);
    if (!manifest || manifest.version !== pack.version || manifest.license !== 'Apache-2.0') throw new Error('Unexpected package identity or license');
    if (basename(pack.filename) !== pack.filename || !/^[a-z0-9._-]+\.tgz$/i.test(pack.filename)) throw new Error('Unsafe package filename');
    if (pack.files.some(file => !['LICENSE', 'README.md', 'package.json'].includes(file.path) && !file.path.startsWith('dist/'))) throw new Error('Unexpected file in source package');
    const bytes = await readFile(join(destination, pack.filename));
    if (!archiveEntry(bytes, 'package/LICENSE').equals(license)) throw new Error('Packed Apache text differs');
    const packedManifest = JSON.parse(archiveEntry(bytes, 'package/package.json').toString('utf8'));
    if (packedManifest.name !== manifest.name || packedManifest.version !== manifest.version) throw new Error('Packed manifest differs');
    for (const file of ['dist/index.js', 'dist/index.mjs', 'dist/index.d.ts', 'dist/index.d.mts']) {
      if (!pack.files.some(item => item.path === file)) throw new Error(`Missing package output: ${file}`);
    }
    packages.push({ name: manifest.name, version: manifest.version, status: 'unreleased', filename: pack.filename, bytes: bytes.length, sha256: sha256(bytes), license_sha256: officialLicenseSha256, dependencies: manifest.dependencies ?? {} });
  }
  packages.sort((a, b) => a.name.localeCompare(b.name));
  const manifest = {
    format: 1,
    repository: 'https://github.com/nextera-one/anchor-routing',
    source_commit: run('git', ['rev-parse', 'HEAD']).trim(),
    source_modified: run('git', ['status', '--porcelain', '--untracked-files=normal']).trim().length > 0,
    status: 'unreleased',
    npm_publication: false,
    license: 'Apache-2.0',
    license_scope: 'software',
    packages,
  };
  await writeFile(join(destination, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(join(destination, 'SHA256SUMS'), packages.map(item => `${item.sha256}  ${item.filename}`).join('\n') + '\n');
  return manifest;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log(JSON.stringify(await packSourcePackages(), null, 2));
}
