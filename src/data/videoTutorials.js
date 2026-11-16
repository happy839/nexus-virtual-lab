// 装机视频教程库
// 全部为 B 站（bilibili.com）公开视频，版权归原作者所有，页面内以官方播放器嵌入。
// 封面已下载到 public/videos/covers/，避免 B 站图片站外引用被防盗链拦截（403）。
// page 字段 = 视频分P，用于「跳到对应步骤」：例如《传说级装机教程》P5 就是安装内存。
// 新增视频：填 bvid、page（分P，默认 1）、stepIds（对应 PC_GUIDE_STEPS 的 id）。

export const VIDEO_TUTORIALS = [
  {
    id: 'build-full',
    bvid: 'BV1BG4y137mG',
    page: 1,
    title: '全网最好的装机教程（三维动画）',
    up: '硬件茶谈',
    duration: 4605,
    views: 30442227,
    tag: '全流程',
    group: 'full',
    level: '入门首选',
    cover: '/videos/covers/build-full.jpg',
    stepIds: ['motherboard'],
    summary:
      '76 分钟把八大件的安装顺序一次讲完，全程三维动画——CPU 针脚、内存防呆缺口、M.2 卡扣这些实拍镜头够不到的地方都能看清。第一次装机建议完整看一遍再动手。',
    keyPoints: [
      '先看配件识别部分，确认每个件长什么样、装在哪里',
      'CPU 三角标记对准插座缺角，压杆方向别搞反',
      '内存要听到两侧卡扣「咔」一声才算插到底',
    ],
  },
  {
    id: 'build-dual',
    bvid: 'BV1UU4y1c74o',
    page: 1,
    title: '传说级装机教程 · 完整版（AMD / Intel 双平台实拍）',
    up: '天才赵德柱',
    duration: 7067,
    views: 4973702,
    parts: 24,
    tag: '实拍全流程',
    group: 'full',
    level: '跟着做',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['motherboard', 'cpu', 'cooler', 'memory', 'storage', 'gpu'],
    summary:
      '约 2 小时、真人实拍双平台整机装配，节奏慢、每个动作都看得清。它还拆成了 24 个分P——所以下面的分步视频可以直接跳到「安装内存」「安装显卡」这些片段，不用从头看。',
    keyPoints: [
      '24 个分P，本项目已按装机步骤做好跳转',
      'Intel 与 AMD 平台各演示一遍，对照自己的平台看',
      '有大量「别硬压」「这颗螺丝先别拧死」的经验提醒',
    ],
  },
  {
    id: 'step-cpu',
    bvid: 'BV1UU4y1c74o',
    page: 4,
    title: '安装 CPU：Intel LGA 平台',
    up: '天才赵德柱',
    duration: 145,
    views: 4973702,
    tag: '分步精讲',
    group: 'topic',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['cpu'],
    summary:
      '从打开压杆到扣回锁扣的全部动作，共 2 分 25 秒。AMD 平台的安装在同一部视频的第 3 个分P，装锐龙的请切过去看。',
    keyPoints: [
      '先抬压杆、掀开金属盖，再放 CPU，顺序别反',
      'CPU 上的三角标记对准插座上的三角缺口',
      'CPU 是「放」进去的，不是「压」进去的，遇到阻力立刻停手',
    ],
  },
  {
    id: 'step-memory',
    bvid: 'BV1UU4y1c74o',
    page: 5,
    title: '安装内存：防呆缺口与卡扣',
    up: '天才赵德柱',
    duration: 127,
    views: 4973702,
    tag: '分步精讲',
    group: 'topic',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['memory'],
    summary:
      '2 分钟讲透内存怎么插：卡扣怎么掰、缺口怎么对、为什么必须两端一起下压。装完点不亮，十有八九是这一步没插到底。',
    keyPoints: [
      '先掰开插槽两侧卡扣，缺口对准插槽中间那根凸起',
      '双手食指按住两端一起往下压，不能一边一边来',
      '听到「咔」两声、卡扣自动合上才算插好',
    ],
  },
  {
    id: 'step-ssd',
    bvid: 'BV1UU4y1c74o',
    page: 6,
    title: '安装 M.2 固态硬盘',
    up: '天才赵德柱',
    duration: 388,
    views: 4973702,
    tag: '分步精讲',
    group: 'topic',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['storage'],
    summary:
      '6 分半，先讲 B key / M key 接口区别，再演示 2280 固态怎么斜插、怎么压平、怎么拧螺丝。含散热马甲的处理。',
    keyPoints: [
      '撕掉散热马甲上的导热垫保护膜，这一步最常被漏掉',
      '约 30° 斜着插到底，再看清方向往上压平',
      '系统盘优先装在离 CPU 最近的 M.2 槽，带宽最高',
    ],
  },
  {
    id: 'step-psu',
    bvid: 'BV1UU4y1c74o',
    page: 16,
    title: '把电源装进机箱',
    up: '天才赵德柱',
    duration: 476,
    views: 4973702,
    tag: '分步精讲',
    group: 'topic',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['psu'],
    summary:
      '7 分 56 秒：风扇朝哪个方向、模组线什么时候插、四颗螺丝怎么拧。接着看「全模组电源接线」补完每一根线接哪里。',
    keyPoints: [
      '机箱底部有进风口时，电源风扇朝下装',
      '模组线在把电源放进机箱之前先插好，进去就没空间了',
      '四颗螺丝对角拧，一开始别拧死，最后统一收紧',
    ],
  },
  {
    id: 'step-gpu',
    bvid: 'BV1UU4y1c74o',
    page: 21,
    title: '安装显卡与显卡供电',
    up: '天才赵德柱',
    duration: 134,
    views: 4973702,
    tag: '分步精讲',
    group: 'topic',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['gpu'],
    summary:
      '2 分 14 秒：拆挡板、开卡扣、垂直下压、拧螺丝、接供电。装完记得检查显卡有没有下垂。',
    keyPoints: [
      '先拆掉机箱后面对应位置的 PCIe 挡板，通常两条',
      '插最靠近 CPU 的那条 PCIe x16，带宽最高',
      '供电要插满：8pin 就插满 8pin，别只插 6pin',
    ],
  },
  {
    id: 'step-peripherals',
    bvid: 'BV1UU4y1c74o',
    page: 23,
    title: '机箱外部接线（显示器、键鼠）',
    up: '天才赵德柱',
    duration: 109,
    views: 4973702,
    tag: '分步精讲',
    group: 'topic',
    cover: '/videos/covers/build-dual.jpg',
    stepIds: ['peripherals'],
    summary:
      '1 分 49 秒，装完最后一公里。有独立显卡时，视频线必须插显卡，插主板是新手最常见的黑屏原因。',
    keyPoints: [
      '有独显时视频线插显卡接口；没有独显才插主板',
      '键鼠插后置 USB，前面板接口走线长、容易接触不良',
      '开机前确认电源背面开关拨到「I」',
    ],
  },
  {
    id: 'liquid-cooler',
    bvid: 'BV12T411p7oj',
    page: 1,
    title: '一体式水冷安装流程（利民 AQUA ELITE 240）',
    up: '从零开始的装机旅程',
    duration: 145,
    views: 43344,
    tag: '散热器',
    group: 'topic',
    cover: '/videos/covers/liquid-cooler.jpg',
    stepIds: ['cooler'],
    summary:
      '2 分半的水冷安装全过程：扣具、冷头、冷排固定到接线，一镜到底。装风冷的同学可以看全流程视频里的散热器部分。',
    keyPoints: [
      '冷头底部的保护膜一定要撕，忘了等于白装',
      '螺丝对角交替拧，别一侧拧死导致压力不均',
      '水泵线接 AIO_PUMP 或 CPU_FAN，别漏接',
    ],
  },
  {
    id: 'psu-modular',
    bvid: 'BV1WQ4y1N7dy',
    page: 1,
    title: '全模组电源接线安装教程',
    up: '长城电源',
    duration: 417,
    views: 585384,
    tag: '电源',
    group: 'topic',
    cover: '/videos/covers/psu-modular.jpg',
    stepIds: ['psu'],
    summary:
      '7 分钟讲清全模组电源每一根线接哪里：24pin 主板供电、CPU 8pin、显卡 PCIe、SATA 与大 4pin。整机最容易接错的一段。',
    keyPoints: [
      '模组线先全部插在电源上，再往机箱里塞',
      'CPU 8pin 和显卡 PCIe 8pin 接头长得像，但不通用',
      '24pin 卡扣要扣住，没插到底会随机重启',
    ],
  },
  {
    id: 'cable-management',
    bvid: 'BV1pKxFeFEdf',
    page: 1,
    title: '整机走线教学（爱国者星灿岚 · AMD 平台）',
    up: '毛子电脑',
    duration: 2083,
    views: 369650,
    tag: '理线',
    group: 'topic',
    cover: '/videos/covers/cable-management.jpg',
    stepIds: ['psu'],
    summary:
      '35 分钟完整走线：背线怎么走、扎带怎么打、前面板跳线怎么理。装机最后一步，也最影响风道和颜值。',
    keyPoints: [
      '线缆走在主板背板后面，别挡在风道上',
      '扎带先松后紧，最后统一收一次',
      '前面板跳线（POWER SW / RESET / USB）对照主板说明书插',
    ],
  },
  {
    id: 'os-install',
    bvid: 'BV1DJ411D79y',
    page: 1,
    title: '超详细 Win10 系统安装教程（官方 ISO + PE 两种方法）',
    up: '硬件茶谈',
    duration: 2454,
    views: 24112882,
    tag: '装系统',
    group: 'topic',
    cover: '/videos/covers/os-install.jpg',
    stepIds: ['power-on'],
    summary:
      '41 分钟讲完做启动盘、BIOS 调启动顺序、分区、装系统全过程，含 UEFI+GPT 与 Legacy+MBR 两种方式。',
    keyPoints: [
      '启动盘用官方工具做，别用来路不明的 PE 镜像',
      '新平台一律 UEFI + GPT，装完进 BIOS 开 XMP / EXPO',
      '系统装好先打芯片组驱动，再装显卡驱动',
    ],
  },
  {
    id: 'os-install-deep',
    bvid: 'BV1UP4y1L7io',
    page: 1,
    title: '装系统全流程（含 BIOS 调试与烤机测试）',
    up: '天才赵德柱',
    duration: 11125,
    views: 4013276,
    parts: 9,
    tag: '系统 / BIOS',
    group: 'topic',
    cover: '/videos/covers/os-install-deep.jpg',
    stepIds: ['power-on'],
    summary:
      '3 小时 5 分、9 个分P：装系统、激活、驱动、BIOS 基础设置、稳定性压力测试。装机完成后想做完整验收就看这个。',
    keyPoints: [
      '驱动按「芯片组 → 显卡 → 网卡」的顺序装',
      '烤机 30 分钟，看温度和功耗是否稳定',
      'BIOS 里确认内存频率、启动项、风扇曲线',
    ],
  },
]

