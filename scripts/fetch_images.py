"""从 ZOL 抓取硬件产品页与大图，建立「型号 -> 官方产品图」映射。

用法：
  python scripts/fetch_images.py probe            # 只统计匹配率
  python scripts/fetch_images.py download         # 下载图片到 public/hardware
"""

import gzip
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'src', 'data', 'hardware', 'pc-hardware.json')
OUT_DIR = os.path.join(ROOT, 'public', 'hardware')
CACHE = os.path.join(ROOT, 'scripts', '.zol-cache.json')

UA = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
    '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
)

SLUGS = {
    'CPU': 'cpu',
    'Motherboard': 'motherboard',
    'Memory': 'memory',
    'GPU': 'vga',
    'SSD': 'solid_state_drive',
    'HDD': 'hard_drives',
    'PSU': 'power',
    'Case': 'case',
    'Cooler': 'cooling_product',
    'Monitor': 'lcd',
    'Keyboard': 'keyboard',
    'Mouse': 'mice',
    'Speaker': 'speaker',
}

PAGES = 20


def fetch(url, retry=3):
    for attempt in range(retry):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    'User-Agent': UA,
                    'Accept': 'text/html,application/xhtml+xml',
                    'Accept-Encoding': 'gzip',
                    'Accept-Language': 'zh-CN,zh;q=0.9',
                },
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                raw = resp.read()
            if raw[:2] == b'\x1f\x8b':
                raw = gzip.decompress(raw)
            return raw.decode('gbk', errors='ignore')
        except Exception as exc:  # noqa: BLE001
            if attempt == retry - 1:
                print(f'  ! fail {url} {exc}')
                return ''
            time.sleep(1.2 * (attempt + 1))
    return ''


def list_url(slug, page):
    if page == 1:
        return f'https://detail.zol.com.cn/{slug}/'
    return f'https://detail.zol.com.cn/{slug}/{page}.html'


def clean(text):
    text = re.sub(r'<[^>]+>', '', text)
    return text.replace('&nbsp;', ' ').strip()


def normalize(name):
    name = name.lower()
    name = re.sub(r'[\s\-_/（）()【】\[\]·.,，。+]+', '', name)
    return name


def parse_list(html):
    rows = re.findall(r'<h3>\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', html, re.S)
    out = []
    for href, raw_name in rows:
        name = clean(raw_name)
        if not name:
            continue
        url = href if href.startswith('http') else 'https://detail.zol.com.cn' + href
        out.append((name, url))
    return out


def collect_index():
    if os.path.exists(CACHE):
        with io.open(CACHE, encoding='utf-8') as fh:
            cached = json.load(fh)
    else:
        cached = {}

    for hw_type, slug in SLUGS.items():
        if hw_type in cached and len(cached[hw_type]) > 30:
            continue
        entries = []
        for page in range(1, PAGES + 1):
            html = fetch(list_url(slug, page))
            if not html:
                break
            rows = parse_list(html)
            if not rows:
                break
            entries.extend(rows)
            print(f'  {hw_type} page{page}: +{len(rows)} (total {len(entries)})')
            time.sleep(0.35)
        # 去重
        seen = set()
        uniq = []
        for name, url in entries:
            if url in seen:
                continue
            seen.add(url)
            uniq.append([name, url])
        cached[hw_type] = uniq
        print(f'{hw_type}: {len(uniq)} 条')

    with io.open(CACHE, 'w', encoding='utf-8') as fh:
        json.dump(cached, fh, ensure_ascii=False)
    return cached


