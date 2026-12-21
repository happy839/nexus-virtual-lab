# 101 工作台 · X870 样机

开发服务器启动后访问 [三件套](http://127.0.0.1:5189/?studio=101&kit=x870)。这是独立预览，退出后回到原装机配置。选内存或固态硬盘，再点“单件”看正面。滚轮缩放，双击聚焦，左键旋转，右键平移。

## 素材与精度

- [MSI MAG X870 TOMAHAWK WIFI](https://www.msi.com/Motherboard/MAG-X870-TOMAHAWK-WIFI/Specification) 的板型与接口位置参照产品资料和项目内照片。reference.json 保存正视图定位数据。PCB 和部分散热装甲使用 public/hardware/mb-x870-tomahawk.jpg，比赛公开展示前需确认照片及品牌素材使用权限。
- [Kingston FURY Beast KF560C36BWEK2-32](https://www.kingston.com/datasheets/KF560C36BWEK2-32.pdf) 为白色双条套件。单件视图展示一条。缺口与槽内凸键共用定位基准。
- [Kingston KC3000 2048GB](https://www.kingston.com/en/ssd/kc3000-nvme-m2-solid-state-drive) 按 2280 外形建模。装入时移除对应散热盖以便观察。
- 没有厂商 CAD。器件高度、背面、插座触点、细小丝印及标识均做了近似或简化，不适合做尺寸检验或针脚计数。

## 复现

在项目根目录使用 Blender 5.3.1，以下第一条会重新生成并覆盖 Tomahawk.blend 与 public/models/x870 下的三个 GLB。手工编辑前另存副本。

```powershell
$blender = 'D:\steam\steamapps\common\Blender\blender.exe'
& $blender -b --factory-startup --python-exit-code 1 -P blender/x870/build.py
& $blender -b --factory-startup blender/x870/Tomahawk.blend --disable-autoexec --python-exit-code 1 -P blender/x870/proof.py
node scripts/checkX870.mjs
node scripts/checkStudio.mjs
```

后两项需要本机 Chrome 和正在运行的 5189 开发服务。proof.py 临时添加台面和微表面纹理，仅用于 Cycles 对照图。网页实时截图见 .codex-qa/x870/kit.png，离线图为同目录的 full.png、macro.png 和 pair.png。

## 两台整机

[North XL · X870](http://127.0.0.1:5189/?studio=101&kit=north) 的九个型号均走 Blender 资产路径。点“清空装机”后，先装机箱，再装主板和处理器，之后按类别选择列表第一款，逐件安装。点击“载入样机”恢复当前预览。点击“退出预览”回到原来工作台。

[Intel · B760](http://127.0.0.1:5189/?studio=101&kit=intel) 改用现有 B760 实物图主板与三个新模型。SATA 盘通过右侧竖装托架展示，托架为教学布局。两台均为开侧板观察状态。自检使用库内模拟功耗和插槽规则，不验证实际电气、热性能、走线或 BIOS 支持。扇叶为静态网格。显卡、电源与硬盘条目未限定所有厂商版本，以下选用具体外观参考。背面、电源端子、丝印、散热片和紧固件有简化。主板照片及商标参赛使用权限仍需核对。

|部件|资料|
|---|---|
|North XL Mesh|[Fractal 规格图](https://assets.fractal-design.com/files/uxzbxy2o/production/b37905543999e978d5829a0baf766a6e086de742.pdf)|
|Ryzen 7 7800X3D|[AMD](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7800X3d.html)|
|RTX 4080 SUPER|[MSI SUPRIM X，336 × 142 × 78 mm](https://storage-asset.msi.com/datasheet/vga/global/GeForce-RTX-4080-SUPER-16G-SUPRIM-X.pdf)|
|RTX 4090|[MSI SUPRIM X 24G，336 × 142 × 78 mm，3×DP 1.4a + 1×HDMI 2.1a，16-pin](https://storage-asset.msi.com/datasheet/vga/global/GeForce-RTX-4090-SUPRIM-X-24G.pdf)|
|AK400|[DeepCool](https://global.deepcool.com/products/Cooling/cpuaircoolers/AK400-Performance-CPU-Cooler-1700-AM5/2021/15222.shtml)|
|FOCUS GX-750|[Seasonic ATX 3.0](https://seasonic.com/atx3-focus-gx/)|
|BarraCuda 2 TB|[Seagate ST2000DM008](https://www.seagate.com/files/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550L.pdf)|
|Core i7-14700K|[Intel 封装尺寸](https://www.intel.com/content/www/us/en/products/sku/236783/intel-core-i7-processor-14700k-33m-cache-up-to-5-60-ghz/specifications.html)|
|NH-U12S|[Noctua](https://www.noctua.at/en/products/nh-u12s/specifications)|
|MX500 1 TB|[Crucial CT1000MX500SSD1](https://content.crucial.com/content/dam/crucial/ssd-products/mx500/flyer/crucial-mx500-ssd-productflyer-letter-en.pdf)|

生成顺序如下。请使用独立的后台进程，脚本会重新生成对应的源文件和 GLB。tower.py 从 Tomahawk.blend 引入主板套件。网页另外绘制电源线和竖装托架。

```powershell
& $blender -b --factory-startup --python-exit-code 1 -P blender/x870/gpu4090.py -- --proof
& $blender -b --factory-startup --python-exit-code 1 -P blender/x870/tower.py -- --proof
& $blender -b --factory-startup --python-exit-code 1 -P blender/x870/alternates.py
node scripts/checkNorth.mjs
node scripts/checkStudio.mjs
```

NorthXL.blend 保存整机。Alternates.blend 存放三个替换件。GPU4090.blend 是 4090 的独立源文件，导出 public/models/x870/gpu4090.glb（336 × 142 × 78 mm 外形，目录键 gpu-rtx4090-24g）。目录里该条目写的 356 mm 是通用上限，SUPRIM X 实物按 336 mm 建模，座位沿用 4080 SUPER 的三槽位置。geometry.py 负责网格与材质，hardware.py 负责风扇等零部件及分组导出。4090 的 PCB、三风扇、分三段的气流控制鳍片、开窗背板、16-pin 与挡板输出为独立网格；风扇叶形与 4080 SUPER 共用同一套 TORX 5.0 基本形状，丝印、开孔和背面均有简化。