/** 播放器嵌入地址（B 站官方 iframe 播放器） */
export function videoEmbedUrl(video) {
  const page = video.page ?? 1
  return `https://player.bilibili.com/player.html?bvid=${video.bvid}&page=${page}&high_quality=1&danmaku=0&autoplay=1`
}

/** 视频原页面地址 */
export function videoPageUrl(video) {
  return `https://www.bilibili.com/video/${video.bvid}/?p=${video.page ?? 1}`
}

/** 秒 → 1:16:45 / 2:25 */
export function formatVideoDuration(seconds) {
  const total = Math.max(0, Math.round(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60
  const pad = (value) => String(value).padStart(2, '0')
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(rest)}`
    : `${minutes}:${pad(rest)}`
}

/** 播放量 → 3044 万 */
export function formatVideoViews(views) {
  if (!views) return ''
  if (views >= 100000000) return `${(views / 100000000).toFixed(1)} 亿`
  if (views >= 10000) return `${Math.round(views / 10000)} 万`
  return String(views)
}

/** 全部视频总时长（小时，保留 1 位小数） */
export function videoTotalHours() {
  const total = VIDEO_TUTORIALS.reduce((sum, video) => sum + video.duration, 0)
  return Math.round((total / 3600) * 10) / 10
}

/** 找到与某个教学步骤对应的视频：优先分步精讲，其次全流程 */
export function videoForStep(stepId) {
  if (!stepId) return null
  return (
    VIDEO_TUTORIALS.find(
      (video) => video.group === 'topic' && video.stepIds.includes(stepId),
    ) ??
    VIDEO_TUTORIALS.find((video) => video.stepIds.includes(stepId)) ??
    null
  )
}
