# NEXUS 双仿真引擎伪代码

两套仿真引擎完全隔离。`pcSimulator.js` 不读取集群硬件字段，`clusterSimulator.js` 不读取 PC 字段。

## 1. 台式机仿真

```text
FUNCTION simulate_pc(selection, task_key):
    task = PC_TASKS[task_key]
    hardware = lookup_pc_hardware(selection)
    required = [CPU, Motherboard, Memory, SSD, HDD, GPU, PSU, Cooler]

    errors = []
    FOR type IN required:
        IF selection[type] IS EMPTY:
            errors.add("MISSING_REQUIRED", type)

    cpu = selection.CPU
    motherboard = selection.Motherboard
    memory = selection.Memory
    cooler = selection.Cooler

    # 1. 硬兼容性校验，命中即阻断
    IF cpu.socket != motherboard.socket:
        errors.add("CPU_SOCKET")
    IF motherboard.memory_type NOT IN cpu.memory_type:
        errors.add("CPU_MEMORY_GEN")
    IF memory.memory_type != motherboard.memory_type:
        errors.add("MEMORY_GEN")
    IF memory.modules > motherboard.memory_slots:
        errors.add("MEMORY_SLOTS")
    IF cooler.socket NOT INCLUDE cpu.socket:
        errors.add("COOLER_SOCKET")

    # 2. 功耗校验
    total_power = SUM(item.power)
        WHERE item.type != "PSU" AND item IS NOT peripheral
    psu_capacity = selection.PSU.compatible.rated_power
    power_deficit = MAX(0, total_power - psu_capacity)
    power_load = total_power / psu_capacity

    IF power_deficit > 0:
        power_penalty = CLAMP(
            0.58 - (power_deficit / psu_capacity) * 0.28,
            0.40,
            0.58,
        )
    ELSE IF power_load > 0.90:
        power_penalty = 0.90
    ELSE:
        power_penalty = 1.00

    # 3. 散热校验
    heat_capacity = selection.Cooler.compatible.heat_capacity
    thermal_deficit = heat_capacity - cpu.power
    IF thermal_deficit < 0:
        thermal_penalty = CLAMP(
            0.18 + heat_capacity / cpu.power * 0.62,
            0.40,
            0.80,
        )
    ELSE:
        thermal_penalty = 1.00

    # 4. 内存需求校验，不阻断但降低性能
    memory_deficit = MAX(0, task.memory_need - memory.capacity)
    memory_penalty =
        1.00 IF memory_deficit == 0
        ELSE CLAMP(0.58 + memory.capacity / task.memory_need * 0.35, 0.58, 0.93)

    IF errors IS NOT EMPTY:
        RETURN error_report(errors)

    # 5. 基础跑分
    base_score = SUM(
        task.weights[type] * item.benchmark[task.benchmark_index]
    )

    # 6. 综合跑分
    combined_penalty =
        power_penalty * thermal_penalty * memory_penalty
    final_score = CLAMP(base_score * 94 * combined_penalty, 0, 10000)

    # 7. 各硬件利用率
    utilization = []
    FOR item IN hardware:
        IF item IS peripheral:
            utilization.add(item, null, role="仅可视化")
        ELSE IF item.type == "PSU":
            utilization.add(item, power_load * 100)
        ELSE IF item.type == "Cooler":
            utilization.add(item, cpu.power / heat_capacity * 100)
        ELSE:
            utilization.add(
                item,
                16 + task.weights[type] * 78 + benchmark * 0.28
            )

    # 8. 瓶颈判定优先级
    bottleneck =
        "电源功率不足"           IF power_deficit > 0
        "处理器温度撞墙"          IF thermal_deficit < 0
        "内存容量不足"            IF memory_deficit > 0
        MAX_PRESSURE(CPU, GPU, Memory) OTHERWISE

    RETURN {
        status, score, grade, utilization, bottleneck,
        diagnosis, suggestions, power, cooling, memory
    }
```

### PC 诊断文案模板

| 条件 | 文案 |
| --- | --- |
| `CPU_SOCKET` | `处理器插槽不匹配：{CPU} 为 {socket}，主板为 {socket}` |
| `MEMORY_GEN` | `内存代数不兼容：当前为 {memory_type}，主板仅支持 {memory_type}` |
| `POWER_THROTTLE` | `总功耗 {total}W 超过电源额定 {capacity}W，处理器与显卡无法同时维持峰值` |
| `THERMAL_THROTTLE` | `散热上限 {capacity}W 低于 CPU 功耗 {power}W，长时负载会触发温度撞墙` |
| `MEMORY_CAPACITY` | `任务建议 {need}GB，当前容量导致缓存与场景数据频繁换出` |
| 无错误 | `配置通过兼容性与功耗校验。相对短板为 {bottleneck}` |

## 2. 异构算力集群仿真

