const fs = require('fs');
const path = require('path');

const ROOT = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, '..', 'miniprogram');

const LIMIT = 200 * 1024;
const WARN = 180 * 1024;
const EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg',
  '.mp3', '.wav', '.aac', '.m4a', '.ogg'
]);

function walk(dir, result = []) {
  const list = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of list) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      walk(fullPath, result);
      continue;
    }
    const ext = path.extname(item.name).toLowerCase();
    if (!EXTENSIONS.has(ext)) continue;
    const stat = fs.statSync(fullPath);
    result.push({ fullPath, size: stat.size });
  }
  return result;
}

function formatSize(size) {
  if (size < 1024) return `${size} B`;
  return `${(size / 1024).toFixed(1)} KB`;
}

function main() {
  if (!fs.existsSync(ROOT)) {
    console.error(`路径不存在: ${ROOT}`);
    process.exit(2);
  }

  const files = walk(ROOT);
  const exceed = files.filter(file => file.size > LIMIT).sort((a, b) => b.size - a.size);
  const warning = files.filter(file => file.size > WARN && file.size <= LIMIT).sort((a, b) => b.size - a.size);

  if (warning.length > 0) {
    console.log('接近 200KB 的资源（建议再压缩）：');
    warning.forEach((file) => {
      console.log(`- ${path.relative(ROOT, file.fullPath)} (${formatSize(file.size)})`);
    });
  }

  if (exceed.length > 0) {
    console.error('超过 200KB 的资源：');
    exceed.forEach((file) => {
      console.error(`- ${path.relative(ROOT, file.fullPath)} (${formatSize(file.size)})`);
    });
    process.exit(1);
  }

  console.log('检查通过：图片/音频资源均 <= 200KB。');
}

main();

