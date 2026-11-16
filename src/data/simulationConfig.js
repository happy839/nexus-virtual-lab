export const PC_TASKS = {
  office: {
    key: 'office',
    name: '办公任务',
    code: 'OFFICE',
    benchmarkIndex: 0,
    memoryNeed: 16,
    threadsNeed: 8,
    weights: {
      CPU: 0.4,
      GPU: 0.05,
      Memory: 0.2,
      SSD: 0.22,
      HDD: 0.13,
    },
    description: '浏览器、办公套件、视频会议与轻量多任务。',
  },
  game: {
    key: 'game',
    name: '3A 游戏任务',
    code: 'AAA GAME',
    benchmarkIndex: 1,
    memoryNeed: 32,
    threadsNeed: 12,
    weights: {
      CPU: 0.28,
      GPU: 0.55,
      Memory: 0.09,
      SSD: 0.06,
      HDD: 0.02,
    },
    description: '高帧率图形管线、资产流式加载与实时物理模拟。',
  },
  render: {
    key: 'render',
    name: 'Blender 渲染',
    code: 'BLENDER',
    benchmarkIndex: 2,
    memoryNeed: 64,
    threadsNeed: 20,
    weights: {
      CPU: 0.32,
      GPU: 0.5,
      Memory: 0.11,
      SSD: 0.05,
      HDD: 0.02,
    },
    description: 'Cycles 光线追踪、场景缓存、几何与材质处理。',
  },
}

export const CLUSTER_TASKS = {
  cnn: {
    key: 'cnn',
    name: 'CNN 图像训练',
    code: 'CNN TRAIN',
    precision: 'fp16',
    precisionLabel: 'FP16',
    taskIndex: 0,
    requiredMemoryPerNode: 160,
    interconnectGBps: 40,
    description: '大批量卷积训练，强调 FP16 算力、显存容量和梯度同步带宽。',
  },
  llm: {
    key: 'llm',
    name: 'LLM 大模型推理',
    code: 'LLM SERVE',
    precision: 'fp16',
    precisionLabel: 'FP16',
    taskIndex: 1,
    requiredMemoryPerNode: 640,
    interconnectGBps: 80,
    description: '长上下文推理与 KV Cache，显存容量和跨节点带宽可能成为主瓶颈。',
  },
  fft: {
    key: 'fft',
    name: 'FFT 数字信号处理',
    code: 'FFT DSP',
    precision: 'fp32',
    precisionLabel: 'FP32',
    taskIndex: 2,
    requiredMemoryPerNode: 48,
    interconnectGBps: 16,
    description: '规则信号变换与低延迟流水线，更看重 FP32、数据通路和算子定制。',
  },
  preprocess: {
    key: 'preprocess',
    name: '数据预处理流水线',
    code: 'DATA PIPE',
    precision: 'int8',
    precisionLabel: 'INT8',
    taskIndex: 3,
    requiredMemoryPerNode: 96,
    interconnectGBps: 12,
    description: '解码、增强、批处理与数据搬运，强调 CPU、NPU 和系统内存吞吐。',
  },
}

export const CLUSTER_PRECISION_FIELD = {
  fp32: 'peak_fp32',
  fp16: 'peak_fp16',
  int8: 'peak_int8',
}

export const PC_REQUIRED_TYPES = [
  'CPU',
  'Motherboard',
  'Memory',
  'SSD',
  'HDD',
  'GPU',
  'PSU',
  'Case',
  'Cooler',
]

export const PC_PERIPHERAL_TYPES = [
  'Monitor',
  'Keyboard',
  'Mouse',
  'Speaker',
]

export const CLUSTER_COMPUTE_TYPES = ['Server CPU', 'Training GPU', 'FPGA', 'NPU']

export const CLUSTER_ACCELERATOR_TYPES = ['Training GPU', 'FPGA', 'NPU']
