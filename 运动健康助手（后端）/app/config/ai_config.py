"""
阿里云大模型API配置文件
"""
import os

# 阿里云通义千问大模型配置
ALIBABA_API_KEY = os.environ.get('ALIBABA_API_KEY', 'sk-7ddfacc25d214b2bb4a90712ab59d808')
MODEL_NAME = "qwen-max"  # 通义千问可用模型

# 报告生成配置
DEFAULT_REPORT_LENGTH = 2000  # 默认报告最大token长度
DEFAULT_TEMPERATURE = 0.7     # 创造性参数，越高创造性越强

# 错误重试配置
MAX_RETRIES = 3               # 最大重试次数
RETRY_DELAY = 2               # 重试间隔（秒） 