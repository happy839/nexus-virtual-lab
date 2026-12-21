# NEXUS VIRTUAL LAB · 三维装机与维修实训

面向计算机硬件教学的三维虚拟实验室。首页提供组装与维修、网络拓扑、数据工程和网络安全四个入口。组装与维修已开放实训，其余三个模块可查看实验计划。

## 第一次看，从这里开始

![当前版本的四模块首页](docs/module-home.jpg)

### 组装与维修实训

![装机工作台的三维整机，左侧可选配硬件，上方可切换拆解和逐件拆装](docs/assembly-workbench.jpg)

### 实验室特色

- **在整机里看清硬件细节**。用鼠标旋转、缩放和聚焦，观察主板插槽、显卡散热器和线材走向。硬件库标注建模方式，包括 Blender 建模、实物图建模和示意模型。
- **动手操作螺丝、卡扣和拉杆**。例如，拆显卡要先松开挡板螺丝，再打开 PCIe 卡扣。装回后要重新锁紧。抽出路径有遮挡时，工作台会提示先移开相应部件。[查看逐件拆装](docs/disassembly.md)
- **选配后就能检查装配问题**。选错插槽或内存规格时有兼容性反馈。换上长显卡、大散热器或高马甲内存时，可检查机箱空间和部件间的干涉。
- **维修要经过诊断、换件和复测**。学生先读报修单，再判断故障原因、更换零件并验证结果。综合考核中，装配与自检占 50 分，诊断与维修占 50 分，可下载操作成绩记录。[查看评分明细](docs/assessment.md)

想亲手操作，请按下方步骤在电脑运行项目，然后从首页点 **组装与维修 → 装机实训**。当前可通过本地运行体验。

## 在电脑运行

```bash
npm ci
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

## 组装与维修

- **硬件认知**：在三维工作台观察主板、内存和固态硬盘，完成部件识别任务。
- **装机实训**：自由选配、检查装配空间并进行开机自检。显卡、内存、CPU、散热器和 M.2 固态硬盘支持带紧固步骤的拆装。
- **故障排查**：根据报修单诊断故障，更换部件后复测。
- **综合考核**：装配与自检占 50 分，诊断与维修占 50 分。

浏览器加载的三维模型存放在 `public/models/`，可编辑的 Blender 工程和建模脚本存放在 `blender/`。建模工作流见 [Blender 硬件建模技能](docs/skills/blender-hardware-workbench/SKILL.md)。

## 原版工作台与仿真

- Tab 1：台式机组装
  - CPU、主板、内存、SSD、HDD、GPU、电源、散热器八大件
  - 显示器、键盘、鼠标、音箱四类外设，仅作 3D 展示
  - 办公、3A 游戏、Blender 渲染三类任务
  - 插槽、内存代数硬校验
  - 电源降频、散热撞墙、内存容量惩罚
  - 整机跑分、硬件利用率、瓶颈诊断和优化建议
- Tab 2：异构算力集群
  - 服务器 CPU、训练 GPU、FPGA、NPU、InfiniBand、HBM/内存、机架电源
  - CNN 训练、LLM 推理、FFT 信号处理、数据预处理四类任务
  - PCIe、IB、显存、功耗四因子独立惩罚
  - 理论峰值、实测吞吐、每块硬件发挥率、性能时序曲线
  - 自动瓶颈诊断与配套优化方案
- 3D 交互
  - PC 模式为开放式 ATX 机箱，支持拖拽硬件到槽位
  - 集群模式为 A1 机架，支持自由增减硬件单元
  - 兼容性冲突标红，仿真运行时显示数据流粒子
- 通用功能
  - 本地保存多套方案
  - 同模式最多 4 套方案横向对比
  - 导出独立 HTML 仿真报告

## 目录结构

```text
src/
  data/
    hardware/pc-hardware.json           # PC 硬件库，68 条
    hardware/cluster-hardware.json      # 集群硬件库，42 条
    demo-configs.json                   # 3 套 PC + 2 套集群示例
    hardwareCatalog.js                  # 分类与索引
    simulationConfig.js                 # 任务与规则常量
  simulation/
    pcSimulator.js                      # PC 独立仿真引擎
    clusterSimulator.js                 # 集群独立仿真引擎
  components/
    HardwareLabScene.jsx                # ATX 机箱与 A1 机架 3D 场景
    PerformanceChart.jsx                # SVG 性能曲线
  App.jsx                               # 三栏工作台、保存对比与报告
  styles.css
docs/
  simulation-pseudocode.md              # 两套仿真伪代码与公式
  product-comparison.md                 # 同类产品对照
```

## 扩展方式

新增 PC 硬件时，在 `pc-hardware.json` 中补入一个同结构条目即可，分类由 `type` 自动识别。新增集群硬件时，在 `cluster-hardware.json` 中补入条目，并保证 `task_adapt` 为四元素数组。

如需增加新的任务类型，先扩展 `simulationConfig.js` 中的任务配置，再在对应仿真引擎中增加基准索引或任务分支。3D 展示无需与仿真规则耦合，可以继续按现有 `type` 色板和机架模块生成。
