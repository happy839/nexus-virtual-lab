# NEXUS VIRTUAL LAB

面向计算机组成原理与异构计算教学的三维虚拟实验室。当前核心模块包含两套完全隔离的硬件自由选配和仿真环境。

## 运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

## 当前能力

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
