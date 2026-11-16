"""扫描 public/hardware 下已下载的产品图，生成前端映射表。"""

import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, 'public', 'hardware')
OUT = os.path.join(ROOT, 'src', 'data', 'hardwareImages.js')

files = sorted(f for f in os.listdir(IMG_DIR) if f.lower().endswith('.jpg'))

lines = [
    '// 自动生成，请勿手改。来源：中关村在线产品页（仅作教学演示）。',
    '// 由 scripts/gen_image_map.py 扫描 public/hardware 生成。',
    '',
    'export const hardwareImages = {',
]
for name in files:
    key = name[:-4]
    lines.append(f"  '{key}': '/hardware/{name}',")
lines.append('}')
lines.append('')
lines.append('export function imageFor(id) {')
lines.append('  if (!id) return null')
lines.append('  return hardwareImages[id] ?? null')
lines.append('}')
lines.append('')

with io.open(OUT, 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(lines))

print(f'wrote {len(files)} image entries -> {OUT}')
