import { defineConfig, type Plugin } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'fs';
import { createHash } from 'crypto';
import { join } from 'path';

// After the build, write the full file list into sw.js so every file (including the
// generator worker) is cached on install. The cache name is a hash of that list, so a
// new build automatically replaces the old cache on the phone.
function precache(): Plugin {
  return {
    name: 'precache-list',
    apply: 'build',
    closeBundle() {
      const dist = 'dist';
      const walk = (dir: string): string[] => readdirSync(join(dist, dir), { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
      const files = walk('').filter((f) => f !== 'sw.js' && !f.endsWith('.woff')).map((f) => './' + f.split('\\').join('/'));
      const urls = ['./', ...files.filter((f) => f !== './index.html')];
      const version = createHash('sha1').update(urls.join()).digest('hex').slice(0, 10);
      const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
        .replace("'__PRECACHE__'", JSON.stringify(urls))
        .replace('__VERSION__', version);
      writeFileSync(join(dist, 'sw.js'), sw);
    },
  };
}

export default defineConfig({ base: './', plugins: [precache()] });
