// 装机视频教程库
// 全部为 B 站（bilibili.com）公开视频，版权归原作者所有，页面内以官方播放器嵌入。
// 封面已下载到 public/videos/covers/，避免 B 站图片站外引用被防盗链拦截（403）。
// page 字段 = 视频分P，用于「跳到对应步骤」：例如《传说级装机教程》P5 就是安装内存。
// 新增视频：填 bvid、page（分P，默认 1）、stepIds（对应 PC_GUIDE_STEPS 的 id）。
// group：build 整机安装 / part 分步专题 / os 系统安装。

export const VIDEO_GROUPS = [
  { id: 'build', label: '整机安装', hint: '一台机器从零件到点亮' },
  { id: 'part', label: '分步专题', hint: '卡在哪一步，就看哪一段' },
  { id: 'os', label: '系统安装', hint: '装完机之后：做盘、分区、装系统' },
]

export const VIDEO_TUTORIALS = [
  // ---------------------------------------------------------------- //
  // 整机安装：完整装一台，适合第一次装机整段看一遍                   //
  // ---------------------------------------------------------------- //
  {
    id: 'build-full',
    bvid: 'BV1BG4y137mG',
    page: 1,
    title: '全网最好的装机教程（三维动画）',
    up: '硬件茶谈',
    duration: 4605,
    views: 30442227,
    tag: '三维动画',
    group: 'build',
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
    id: 'build-baitv',
    bvid: 'BV1N14y1h7fC',
    page: 1,
    title: '0 基础 DIY 装机教程（2022-2025 完整版）',
    up: '白TV',
    duration: 2344,
    views: 1593830,
    tag: '零基础实拍',
    group: 'build',
    level: '跟着做',
    cover: '/videos/covers/build-baitv.jpg',
    stepIds: ['motherboard'],
    summary:
      '39 分钟真人实拍，从拆箱、认件到最后开机进 BIOS，全程没人跳过步骤。讲解语速慢、镜头稳，适合边看边跟着装——比三维动画更有「手该怎么放」的实感。',
    keyPoints: [
      '开箱后先核对主板挡板、螺丝包、SATA 线是否齐全',
      '主板在机箱外先装好 CPU、内存、散热器，再整体入箱',
      '装完先不盖侧板就开机，方便排查问题',
    ],
  },
  {
    id: 'build-guide',
    bvid: 'BV1PC4y1D7Qi',
    page: 1,
    title: '怎样组装一台电脑？装机教程一对一指导版',
    up: '排雷数码港',
    duration: 2048,
    views: 338670,
    tag: '一对一讲解',
    group: 'build',
    level: '新手友好',
    cover: '/videos/covers/build-guide.jpg',
    stepIds: ['motherboard'],
    summary:
      '34 分钟，以「老师带学生」的方式讲一台整机怎么装：每装一步先说为什么，再动手。适合完全不理解装机顺序、只知道要拧螺丝的同学。',
    keyPoints: [
      '先讲顺序逻辑（为什么先装 CPU 再进机箱），再看操作',
      '机箱风道：前进后出、下进上出，风扇朝向别装反',
      '每完成一段就自检一次，别等全装完才发现问题',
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
    tag: '双平台实拍',
    group: 'build',
    level: '最详细',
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

  // ---------------------------------------------------------------- //
  // 分步专题：卡在某一步时直接看对应的几分钟                          //
  // ---------------------------------------------------------------- //
  {
    id: 'step-cpu',
    bvid: 'BV1UU4y1c74o',
    page: 4,
    title: '安装 CPU：Intel LGA 平台',
    up: '天才赵德柱',
    duration: 145,
    views: 4973702,
    tag: '分步精讲',
    group: 'part',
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
    group: 'part',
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
    group: 'part',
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
    group: 'part',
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
    group: 'part',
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
    group: 'part',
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
    group: 'part',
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
    tag: '电源接线',
    group: 'part',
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
    group: 'part',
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
    id: 'gpu-4k',
    bvid: 'BV1jy411q7bB',
    page: 1,
    title: '4K 显卡无损安装教程（100 个镜头全程实拍）',
    up: '爱斯机魔人',
    duration: 365,
    views: 118453,
    tag: '显卡特写',
    group: 'part',
    cover: '/videos/covers/gpu-4k.jpg',
    stepIds: ['gpu'],
    summary:
      '6 分钟 4K 微距实拍：PCIe 卡扣怎么按、金手指插到什么程度、挡板螺丝怎么对齐。显卡值钱，怕插坏的同学先看这段。',
    keyPoints: [
      'PCIe 插槽尾部有个小卡扣，插之前先往外掰开',
      '金手指要完全没入插槽，从侧面看不到金手指边缘',
      '40 系 / 50 系新卡先接好转接线再上机，别硬弯',
    ],
  },

  // ---------------------------------------------------------------- //
  // 系统安装：从做启动盘到装完开荒，一条路径走完                      //
  // ---------------------------------------------------------------- //
  {
    id: 'os-bios-boot',
    bvid: 'BV1WL411b7kD',
    page: 1,
    title: 'BIOS 设置 U 盘启动装系统',
    up: 'xuxiaohehe',
    duration: 396,
    views: 391840,
    tag: 'BIOS 启动项',
    group: 'os',
    cover: '/videos/covers/os-bios-boot.jpg',
    summary:
      '6 分半，专门解决「启动盘插上了但电脑还是进原系统」这个坎：开机按哪个键进 BIOS、启动项怎么调、UEFI 与 Legacy 怎么选。',
    keyPoints: [
      '华硕 Del、微星 Del、技嘉 Del、华擎 F2，品牌不同按键不同',
      '临时启动菜单：F8 / F11 / F12，不用改 BIOS 也能选 U 盘',
      '新平台一律选 UEFI 开头的 U 盘项，别选 Legacy',
    ],
  },
  {
    id: 'os-pe-boot',
    bvid: 'BV1zK4y1K7V8',
    page: 1,
    title: '从 0 起步：把 U 盘做成 PE 启动盘',
    up: '乘为DIY鑫哥',
    duration: 691,
    views: 1803667,
    tag: '启动盘制作',
    group: 'os',
    cover: '/videos/covers/os-pe-boot.jpg',
    summary:
      '11 分半，从「什么是 PE」讲起：下载微 PE、写入 U 盘、放系统镜像进去、开机进 PE 桌面。全程没有广告软件捆绑，适合第一次做启动盘。',
    keyPoints: [
      'U 盘 8G 以上，制作会被格式化，先备份里面东西',
      '用微 PE 这类纯净工具，别用来路不明的「一键装机大师」',
      '镜像只从微软官网或 MSDN 类可信源下，别下 GHOST 版',
    ],
  },
  {
    id: 'os-win10-usb',
    bvid: 'BV1DS421c7hG',
    page: 1,
    title: 'U 盘安装 Win10 完整流程（官方纯净版）',
    up: 'IT豪哥',
    duration: 364,
    views: 690492,
    tag: 'Win10 安装',
    group: 'os',
    cover: '/videos/covers/os-win10-usb.jpg',
    summary:
      '6 分钟走完 Win10 官方镜像 U 盘安装全流程：选择语言、自定义安装、分区、等待部署、首次设置。节奏紧凑，适合已经会做启动盘的人复习流程。',
    keyPoints: [
      '安装类型选「自定义：仅安装 Windows」，别选升级',
      '新硬盘要先「新建」分区，系统会自动生成 EFI 引导分区',
      '装完先断网再进桌面，能跳过强制微软账号登录',
    ],
  },
  {
    id: 'os-win11-rufus',
    bvid: 'BV1bt421L7t1',
    page: 1,
    title: 'U 盘安装 Win11 完整流程（Rufus 启动盘 · 免 TPM）',
    up: 'IT豪哥',
    duration: 562,
    views: 1052108,
    tag: 'Win11 安装',
    group: 'os',
    cover: '/videos/covers/os-win11-rufus.jpg',
    summary:
      '9 分半：用 Rufus 直接把官方 ISO 写成启动盘，勾掉 TPM 2.0 与安全启动检查，老机器也能装 Win11。含分区与首次设置。',
    keyPoints: [
      'Rufus 写盘时勾「移除 TPM 2.0 和安全启动要求」',
      '同时勾「移除在线账号要求」，能建本地账户',
      '分区表选 GPT，目标系统选 UEFI（非 CSM）',
    ],
  },
  {
    id: 'os-win11-tpm',
    bvid: 'BV1qQ4y1q7BD',
    page: 1,
    title: '官方原版 Win10 / Win11 安装（绕过 TPM 与 CPU 限制）',
    up: '破坏王老唐',
    duration: 830,
    views: 3554285,
    tag: '绕过限制',
    group: 'os',
    cover: '/videos/covers/os-win11-tpm.jpg',
    summary:
      '13 分 50 秒，355 万播放。核心是教你在安装界面用注册表绕过 TPM 与本代 CPU 白名单——老平台想上 Win11 的看这段最省事。',
    keyPoints: [
      '提示「此电脑不满足要求」时按 Shift+F10 调出命令行',
      'regedit 建 LabConfig 项，把 BypassTPMCheck 等设为 1',
      '绕过限制能装，但后续大版本更新可能再被拦',
    ],
  },
  {
    id: 'os-win11-official',
    bvid: 'BV1yntJzmEyH',
    page: 1,
    title: 'Windows 11 系统安装教程（官方纯净版 · 超详细）',
    up: '强哥的电脑游戏世界',
    duration: 3948,
    views: 1963874,
    parts: 6,
    tag: 'Win11 详解',
    group: 'os',
    cover: '/videos/covers/os-win11-official.jpg',
    summary:
      '1 小时 6 分、6 个分P：从微软官网下镜像、做启动盘、装系统、跳过联网、装驱动、激活，全程无插件无广告。想要一步一步全看完的选这个。',
    keyPoints: [
      '从微软官网「下载 Windows 11」页拿官方媒体创建工具最稳',
      '首次设置按 Shift+F10 输 oobe\\bypassnro 可跳过联网',
      '装完先装芯片组驱动，再装显卡驱动与网卡驱动',
    ],
  },
  {
    id: 'os-install',
    bvid: 'BV1DJ411D79y',
    page: 1,
    title: '超详细 Win10 安装教程（官方 ISO 直装 + PE 两种方法）',
    up: '硬件茶谈',
    duration: 2454,
    views: 24112882,
    stepIds: ['power-on'],
    tag: '双方法对比',
    group: 'os',
    level: '入门首选',
    cover: '/videos/covers/os-install.jpg',
    summary:
      '41 分钟讲完做启动盘、BIOS 调启动顺序、分区、装系统全过程，含 UEFI+GPT 与 Legacy+MBR 两种方式。播放量 2400 万，装系统视频里的天花板。',
    keyPoints: [
      '启动盘用官方工具做，别用来路不明的 PE 镜像',
      '新平台一律 UEFI + GPT，装完进 BIOS 开 XMP / EXPO',
      '系统装好先打芯片组驱动，再装显卡驱动',
    ],
  },
  {
    id: 'os-pe-quick',
    bvid: 'BV1vT4y1n7JX',
    page: 1,
    title: 'PE 装系统保姆教程（微 PE · 3 分钟速通）',
    up: '阿翔装机啊',
    duration: 175,
    views: 2495815,
    tag: '极速版',
    group: 'os',
    cover: '/videos/covers/os-pe-quick.jpg',
    summary:
      '只有 2 分 55 秒，249 万播放。已经装过一次、只想回忆操作顺序的人看这个最快：做盘 → 进 PE → 分区 → 还原镜像。',
    keyPoints: [
      'PE 里用 DiskGenius 分区，GPT 表 + ESP 分区必备',
      '还原用 WinNTSetup 或 CGI，注意选对引导分区',
      'PE 装完记得拔 U 盘再重启，否则又进 PE',
    ],
  },
  {
    id: 'os-reinstall',
    bvid: 'BV1qf4y1776C',
    page: 1,
    title: '无需 U 盘：Windows 重装系统教程',
    up: '机械师只只',
    duration: 1100,
    views: 3498699,
    tag: '免 U 盘重装',
    group: 'os',
    cover: '/videos/covers/os-reinstall.jpg',
    summary:
      '18 分钟，350 万播放。手上没有 U 盘、又想把系统重装一遍的备用方案：从现有系统直接挂载镜像重装，保留文件也讲清楚了。',
    keyPoints: [
      '用「重置此电脑」或直接运行 ISO 里的 setup.exe',
      '选「保留个人文件」≠ 备份，重要资料还是先拷出来',
      'C 盘剩余空间要留够 20G 以上，否则解压会失败',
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
    tag: '装完验收',
    group: 'os',
    cover: '/videos/covers/os-install-deep.jpg',
    summary:
      '3 小时 5 分、9 个分P：装系统、激活、驱动、BIOS 基础设置、稳定性压力测试。装机完成后想做完整验收就看这个。',
    keyPoints: [
      '驱动按「芯片组 → 显卡 → 网卡」的顺序装',
      '烤机 30 分钟，看温度和功耗是否稳定',
      'BIOS 里确认内存频率、启动项、风扇曲线',
    ],
  },
  {
    id: 'os-first-run',
    bvid: 'BV1oUw9zKEDb',
    page: 1,
    title: '新机开荒：系统调教与基础设置',
    up: '天才赵德柱',
    duration: 1380,
    views: 1456999,
    tag: '装完开荒',
    group: 'os',
    cover: '/videos/covers/os-first-run.jpg',
    summary:
      '23 分钟，装完系统之后该做的事：关闭开机自启、改默认下载路径、装运行库、分区盘符、必装软件清单。新手最容易忽略的一步。',
    keyPoints: [
      '系统装完先激活、再更新，最后装驱动和软件',
      '把「下载 / 文档」默认路径改到 D 盘，减轻 C 盘压力',
      '装运行库合集（VC++ / DirectX），否则游戏会报缺 dll',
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

/** 某个分组的总时长（小时，保留 1 位小数） */
export function videoGroupHours(groupId) {
  const total = VIDEO_TUTORIALS.filter((video) => video.group === groupId).reduce(
    (sum, video) => sum + video.duration,
    0,
  )
  return Math.round((total / 3600) * 10) / 10
}

/** 全部视频总时长（小时，保留 1 位小数） */
export function videoTotalHours() {
  const total = VIDEO_TUTORIALS.reduce((sum, video) => sum + video.duration, 0)
  return Math.round((total / 3600) * 10) / 10
}

/** 找到与某个教学步骤对应的视频：分步专题优先，其次系统安装，最后整机全流程 */
export function videoForStep(stepId) {
  if (!stepId) return null
  const byGroup = (groupId) =>
    VIDEO_TUTORIALS.find(
      (video) => video.group === groupId && (video.stepIds ?? []).includes(stepId),
    )
  return (
    byGroup('part') ??
    byGroup('os') ??
    byGroup('build') ??
    VIDEO_TUTORIALS.find((video) => (video.stepIds ?? []).includes(stepId)) ??
    null
  )
}
