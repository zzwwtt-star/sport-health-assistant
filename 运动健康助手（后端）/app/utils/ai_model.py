import requests
import json
import logging
import sseclient  # 添加SSE客户端支持

logger = logging.getLogger(__name__)

class AIModelClient:
    """阿里云通义千问大模型客户端"""

    def __init__(self, api_key):
        self.api_key = api_key
        self.api_url = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"
        self.model = "qwen-max"  # 修改为可用的模型名称

    def generate_exercise_report(self, user_info, exercise_data, prompt_template=None, stream=False):
        """
        根据用户信息和运动数据生成运动报告
        
        Args:
            user_info (dict): 用户信息，包含性别、年龄、身高、体重等
            exercise_data (dict): 运动数据，包含时间范围内的运动记录统计
            prompt_template (str, optional): 自定义的提示词模板
            stream (bool, optional): 是否使用流式输出，默认为False
            
        Returns:
            dict: 包含生成结果的字典，如果成功，包含内容；如果失败，包含错误信息
        """
        try:
            # 构建提示词
            prompt = self._build_prompt(user_info, exercise_data, prompt_template)
            logger.info(f"已构建提示词，长度: {len(prompt)}")
            
            if stream:
                # 使用流式输出方式
                return self._generate_stream(prompt)
            else:
                # 使用传统方式
                return self._generate_non_stream(prompt)
                
        except Exception as e:
            error_msg = f"生成运动报告时发生错误: {str(e)}"
            logger.error(error_msg)
            return {
                "success": False,
                "error": error_msg
            }
    
    def _generate_non_stream(self, prompt):
        """
        使用非流式API调用生成报告
        
        Args:
            prompt (str): 提示词
            
        Returns:
            dict: 生成结果
        """
        # 准备请求数据
        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": "你是一名专业的健身教练和运动分析师，擅长分析用户的运动数据并提供专业的建议。"
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "max_tokens": 2000,
            "temperature": 0.7,
            "stream": False
        }
        
        # 设置请求头
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        
        # 发送请求
        logger.info("发送请求到通义千问API(非流式)")
        logger.info(f"请求URL: {self.api_url}")
        logger.info(f"请求模型: {self.model}")
        logger.info(f"API密钥: {self.api_key[:8]}...{self.api_key[-4:]}")
        
        try:
            response = requests.post(
                self.api_url,
                headers=headers,
                json=payload,
                timeout=30  # 增加超时时间，确保有足够时间接收响应
            )
            
            # 检查响应状态
            logger.info(f"响应状态码: {response.status_code}")
            if response.status_code == 200:
                result = response.json()
                logger.info("API请求成功")
                logger.info("获取到响应内容")
                return {
                    "success": True,
                    "content": result['choices'][0]['message']['content']
                }
            else:
                error_msg = f"API调用失败，状态码: {response.status_code}, 响应: {response.text}"
                logger.error(error_msg)
                return {
                    "success": False,
                    "error": error_msg
                }
        except requests.exceptions.RequestException as req_err:
            error_msg = f"请求异常: {str(req_err)}"
            logger.error(error_msg)
            return {
                "success": False,
                "error": error_msg
            }
    
    def _generate_stream(self, prompt):
        """
        使用流式API调用生成报告
        
        Args:
            prompt (str): 提示词
            
        Returns:
            dict: 生成结果
        """
        # 准备请求数据
        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": "你是一名专业的健身教练和运动分析师，擅长分析用户的运动数据并提供专业的建议。"
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "max_tokens": 2000,
            "temperature": 0.7,
            "stream": True  # 启用流式输出
        }
        
        # 设置请求头
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
            "Accept": "text/event-stream"  # 接收SSE格式响应
        }
        
        logger.info("发送请求到通义千问API(流式)")
        logger.info(f"请求URL: {self.api_url}")
        logger.info(f"请求模型: {self.model}")
        
        try:
            response = requests.post(
                self.api_url,
                headers=headers,
                json=payload,
                stream=True,  # 启用流式响应
                timeout=60  # 增加超时时间
            )
            
            # 检查响应状态
            if response.status_code == 200:
                logger.info("流式API连接成功，开始接收数据")
                
                # 使用SSE客户端处理流式响应
                client = sseclient.SSEClient(response)
                full_content = ""
                
                # 处理每个事件
                for event in client.events():
                    if event.data == "[DONE]":
                        break
                    
                    try:
                        # 解析事件数据
                        chunk = json.loads(event.data)
                        if 'choices' in chunk and len(chunk['choices']) > 0:
                            # 获取增量内容
                            delta = chunk['choices'][0].get('delta', {})
                            if 'content' in delta:
                                content_piece = delta['content']
                                full_content += content_piece
                    except json.JSONDecodeError:
                        logger.warning(f"无法解析事件数据: {event.data}")
                
                logger.info("流式生成完成")
                return {
                    "success": True,
                    "content": full_content
                }
            else:
                error_msg = f"流式API调用失败，状态码: {response.status_code}, 响应: {response.text}"
                logger.error(error_msg)
                return {
                    "success": False,
                    "error": error_msg
                }
        except Exception as e:
            error_msg = f"流式API请求异常: {str(e)}"
            logger.error(error_msg)
            return {
                "success": False,
                "error": error_msg
            }
    
    def _build_prompt(self, user_info, exercise_data, custom_template=None):
        """
        构建提示词
        
        Args:
            user_info (dict): 用户信息
            exercise_data (dict): 运动数据
            custom_template (str, optional): 自定义模板
            
        Returns:
            str: 构建好的提示词
        """
        if custom_template:
            # 使用自定义模板
            return custom_template.format(user_info=user_info, exercise_data=exercise_data)
        
        # 提取基本信息
        gender = user_info.get('gender', '未知')
        age = user_info.get('age', '未知')
        height = user_info.get('height', '未知')
        weight = user_info.get('weight', '未知')
        
        # 提取运动数据
        start_date = exercise_data.get('start_date', '未知')
        end_date = exercise_data.get('end_date', '未知')
        exercise_records = exercise_data.get('records', [])
        exercise_count = len(exercise_records)
        
        # 统计运动数据
        total_duration = sum(record.get('duration', 0) for record in exercise_records)
        total_calories = sum(record.get('calories', 0) for record in exercise_records)
        
        # 统计运动类型分布
        exercise_types = {}
        exercise_days = set()
        
        for record in exercise_records:
            exercise_type = record.get('exercise_type', '未知')
            exercise_types[exercise_type] = exercise_types.get(exercise_type, 0) + 1
            
            # 记录运动日期
            if 'date' in record:
                exercise_days.add(record['date'])
        
        # 构建提示词
        prompt = f"""请为我分析以下运动数据，并生成一份专业的运动报告。报告需要包含运动总结、数据分析、成就和进步、专业建议等部分，并且使用标准的Markdown格式。

用户信息：
- 性别：{gender}
- 年龄：{age} 岁
- 身高：{height} cm
- 体重：{weight} kg

运动数据（{start_date} 至 {end_date}）：
- 运动次数：{exercise_count} 次
- 运动天数：{len(exercise_days)} 天
- 总运动时长：{total_duration} 分钟
- 总消耗卡路里：{total_calories} 千卡
- 运动类型分布：{', '.join([f'{type}({count}次)' for type, count in exercise_types.items()])}

具体运动记录：
"""
        
        # 添加具体运动记录
        for record in exercise_records[:10]:  # 最多展示10条记录
            date = record.get('date', '未知日期')
            exercise_type = record.get('exercise_type', '未知类型')
            duration = record.get('duration', 0)
            calories = record.get('calories', 0)
            
            prompt += f"- 日期：{date}，类型：{exercise_type}，时长：{duration}分钟，消耗：{calories}千卡\n"
        
        if len(exercise_records) > 10:
            prompt += f"- ... 还有 {len(exercise_records) - 10} 条记录\n"
        
        # 添加要求
        prompt += """
请根据以上数据，按照以下格式生成一份全面的运动报告：
## 运动总结
(概述用户运动情况和表现)

## 数据分析
(分析运动习惯、强度、频率等)

## 成就与进步
(指出值得肯定的方面)

## 专业建议
(根据数据提供针对性的改进建议)

## 下周计划
(建议下周的运动安排)

请用友好、专业的语气，避免过于技术性的术语，注重实用性建议。按照中文格式编写，使用简体中文，250字左右。
"""
        
        return prompt 