```text
FUNCTION simulate_cluster(selection, task_key, nodes):
    task = CLUSTER_TASKS[task_key]
    entries = lookup_cluster_hardware(selection)
    cpus = entries WHERE type == "Server CPU"
    accelerators = entries WHERE type IN [GPU, FPGA, NPU]
    psus = entries WHERE type == "Rack PSU"
    interconnects = entries WHERE type == "InfiniBand"
    memory = entries WHERE type == "HBM / Memory"

    errors = validate_required(cpus, accelerators, psus)

    # 1. PCIe 惩罚
    pcie_capacity = SUM(cpu.pcie_lane * quantity)
    pcie_demand = SUM(acc.pcie_lane * quantity)
                + SUM(ib.pcie_lane * quantity)
    pcie_deficit = MAX(0, pcie_demand - pcie_capacity)
    pcie_penalty =
        1 IF pcie_deficit == 0
        ELSE CLAMP(
            1 - pcie_deficit / pcie_capacity * 0.72,
            0.38,
            0.94,
        )

    # 2. IB 互联惩罚，仅多节点生效
    required_ib = task.interconnect_gbps * (nodes - 1)
    available_ib = SUM(ib.mem_bw * quantity)
    ib_penalty =
        1 IF required_ib == 0
        0.35 IF available_ib == 0
        ELSE CLAMP((available_ib / required_ib) ** 0.72, 0.35, 1)

    # 3. 显存惩罚
    accelerator_memory = SUM(acc.mem_cap * quantity)
    hbm_memory = SUM(mem.mem_cap * quantity)
        WHERE mem.sub_type NOT IN [System RAM, CXL Memory]
    available_memory = accelerator_memory + hbm_memory
    required_memory = task.required_memory_per_node * nodes
    memory_ratio = available_memory / required_memory
    memory_penalty =
        1 IF memory_ratio >= 1
        ELSE CLAMP(0.22 + memory_ratio * 0.68, 0.22, 0.92)

    # 4. 功耗惩罚
    total_power = SUM(item.power * quantity)
        WHERE type != "Rack PSU"
    psu_capacity = SUM(psu.power * quantity)
    power_deficit = MAX(0, total_power - psu_capacity)
    power_penalty = derive_power_penalty(total_power, psu_capacity)

    # 5. 理论峰值与任务适配
    precision_field = MAP[task.precision]
    theoretical_peak = SUM(compute_item[precision_field] * quantity)
    weighted_task_adapt = weighted_average(
        compute_item.task_adapt[task.task_index],
        weight = compute_item[precision_field] * quantity,
    )

    # 6. 最终发挥率
    factors = {
        pcie: pcie_penalty,
        interconnect: ib_penalty,
        memory: memory_penalty,
        power: power_penalty,
    }
    combined_penalty =
        pcie_penalty * ib_penalty * memory_penalty * power_penalty
    actual_throughput =
        theoretical_peak * weighted_task_adapt * combined_penalty
    overall_ratio = actual_throughput / theoretical_peak

    # 7. 单硬件发挥率
    FOR compute_item:
        utilization =
            task_adapt * combined_penalty * 100
    FOR interconnect:
        utilization = MIN(100, required_ib / available_ib * 100)
    FOR memory:
        utilization = memory_ratio * 100
    FOR psu:
        utilization = total_power / psu_capacity * 100

    # 8. 瓶颈判定
    bottleneck =
        "PCIe 通道拥塞"          IF pcie_penalty < 0.94
        "跨节点互联带宽不足"      IF ib_penalty < 0.94
        "显存容量触发换页"        IF memory_penalty < 0.94
        "机架供电触发降频"        IF power_penalty < 0.94
        "任务算子适配不足"        IF weighted_task_adapt < 0.72
        "集群资源相对均衡"        OTHERWISE

    RETURN {
        theoretical_peak,
        actual_throughput,
        utilization_percent,
        factors,
        per_hardware_performance,
        performance_series,
        bottleneck,
        diagnosis,
        suggestions,
    }
```

### 集群诊断文案模板

| 条件 | 文案 |
| --- | --- |
| PCIe 缺口 | `加速卡与网卡的 PCIe 需求超过 CPU 根端口能力 {deficit} Lane，数据入卡前已形成结构瓶颈` |
| IB 不足 | `跨 {nodes} 节点运行时，互联带宽仅达到任务需求的 {percent}%，算力单元出现数据等待` |
| 显存不足 | `任务需要 {required}GB 显存，当前可用 {available}GB，内存换页导致加速器利用率显著下降` |
| 供电不足 | `硬件总功耗 {total}W 超过机架电源能力 {capacity}W，全部加速单元进入降频` |
| 算子适配 | `当前 PCIe、互联、显存与供电均未形成严重短缺，主要损失来自 {task} 下的算子适配差异` |

## 3. 硬件库字段约定

PC 条目：

```json
{
  "id": "cpu-i5-14400f",
  "name": "Intel Core i5-14400F",
  "type": "CPU",
  "spec": "10 核 16 线程 · 4.7GHz · LGA1700",
  "power": 65,
  "compatible": {
    "socket": "LGA1700",
    "memoryType": ["DDR5", "DDR4"]
  },
  "benchmark": [72, 68, 70],
  "desc": "硬件说明文本"
}
```

集群条目：

```json
{
  "id": "gpu-h100-sxm",
  "name": "NVIDIA H100 SXM 80GB",
  "type": "Training GPU",
  "subType": "Data Center GPU",
  "peak_fp32": 67,
  "peak_fp16": 989,
  "peak_int8": 1979,
  "power": 700,
  "pcie_gen": 5,
  "pcie_lane": 16,
  "mem_cap": 80,
  "mem_bw": 3350,
  "task_adapt": [0.98, 0.93, 0.62, 0.7],
  "desc": "硬件说明文本"
}
```

`task_adapt` 依次对应：CNN 图像训练、LLM 大模型推理、FFT 数字信号处理、数据预处理流水线。