BRANDS = [
    ('msi', '微星'), ('asus', '华硕'), ('gigabyte', '技嘉'), ('asrock', '华擎'),
    ('colorful', '七彩虹'), ('galax', '影驰'), ('zotac', '索泰'), ('sapphire', '蓝宝石'),
    ('powercolor', '撼讯'), ('xfx', '讯景'), ('maxsun', '铭瑄'), ('onda', '昂达'),
    ('gainward', '耕升'), ('pny', '必恩威'), ('inno3d', '映众'), ('yeston', '盈通'),
    ('corsair', '海盗船'), ('kingston', '金士顿'), ('crucial', '英睿达'),
    ('g.skill', '芝奇'), ('gskill', '芝奇'), ('adata', '威刚'), ('xpg', '威刚'),
    ('gloway', '光威'), ('kingbank', '金百达'), ('teamgroup', '十铨'), ('team', '十铨'),
    ('seasonic', '海韵'), ('super flower', '振华'), ('superflower', '振华'),
    ('cooler master', '酷冷至尊'), ('coolermaster', '酷冷至尊'),
    ('deepcool', '九州风神'), ('thermalright', '利民'), ('noctua', '猫头鹰'),
    ('nzxt', '恩杰'), ('valkyrie', '瓦尔基里'), ('phanteks', '追风者'),
    ('lian li', '联力'), ('lianli', '联力'), ('jonsbo', '乔思伯'), ('aigo', '爱国者'),
    ('sama', '先马'), ('huntkey', '航嘉'), ('segotep', '鑫谷'), ('antec', '安钛克'),
    ('thermaltake', '曜越'), ('be quiet', '德商德静界'), ('arctic', '安钛克'),
    ('western digital', '西部数据'), ('wd', '西部数据'), ('seagate', '希捷'),
    ('samsung', '三星'), ('zhitai', '致态'), ('kioxia', '铠侠'), ('micron', '美光'),
    ('plextor', '浦科特'), ('sk hynix', '海力士'), ('sandisk', '闪迪'),
    ('razer', '雷蛇'), ('logitech', '罗技'), ('dareu', '达尔优'), ('cherry', '樱桃'),
    ('edifier', '漫步者'), ('hyperx', '极度未知'), ('redmagic', '红魔'),
    ('intel', '英特尔'), ('amd', 'amd'), ('nvidia', 'nvidia'),
]


def brand_hit(our, zol_name):
    low = our.lower()
    for en, zh in BRANDS:
        if en in low and zh in zol_name:
            return True
    return False


def num_tokens(name):
    return re.findall(r'\d{3,5}', name)


STOP = {'the', 'and', 'gb', 'for', 'with', 'version', 'nvme', 'sata', 'pcie', 'usb', 'series', 'edition'}


def key_tokens(name):
    """拆出两类 token：
    - model: 含数字的型号串（b760m-a -> b760ma），必须全部命中
    - word : 纯字母词（riptide / focus），按命中率放宽
    """
    low = name.lower()
    for en, _zh in BRANDS:
        if len(en) >= 2:
            low = low.replace(en, ' ')

    models = set()
    for raw in re.findall(r'[a-z]{0,5}\d{2,5}[a-z0-9]*(?:-[a-z0-9]+)*', low):
        models.add(re.sub(r'[-_/]', '', raw))

    words = {
        w
        for w in re.findall(r'[a-z]{4,}', low)
        if w not in STOP and not any(ch.isdigit() for ch in w)
    }
    return models, words


def brand_of(name):
    low = name.lower()
    for en, zh in BRANDS:
        if en in low:
            return zh
    return None


def match_score(our_name, zol_name, hw_type):
    """严格匹配：关键型号 token 必须全部命中，否则判为不匹配。"""
    z = normalize(zol_name)
    if not z:
        return 0

    # 显卡 / CPU 属于芯片级命名，按型号数字 + 后缀匹配
    if hw_type in ('GPU', 'CPU'):
        nums = re.findall(r'\d{4,5}', our_name)
        if not nums or not all(n in z for n in nums):
            return 0
        low = our_name.lower()
        for suffix in ('ti', 'super', 'xt', 'x3d', 'kf', 'k'):
            if re.search(rf'\b{suffix}\b', low) and suffix not in z:
                if not (suffix == 'k' and ('kf' in z or 'k' in z)):
                    return 0
        return 86

    models, words = key_tokens(our_name)
    if not models:
        return 0
    if not all(m in z for m in models):
        return 0

    if words:
        hit = sum(1 for w in words if w in z)
        if hit / len(words) < 0.6:
            return 0
        base = 78 + 8 * (hit / len(words))
    else:
        base = 84

    score = base
    brand = brand_of(our_name)
    if brand and brand in zol_name:
        score += 12
    elif brand and brand not in zol_name:
        score -= 25
    score -= min(10, abs(len(z) - len(normalize(our_name))) * 0.06)
    return score


