# RTX 4090 主机模型（Blender 资产 + 工作台装配）

### 用户原始 QUERY
> 用该技能构建一台 RTX 4090 主机模型

### 明确调整
无

### 需求清单
- r1（must, content_quality）：按 blender-hardware-workbench 技能流程，在 Blender 中为 RTX 4090 建立**独立可编辑网格**（自有 PCB、散热器、风扇、背板、挡板、供电接口、丝印），不得复用其他 SKU 网格仅换标签/颜色。
- r2（must, delivery）：导出 GLB 到项目既有资产路径 `public/models/x870/`，并在 GLB 中核对尺寸、朝向与资产路径。
- r3（must, content_quality）：按目录稳定 SKU 键 `gpu-rtx4090-24g` 注册到工作台（`BlenderParts.jsx` 映射、`Rig.jsx` 座位与显示逻辑），保留其他目录条目与表示标签。
- r4（must, content_quality）：在当前 Vite 应用的真实工作台中验证：选中该 SKU 后安装到整机、单件视图、缩放旋转、窄视口，截图取证；确认与机箱/主板/供电线的间隙与遮挡。
- r5（ideal, content_quality）：如实报告近似几何、照片参考与未验证项。

### 环境理解
- 项目：NEXUS VIRTUAL LAB（Vite + R3F），根目录 `C:\Users\1\Documents\ChatGPT\3D Vision Model`；开发服务已在 5189 端口运行（HTTP 200）。
- Blender 5.3.1：`D:\steam\steamapps\common\Blender\blender.exe`；Chrome 可用；node v22。
- 既有管线：`blender/x870/{geometry.py,hardware.py,tower.py}` → `public/models/x870/*.glb`；`src/studio/BlenderParts.jsx` 做目录 ID→GLB 映射，`Rig.jsx` 定位与相机。
- 现有 premier GPU：`gpu-rtx4080s-16g` → `suprim.glb`，座位 `base.at([1.68, slot+.29], .80)`；目录 `gpu-rtx4090-24g` 目前只有 camera 无关的示意几何。
- 检查脚本：`scripts/checkNorth.mjs`、`scripts/checkStudio.mjs`（GPU 目录数量 50、示意模型计数需随新增 Blender 资产更新）。

### 规划及进度
#### 当前计划
- [x] 核实变体：MSI RTX 4090 SUPRIM X 24G，336 × 142 × 78 mm，3×DP 1.4a + 1×HDMI 2.1a，16-pin
- [x] 新建 `blender/x870/gpu4090.py`（PCB/汽化腔/三段鳍片/三风扇/开窗背板/16-pin/挡板），导出 `gpu4090.glb`
- [x] GLB 包围盒核对：338.9 × 143.8 × 79.4 mm（含倒角与丝印凸起），朝向与 suprim 一致
- [x] 注册：`BlenderParts.jsx` gpuAssets/isDetailedGPU，`Rig.jsx` 走 premium 座位；`checkStudio` GPU 示意计数改为 2
- [x] 工作台验证：整机安装 + 自检通过（640 W / 750 W）、单件、缩放、旋转、窄视口 360×820，截图已存档
- [x] README 素材表补 4090 行与生成顺序；报告本轮结果

#### 未解决项与下一步
- 未覆盖：小机箱长度冲突路径。目录中没有同时支持 ATX 主板且 maxGpuLength < 356 的机箱，合法组合下无法复现；浏览器端仅确认“未装主板时显卡不可安装”的守卫（legend「请先安装主板。」）。冲突规则代码未改动，不在本轮范围。
- 待复核（可选）：网页端风扇叶形与 4080 SUPER 共用 TORX 5.0 基本形状，如需两卡叶片区分需另建叶片网格。

### 关键证据及证据分析
- 资产：`public/models/x870/gpu4090.glb`（33 网格 / 15 材质 / 1.9 MB），包围盒 338.9 × 143.8 × 79.4 mm，目标 336 × 142 × 78 mm；超出部分来自倒角、环形装饰与丝印，属建模近似。
- 源文件：`blender/x870/GPU4090.blend`（可编辑），构建脚本 `blender/x870/gpu4090.py`。
- 注册链：`src/studio/BlenderParts.jsx:29` gpuAssets、`:89` GPU 分支；`src/studio/Rig.jsx:571/592` premium 座位与线缆偏移。
- 回归：`node scripts/checkStudio.mjs` 通过；`node scripts/checkNorth.mjs` 通过（North/Intel 两套整机自检）。
- 浏览器实测（5189，Chrome/SwiftShader）：`.codex-qa/rtx4090/{gpu-selected,mounted,solo,solo-zoom,solo-orbit,phone,mounted-again}.png`；选中目录项显示「Blender 建模」，安装后 legend「已就位」，自检通过，功耗 640 W / 750 W。
- 离线图 `.codex-qa/rtx4090/gpu.png` 为 Blender Cycles 渲染，仅作几何核对，不代表网页实时画面。

### 工具使用与问题反馈
- `grep` 在读取 `README.md` 时连续返回 unknown_tool_error（含中文模式与纯 ASCII 模式），改用 read 工具定位后编辑成功。
- `node` 直接 import `src/simulation/pcSimulator.js` 报 ERR_MODULE_NOT_FOUND（无扩展名导入需打包器），未改源码，放弃该取证方式。
- 首次构建的 GLB 包围盒 353 × 155 × 114 mm：导轨偏出、风道槽超出高度、挡板 z 基准错误（box 的 z 为基准面而非中心），已按修正值重建并复测。
- 并发风险（19:06 实测）：同一工程内有另一个 Codex 会话在跑 LGA1700/Intel 主板批次，最近 2 分钟写入 `blender/x870/hardware.py`、`motherboards.py`、`Intel-Motherboards.blend`、`scripts/checkBoards.mjs`、`src/studio/lga1700-board-reference.json` 与 5 个主板 GLB，并产出 `.codex-qa/lga1700-boards/*.png`。`hardware.py` 是 gpu4090.py 的共享依赖，且两边共用 5189 的 Vite（--strictPort）与同一 public/models/x870 目录 → 本轮 18:56 的构建与 18:59–19:01 的截图/回归存在被对方改动污染的可能，结论需在独占窗口重跑确认。

### 中间产物与文档
- `.codex-qa/rtx4090/shot.mjs`：主路径截图脚本（安装/单件/缩放/旋转/窄屏）。
- `.codex-qa/rtx4090/wrong.mjs`：误选路径尝试脚本（未装主板时被守卫拦截）。
- `docs/rtx4090-model-task.md`：本工作文档。