import fs from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { defineConfig } from 'rollup'
import scss from 'rollup-plugin-scss'
import { virtualModules, typoraPlugin } from 'rollup-plugin-typora'
import { babel } from '@rollup/plugin-babel'
import commonjs from '@rollup/plugin-commonjs'
import replace from '@rollup/plugin-replace'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import terser from '@rollup/plugin-terser'
import typescript from '@rollup/plugin-typescript'
import virtual from '@rollup/plugin-virtual'

const require = createRequire(import.meta.url)

const pathStub = `
export const resolve = (...a) => a.join('/');
export const join = (...a) => a.join('/');
export const dirname = () => '.';
export const basename = (p) => String(p).split('/').pop() || '';
export const extname = () => '';
export const isAbsolute = (p) => {
  const s = String(p ?? '');
  return s.startsWith('/') || (s.length >= 3 && s[1] === ':' && (s[2] === '/' || s[2] === '\\\\'));
};
export const normalize = (p) => String(p ?? '').split('\\\\').join('/');
export const relative = (_from, to) => String(to ?? '');
export const sep = '/';
export default { resolve, join, dirname, basename, extname, isAbsolute, normalize, relative, sep };
`;

const fsStub = `
export const existsSync = () => false;
export const readFileSync = () => '';
export const statSync = () => ({ isFile: () => false, isDirectory: () => false });
export default { existsSync, readFileSync, statSync };
`;

const fsPromisesStub = `
export const readFile = async () => '';
export const writeFile = async () => {};
export default { readFile, writeFile };
`;

const urlStub = `
export const fileURLToPath = (u) => {
  const s = typeof u === 'string' ? u : String(u ?? '');
  return s.startsWith('file://') ? decodeURIComponent(s.slice(7)) : s;
};
export const pathToFileURL = (p) => new URL('file://' + encodeURI(String(p ?? '')));
export const URL = globalThis.URL;
export const URLSearchParams = globalThis.URLSearchParams;
export default { fileURLToPath, pathToFileURL, URL, URLSearchParams };
`;

const { compilerOptions } = JSON.parse(await fs.readFile('./tsconfig.json', 'utf8'))

const overrided = {
  "target": "ES5",
  "downlevelIteration": true,
  "module": undefined,
  "emitDeclarationOnly": undefined,
  "declaration": undefined,
  "declarationDir": undefined,
}

await fs.rm('./dist', { recursive: true, force: true })
await fs.mkdir('./dist')

try {
  await fs.access('./src/locales')
  await fs.cp('./src/locales', './dist/locales', { recursive: true })
}
catch (e) {
}

export default defineConfig({
  input: 'src/main.ts',
  output: {
    file: 'dist/main.js',
    format: 'es',
  },
  plugins: [
    processPolyfillPlugin(),
    prettierStandalonePlugin(),
    replace({
      preventAssignment: true,
      'process.env.IS_DEV': 'false',
    }),
    virtual({
      ...virtualModules,
      fs: fsStub,
      path: pathStub,
      url: urlStub,
      'node:fs': fsStub,
      'node:fs/promises': fsPromisesStub,
      'node:path': pathStub,
      'node:url': urlStub,
    }),
    typoraPlugin(),
    nodeResolve({
      browser: true,
      preferBuiltins: false,
    }),
    zhfmtWasmPlugin(),
    autocorrectWasmPlugin(),
    commonjs(),
    typescript({
      compilerOptions: {
        ...compilerOptions,
        ...overrided,
      },
    }),
    babel({
      babelHelpers: 'bundled',
      presets: [["@babel/preset-env", { "useBuiltIns": "entry", "corejs": 3 }]],
      // 仅排除 core-js，允许转译 node_modules 中含新语法的依赖
      exclude: [
        /\bcore-js\b/,
      ],
    }),
    scss({
      fileName: 'style.css',
      processor: (css, map) => ({ css: css.replace(/\n+\s*/g, '') }),
    }),
    terser(),
  ],
})