def match_products(index):
    with io.open(DATA, encoding='utf-8') as fh:
        library = json.load(fh)

    result = {}
    stats = {}
    for item in library['items']:
        hw_type = item['type']
        candidates = index.get(hw_type, [])
        if not candidates:
            continue
        best = None
        best_score = 0
        for zol_name, zol_url in candidates:
            score = match_score(item['name'], zol_name, hw_type)
            if score > best_score:
                best_score = score
                best = (zol_name, zol_url)
        if best and best_score >= 68:
            result[item['id']] = {'zol': best[0], 'url': best[1], 'score': round(best_score, 1)}
            stats[hw_type] = stats.get(hw_type, 0) + 1

    total_by_type = {}
    for item in library['items']:
        total_by_type[item['type']] = total_by_type.get(item['type'], 0) + 1

    print('\n=== 匹配率 ===')
    for hw_type in sorted(total_by_type):
        hit = stats.get(hw_type, 0)
        total = total_by_type[hw_type]
        print(f'{hw_type:>12}: {hit:>3}/{total:<3} {hit / total * 100:5.1f}%')
    print(f'合计: {len(result)}/{len(library["items"])}')
    return result


BIG_RE = re.compile(r'https?://[a-z0-9.]*zol-img\.com\.cn/product/\d+_\d+x\d+/\d+/[A-Za-z0-9]+\.(?:jpg|png)')


def parse_detail_image(url):
    html = fetch(url)
    if not html:
        return None
    urls = BIG_RE.findall(html)
    if not urls:
        return None

    def area(u):
        m = re.search(r'_(\d+)x(\d+)/', u)
        return int(m.group(1)) * int(m.group(2)) if m else 0

    urls.sort(key=area, reverse=True)
    best = urls[0]
    # 尝试升级到更大尺寸
    upgraded = re.sub(r'_(\d+)x(\d+)/', '_800x600/', best)
    return best, upgraded


def download(mapping):
    os.makedirs(OUT_DIR, exist_ok=True)
    done = 0
    for hw_id, info in mapping.items():
        path = os.path.join(OUT_DIR, f'{hw_id}.jpg')
        if os.path.exists(path) and os.path.getsize(path) > 4000:
            done += 1
            continue
        detail = parse_detail_image(info['url'])
        if not detail:
            continue
        small, big = detail
        data = None
        for candidate in (big, small):
            req = urllib.request.Request(
                candidate,
                headers={'User-Agent': UA, 'Referer': 'https://detail.zol.com.cn/'},
            )
            try:
                with urllib.request.urlopen(req, timeout=25) as resp:
                    data = resp.read()
                if data and len(data) > 3000:
                    break
            except Exception:  # noqa: BLE001
                data = None
        if not data:
            continue
        with open(path, 'wb') as fh:
            fh.write(data)
        done += 1
        if done % 20 == 0:
            print(f'  downloaded {done}')
        time.sleep(0.25)
    print(f'完成: {done} 张')


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'probe'
    index = collect_index()
    mapping = match_products(index)
    with io.open(os.path.join(ROOT, 'scripts', 'zol-mapping.json'), 'w', encoding='utf-8') as fh:
        json.dump(mapping, fh, ensure_ascii=False, indent=1)
    if mode == 'download':
        download(mapping)


if __name__ == '__main__':
    main()
