/**
 * Compile the zkRemit Noir circuit to a JSON artifact for use in the browser.
 */
import noirWasm from '@noir-lang/noir_wasm';
import { writeFileSync, mkdirSync, existsSync, readFileSync, readdirSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const { createFileManager, compile_program } = noirWasm;
const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CIRCUIT_DIR = resolve(ROOT, 'circuits', 'zkremit');
const OUTPUT_DIR = resolve(ROOT, 'frontend', 'public', 'circuits');
const OUTPUT_FILE = resolve(OUTPUT_DIR, 'zkremit.json');

const fm = createFileManager(CIRCUIT_DIR);

async function addFile(filePath) {
  const content = readFileSync(filePath, 'utf8');
  const bytes = new TextEncoder().encode(content);
  const mockStream = {
    getReader() {
      let hasRead = false;
      return {
        async read() {
          if (!hasRead) { hasRead = true; return { done: false, value: bytes }; }
          return { done: true };
        }
      };
    }
  };
  // Use the EXACT absolute path string as the key to satisfy the rust compiler
  await fm.writeFile(filePath, mockStream);
  console.log('Added:', filePath);
}

// Override the path validation check to allow absolute paths in our hack
import path from 'path';
const originalIsAbsolute = path.isAbsolute;
path.isAbsolute = () => false;

await addFile(resolve(CIRCUIT_DIR, 'Nargo.toml'));
await addFile(resolve(CIRCUIT_DIR, 'src', 'main.nr'));

console.log('Running compile_program...');
const result = await compile_program(fm, CIRCUIT_DIR);

if (!result || !result.program) {
  console.error('❌ Compilation failed');
  process.exit(1);
}

if (!existsSync(OUTPUT_DIR)) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
}
writeFileSync(OUTPUT_FILE, JSON.stringify(result.program, null, 2), 'utf8');
console.log('✅ Compiled to', OUTPUT_FILE);