function zhfmtWasmPlugin() {
  const entrySuffix = `${path.sep}prettier-plugin-zhfmt${path.sep}wasm${path.sep}zhfmt_wasm.js`
  const wasmPath = path.resolve(
    process.cwd(),
    'node_modules/prettier-plugin-zhfmt/wasm/zhfmt_wasm_bg.wasm'
  )

  return {
    name: 'zhfmt-wasm-manual-init',
    async load(id) {
      const normalizedId = path.normalize(id)
      if (!normalizedId.endsWith(entrySuffix)) {
        return null
      }

      const targetWasmPath = normalizedId.replace(/zhfmt_wasm\.js$/, 'zhfmt_wasm_bg.wasm')
      const buf = await fs.readFile(targetWasmPath)
      const base64 = buf.toString('base64')

      let code = await fs.readFile(normalizedId, 'utf8')

      const inlineBytesSnippet = `
const __zhfmtBinary = atob(${JSON.stringify(base64)});
const wasmBytes = new Uint8Array(__zhfmtBinary.length);
for (let __i = 0; __i < __zhfmtBinary.length; __i++) {
  wasmBytes[__i] = __zhfmtBinary.charCodeAt(__i);
}
`

      const replaced = code.replace(
        /const\s+wasmPath\s*=[\s\S]*?(?=const\s+wasmModule\s*=\s*new\s+WebAssembly\.Module\s*\(\s*wasmBytes\s*\))/,
        inlineBytesSnippet
      )

      if (replaced === code) {
        this.warn('zhfmt_wasm.js 中的 wasmPath / wasmBytes 逻辑未匹配到，请检查第 205-215 行源码')
      }

      return replaced
    },
  }
}

function autocorrectWasmPlugin() {
  const wasmSuffix = `${path.sep}autocorrect_bg.wasm`
  const entrySuffix = `${path.sep}@huacnlee${path.sep}autocorrect${path.sep}autocorrect.js`

  return {
    name: 'autocorrect-wasm-manual-init',
    resolveId(source, importer) {
      if (source === './autocorrect_bg.wasm' && importer && path.normalize(importer).endsWith(entrySuffix)) {
        return path.resolve(path.dirname(importer), 'autocorrect_bg.wasm')
      }
      return null
    },
    async load(id) {
      const normalizedId = path.normalize(id)

      if (normalizedId.endsWith(wasmSuffix)) {
        const buf = await fs.readFile(normalizedId)
        const base64 = buf.toString('base64')
        return `
const binary = atob(${JSON.stringify(base64)});
const bytes = new Uint8Array(binary.length);
for (let i = 0; i < binary.length; i++) {
  bytes[i] = binary.charCodeAt(i);
}
export default bytes;
`
      }

      if (normalizedId.endsWith(entrySuffix)) {
        return `
import wasmBytes from './autocorrect_bg.wasm';
import * as bg from './autocorrect_bg.js';
export * from './autocorrect_bg.js';

const wasmModule = new WebAssembly.Module(wasmBytes);
const wasmInstance = new WebAssembly.Instance(wasmModule, {
  './autocorrect_bg.js': bg,
});

bg.__wbg_set_wasm(wasmInstance.exports);
if (typeof wasmInstance.exports.__wbindgen_start === 'function') {
  wasmInstance.exports.__wbindgen_start();
}
`
      }

      return null
    },
  }
}

function prettierStandalonePlugin() {
  const VIRTUAL_PRETTIER_ID = '\0virtual-prettier-markdown'
  const standalonePath = require.resolve('prettier/standalone')
  const markdownPluginPath = require.resolve('prettier/plugins/markdown')

  return {
    name: 'prettier-standalone-markdown-plugin',
    resolveId(source) {
      if (source === 'prettier') {
        return VIRTUAL_PRETTIER_ID
      }
      return null
    },
    load(id) {
      if (id === VIRTUAL_PRETTIER_ID) {
        return `
import * as prettierStandalone from ${JSON.stringify(standalonePath)};
import * as markdownPlugin from ${JSON.stringify(markdownPluginPath)};

export async function format(code, options = {}) {
  const existingPlugins = Array.isArray(options.plugins) ? options.plugins : [];
  return prettierStandalone.format(code, {
    ...options,
    plugins: [markdownPlugin, ...existingPlugins],
  });
}

export default {
  ...prettierStandalone,
  format,
};
`
      }
      return null
    },
  }
}

function processPolyfillPlugin() {
  const virtualId = "\0process-polyfill";
  return {
    name: "process-polyfill",
    resolveId(source) {
      if (source === "process") {
        return virtualId;
      }
      return null;
    },
    load(id) {
      if (id === virtualId) {
        return `
          const proc = globalThis.process ?? { env: {} };
          if (!proc.env) proc.env = {};
          export default proc;
          export const env = proc.env;
        `;
      }
      return null;
    },
  };
}

