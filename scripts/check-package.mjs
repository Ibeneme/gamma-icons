// Packs the library, inspects the tarball, scans for secrets and unsafe code, then uses it as a consumer would.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const fail = (message) => { throw new Error(message); };

const EXPECTED = [
  'LICENSE', 'README.md', 'package.json',
  ...['index', 'client'].flatMap((file) => ['js', 'mjs', 'd.ts', 'd.mts'].map((ext) => `dist/${file}.${ext}`)),
].sort();

const LINKS = ['react', 'react-dom', '@types/react', 'csstype'];

function consume(dir) {
  const render = `
    const html = renderToString(createElement(Home, { variant: 'gradient', gradient: { colors: ['red', 'blue'] }, 'aria-label': 'Home' }));
    if (!html.includes('<linearGradient') || !html.includes('role="img"')) throw new Error(html);`;
  writeFileSync(join(dir, 'esm.mjs'), `import { Home } from '${pkg.name}'; import { createElement } from 'react'; import { renderToString } from 'react-dom/server';${render}`);
  writeFileSync(join(dir, 'cjs.cjs'), `const { Home } = require('${pkg.name}'); const { createElement } = require('react'); const { renderToString } = require('react-dom/server');${render}`);
  run('node', ['esm.mjs'], dir);
  run('node', ['cjs.cjs'], dir);

  const usage = `
    import { createRef } from 'react';
    import { Home, IconProvider, createIcon, type IconProps } from '${pkg.name}';
    const props: IconProps = { size: '2rem', className: 'text-blue-500', onClick: (event) => event.currentTarget.getBBox() };
    export const ok = <IconProvider value={{ size: 20 }}><Home {...props} ref={createRef<SVGSVGElement>()} gradient={{ colors: ['red'] }} /></IconProvider>;
    // @ts-expect-error unknown variant
    export const bad = <Home variant="nope" />;
    export const Custom = createIcon('Custom', { outline: [['path', { d: 'M0 0' }]], solid: [] });`;
  for (const extension of ['tsx', 'mts', 'cts']) writeFileSync(join(dir, `use.${extension}`), extension === 'tsx' ? usage : `import { Home } from '${pkg.name}'; export const name: string | undefined = Home.displayName;`);
  for (const [module, moduleResolution] of [['esnext', 'bundler'], ['node16', 'node16']]) {
    run('node', [resolve('node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--jsx', 'react-jsx', '--target', 'es2022', '--module', module, '--moduleResolution', moduleResolution, 'use.tsx', 'use.mts', 'use.cts'], dir);
  }
}

const FORBIDDEN = [/dangerouslySetInnerHTML/, /\beval\s*\(/, /new Function\b/, /__proto__/, /javascript:/i, /<script/i, /innerHTML/];
const SECRETS = [
  /npm_[A-Za-z0-9]{36}/, /gh[pousr]_[A-Za-z0-9]{36}/, /github_pat_\w{50}/, /AKIA[0-9A-Z]{16}/, /sk-[\w-]{32}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY/, /_authToken\s*=/,
];

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else yield path;
  }
}

for (const file of files('.')) {
  if (/(^|\/)(\.env(\..*)?|\.npmrc|.*\.pem)$/.test(file)) fail(`Secret-bearing file in the repo: ${file}`);
  const text = readFileSync(file, 'utf8');
  if (SECRETS.some((pattern) => pattern.test(text))) fail(`Possible secret in ${file}`);
}
if (Object.keys(pkg.dependencies ?? {}).length) fail('Runtime dependencies are not allowed');

const work = mkdtempSync(join(tmpdir(), 'icons-'));
try {
  const [packed] = JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', work]));
  const contents = packed.files.map((file) => file.path).sort();
  if (contents.join() !== EXPECTED.join()) fail(`Unexpected tarball contents:\n${contents.join('\n')}`);

  const installed = join(work, 'node_modules', pkg.name);
  mkdirSync(installed, { recursive: true });
  run('tar', ['-xzf', join(work, packed.filename), '-C', installed, '--strip-components', '1']);
  for (const file of files(join(installed, 'dist'))) {
    const hit = FORBIDDEN.find((pattern) => pattern.test(readFileSync(file, 'utf8')) && !file.includes('.d.'));
    if (hit) fail(`${file} contains ${hit}`);
  }

  // The repo's own copies stand in for the peers, which keeps this offline and fast.
  for (const dependency of LINKS) {
    const target = join(work, 'node_modules', dependency);
    mkdirSync(resolve(target, '..'), { recursive: true });
    if (!existsSync(target)) symlinkSync(resolve('node_modules', dependency), target);
  }
  consume(work);
  console.log(`Tarball OK: ${contents.length} files, ${packed.size} B. Consumer checks passed.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
