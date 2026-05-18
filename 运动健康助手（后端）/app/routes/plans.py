from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Goal, UserExercisePreference, ExerciseType, ExerciseRecord, ExercisePlan
from datetime import datetime, timedelta, date
from sqlalchemy import func
import json
import requests
import logging

plans_bp = Blueprint('plans', __name__)
logger = logging.getLogger(__name__)

# 阿里云API密钥
API_KEY = "sk-7ddfacc25d214b2bb4a90712ab59d808"
API_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"
MODEL = "qwen-max"  # 使用通义千问大模型

# 获取用户所有计划
@plans_bp.route('', methods=['GET'])
@jwt_required()
def get_user_plans():
    try:
        user_id = get_jwt_identity()
        
        # 获取请求参数
        start_date_str = request.args.get('start_date')
        end_date_str = request.args.get('end_date')
        
        # 设置默认日期范围（当前月）
        today = datetime.now().date()
        if not start_date_str:
            start_date = date(today.year, today.month, 1)
        else:
            start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
            
        if not end_date_str:
            # 计算当月最后一天
            if today.month == 12:
                end_date = date(today.year + 1, 1, 1) - timedelta(days=1)
            else:
                end_date = date(today.year, today.month + 1, 1) - timedelta(days=1)
        else:
            end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
            
        # 查询计划
        plans = ExercisePlan.query.filter(
            ExercisePlan.user_id == user_id,
            ExercisePlan.plan_date >= start_date,
            ExercisePlan.plan_date <= end_date
        ).order_by(ExercisePlan.plan_date).all()
        
        # 格式化返回数据
        plan_list = []
        for plan in plans:
            exercise_type = ExerciseType.query.get(plan.exercise_type_id)
            plan_data = {
                'id': plan.id,
                'date': plan.plan_date.strftime('%Y-%m-%d'),
                'exerciseType': exercise_type.name if exercise_type else "未知",
                'exerciseTypeId': plan.exercise_type_id,
                'duration': plan.duration,
                'calories': 0,  # 计算预期消耗的卡路里
                'is_completed': plan.is_completed
            }
            
            # 计算卡路里消耗
            if exercise_type and exercise_type.calories_per_hour > 0:
                plan_data['calories'] = int(exercise_type.calories_per_hour * (plan.duration / 60))
                
            plan_list.append(plan_data)
            
        return jsonify({
            'code': 200,
            'message': '获取计划成功',
            'data': plan_list
        })
        
    except Exception as e:
        logger.error(f"获取计划失败: {str(e)}")
        return jsonify({'code': 500, 'message': f'服务器错误: {str(e)}'}), 500

# 添加计划
@plans_bp.route('', methods=['POST'])
@jwt_required()
def add_plan():
    try:
        user_id = get_jwt_identity()
        data = request.json
        
        # 获取和验证必要参数
        plan_date_str = data.get('date')
        exercise_type_id = data.get('exercise_type_id')
        duration = data.get('duration')
        
        if not plan_date_str or not exercise_type_id or not duration:
            return jsonify({'code': 400, 'message': '参数不完整'}), 400
            
        # 转换日期格式
        plan_date = datetime.strptime(plan_date_str, '%Y-%m-%d').date()
        
        # 创建计划
        new_plan = ExercisePlan(
            user_id=user_id,
            exercise_type_id=exercise_type_id,
            plan_date=plan_date,
            duration=duration,
            is_completed=False
        )
        
        db.session.add(new_plan)
        db.session.commit()
        
        # 获取运动类型
        exercise_type = ExerciseType.query.get(exercise_type_id)
        
        # 计算预期消耗卡路里
        calories = 0
        if exercise_type and exercise_type.calories_per_hour > 0:
            calories = int(exercise_type.calories_per_hour * (duration / 60))
        
        return jsonify({
            'code': 200,
            'message': '添加计划成功',
            'data': {
                'id': new_plan.id,
                'date': plan_date_str,
                'exerciseType': exercise_type.name if exercise_type else "未知",
                'exerciseTypeId': exercise_type_id,
                'duration': duration,
                'calories': calories,
                'is_completed': False
            }
        })
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"添加计划失败: {str(e)}")
        return jsonify({'code': 500, 'message': f'服务器错误: {str(e)}'}), 500

# 更新计划
@plans_bp.route('/<int:plan_id>', methods=['PUT'])
@jwt_required()
def update_plan(plan_id):
    try:
        user_id = get_jwt_identity()
        data = request.json
        
        # 查找计划
        plan = ExercisePlan.query.filter_by(id=plan_id, user_id=user_id).first()
        
        if not plan:
            return jsonify({'code': 404, 'message': '计划不存在'}), 404
            
        # 更新字段
        if 'exercise_type_id' in data:
            plan.exercise_type_id = data['exercise_type_id']
            
        if 'duration' in data:
            plan.duration = data['duration']
            
        if 'is_completed' in data:
            plan.is_completed = data['is_completed']
            
        if 'date' in data:
            plan_date = datetime.strptime(data['date'], '%Y-%m-%d').date()
            plan.plan_date = plan_date
            
        plan.updated_at = datetime.now()
        db.session.commit()
        
        # 获取运动类型
        exercise_type = ExerciseType.query.get(plan.exercise_type_id)
        
        # 计算预期消耗卡路里
        calories = 0
        if exercise_type and exercise_type.calories_per_hour > 0:
            calories = int(exercise_type.calories_per_hour * (plan.duration / 60))
        
        return jsonify({
            'code': 200,
            'message': '更新计划成功',
            'data': {
                'id': plan.id,
                'date': plan.plan_date.strftime('%Y-%m-%d'),
                'exerciseType': exercise_type.name if exercise_type else "未知",
                'exerciseTypeId': plan.exercise_type_id,
                'duration': plan.duration,
                'calories': calories,
                'is_completed': plan.is_completed
            }
        })
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"更新计划失败: {str(e)}")
        return jsonify({'code': 500, 'message': f'服务器错误: {str(e)}'}), 500

# 删除计划
@plans_bp.route('/<int:plan_id>', methods=['DELETE'])
@jwt_required()
def delete_plan(plan_id):
    try:
        user_id = get_jwt_identity()
        
        # 查找计划
        plan = ExercisePlan.query.filter_by(id=plan_id, user_id=user_id).first()
        
        if not plan:
            return jsonify({'code': 404, 'message': '计划不存在'}), 404
            
        db.session.delete(plan)
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'message': '删除计划成功'
        })
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"删除计划失败: {str(e)}")
        return jsonify({'code': 500, 'message': f'服务器错误: {str(e)}'}), 500

# 使用AI生成计划
@plans_bp.route('/generate', methods=['POST'])
@jwt_required()
def generate_plans():
    try:
        user_id = get_jwt_identity()
        data = request.json
        
        # 获取日期参数，默认为当天
        selected_date_str = data.get('date')
        if selected_date_str:
            selected_date = datetime.strptime(selected_date_str, '%Y-%m-%d').date()
        else:
            selected_date = datetime.now().date()
            
        # 查询当天已有的计划
        existing_plans = ExercisePlan.query.filter_by(
            user_id=user_id,
            plan_date=selected_date
        ).all()
        
        # 获取已有计划的类型ID
        existing_type_ids = [plan.exercise_type_id for plan in existing_plans]
        
        # 如果已有3条或更多计划，直接返回已有计划
        if len(existing_plans) >= 3:
            # 返回已有计划数据
            existing_plan_data = []
            for plan in existing_plans[:3]:  # 只返回3条
                exercise_type = ExerciseType.query.get(plan.exercise_type_id)
                existing_plan_data.append({
                    'id': plan.id,
                    'date': selected_date.strftime('%Y-%m-%d'),
                    'exerciseType': exercise_type.name if exercise_type else "未知",
                    'exerciseTypeId': plan.exercise_type_id,
                    'duration': plan.duration,
                    'calories': plan.duration * (exercise_type.calories_per_hour / 60) if exercise_type else 0,
                    'is_completed': plan.is_completed
                })
            
            return jsonify({
                'code': 200,
                'message': '已有足够计划',
                'data': existing_plan_data
            })
            
        # 生成计划
        generated_plans = generate_exercise_plan(user_id, selected_date)
        
        if isinstance(generated_plans, dict) and 'error' in generated_plans:
            return jsonify({'code': 400, 'message': generated_plans['error']}), 400
            
        # 确保生成的计划是列表
        if not isinstance(generated_plans, list):
            generated_plans = []
            
        # 限制生成计划数量不超过3条
        generated_plans = generated_plans[:3]
        
        # 将计划保存到数据库
        saved_plans = []
        for plan in generated_plans:
            # 检查当天是否已有相同类型的计划
            if plan['exercise_type_id'] in existing_type_ids:
                continue
                
            # 如果已有计划加上新保存的计划达到3条，就停止添加
            if len(existing_plans) + len(saved_plans) >= 3:
                break
                
            # 创建新计划
            new_plan = ExercisePlan(
                user_id=user_id,
                exercise_type_id=plan['exercise_type_id'],
                plan_date=selected_date,
                duration=plan['duration'],
                is_completed=False
            )
            
            db.session.add(new_plan)
            db.session.flush()  # 获取新插入记录的ID
            
            # 获取运动类型
            exercise_type = ExerciseType.query.get(plan['exercise_type_id'])
            
            saved_plans.append({
                'id': new_plan.id,
                'date': selected_date.strftime('%Y-%m-%d'),
                'exerciseType': exercise_type.name if exercise_type else "未知",
                'exerciseTypeId': plan['exercise_type_id'],
                'duration': plan['duration'],
                'calories': plan.get('calories', 0),
                'is_completed': False
            })
            
            # 添加到已有类型列表，防止重复
            existing_type_ids.append(plan['exercise_type_id'])
            
        db.session.commit()
        
        # 合并已有计划和新计划
        all_plans = []
        
        # 添加已有计划
        for plan in existing_plans:
            exercise_type = ExerciseType.query.get(plan.exercise_type_id)
            all_plans.append({
                'id': plan.id,
                'date': selected_date.strftime('%Y-%m-%d'),
                'exerciseType': exercise_type.name if exercise_type else "未知",
                'exerciseTypeId': plan.exercise_type_id,
                'duration': plan.duration,
                'calories': plan.duration * (exercise_type.calories_per_hour / 60) if exercise_type else 0,
                'is_completed': plan.is_completed
            })
        
        # 添加新保存的计划
        all_plans.extend(saved_plans)
        
        # 确保返回不超过3条计划
        return jsonify({
            'code': 200,
            'message': '生成计划成功',
            'data': all_plans[:3]
        })
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"生成计划失败: {str(e)}")
        return jsonify({'code': 500, 'message': f'服务器错误: {str(e)}'}), 500

def generate_exercise_plan(user_id, selected_date=None):
    """根据用户数据生成运动计划
    
    Args:
        user_id: 用户ID
        selected_date: 计划日期，默认为当天
    
    Returns:
        生成的运动计划列表 [{"exercise_type_id": id, "duration": minutes}, ...]
    """
    # 如果未指定日期，使用当前日期
    if not selected_date:
        selected_date = datetime.now().date()
    
    # 获取用户信息
    user = User.query.get(user_id)
    if not user:
        return {"error": "用户不存在"}
    
    # 获取用户目标
    goals = Goal.query.filter_by(user_id=user_id).first()
    
    # 获取用户运动偏好
    preferences = UserExercisePreference.query.filter_by(user_id=user_id, is_selected=True).all()
    preferred_exercise_types = []
    for pref in preferences:
        exercise_type = ExerciseType.query.get(pref.exercise_type_id)
        if exercise_type:
            preferred_exercise_types.append({
                "id": exercise_type.id,
                "name": exercise_type.name,
                "calories_per_hour": exercise_type.calories_per_hour
            })
    
    # 如果没有偏好，获取所有运动类型
    if not preferred_exercise_types:
        all_types = ExerciseType.query.all()
        for et in all_types:
            preferred_exercise_types.append({
                "id": et.id,
                "name": et.name,
                "calories_per_hour": et.calories_per_hour
            })
    
    # 获取过去30天的运动记录
    thirty_days_ago = datetime.now() - timedelta(days=30)
    records = ExerciseRecord.query.filter(
        ExerciseRecord.user_id == user_id,
        ExerciseRecord.start_time >= thirty_days_ago
    ).all()
    
    exercise_history = []
    for record in records:
        exercise_type = ExerciseType.query.get(record.exercise_type_id)
        exercise_history.append({
            "date": record.start_time.strftime("%Y-%m-%d"),
            "exercise_type": exercise_type.name if exercise_type else "未知",
            "duration": record.duration,
            "calories": record.calories
        })
    
    # 构建用户信息和运动数据
    user_info = {
        'gender': user.gender or "未知",
        'age': user.age or 25,
        'height': user.height or 170,
        'weight': user.weight or 65
    }
    
    exercise_data = {
        'preferred_types': [et["name"] for et in preferred_exercise_types],
        'history': exercise_history
    }
    
    # 添加目标信息
    if goals:
        exercise_data['goals'] = {
            'daily_steps': goals.daily_steps,
            'daily_duration': goals.daily_duration,
            'daily_calories': goals.daily_calories,
            'weekly_frequency': goals.weekly_frequency
        }
    
    # 构建提示词
    prompt = build_plan_prompt(user_info, exercise_data, selected_date)
    
    # 调用大模型生成计划
    plans = call_ai_model(prompt)
    
    if isinstance(plans, list) and len(plans) > 0:
        # 转换计划到数据库格式
        formatted_plans = []
        for plan in plans:
            # 查找运动类型ID
            exercise_type = ExerciseType.query.filter(func.lower(ExerciseType.name) == func.lower(plan['exercise_type'])).first()
            
            if not exercise_type:
                # 如果找不到精确匹配，尝试模糊匹配
                exercise_type = ExerciseType.query.filter(ExerciseType.name.ilike(f"%{plan['exercise_type']}%")).first()
            
            # 如果仍然找不到，使用第一个偏好
            if not exercise_type and preferred_exercise_types:
                exercise_type_id = preferred_exercise_types[0]["id"]
            else:
                exercise_type_id = exercise_type.id if exercise_type else 1  # 默认ID
            
            formatted_plans.append({
                "exercise_type_id": exercise_type_id,
                "duration": plan['duration'],
                "calories": plan.get('calories', 0)
            })
            
        return formatted_plans
    else:
        return {"error": "无法生成计划"}

def build_plan_prompt(user_info, exercise_data, selected_date):
    """构建生成计划的提示词"""
    # 提取基本信息
    gender = user_info.get('gender', '未知')
    age = user_info.get('age', '未知')
    height = user_info.get('height', '未知')
    weight = user_info.get('weight', '未知')
    
    # 提取偏好运动类型
    preferred_types = exercise_data.get('preferred_types', [])
    
    # 提取目标
    goals = exercise_data.get('goals', {})
    daily_duration = goals.get('daily_duration', 30)
    daily_calories = goals.get('daily_calories', 300)
    
    # 提取历史记录
    history = exercise_data.get('history', [])
    
    # 构建提示词
    prompt = f"""请基于用户的信息、运动历史和偏好，为用户生成一天的运动计划。计划日期为: {selected_date}

用户信息：
- 性别：{gender}
- 年龄：{age} 岁
- 身高：{height} cm
- 体重：{weight} kg

用户的运动目标：
- 每日运动时长：{daily_duration} 分钟
- 每日消耗卡路里：{daily_calories} 千卡

用户偏好的运动类型：
"""
    
    if preferred_types:
        for t in preferred_types:
            prompt += f"- {t}\n"
    else:
        prompt += "- 用户暂未设置偏好\n"
    
    prompt += "\n用户最近的运动记录：\n"
    
    if history:
        # 最多展示10条最近记录
        for record in history[:10]:
            date = record.get('date', '未知日期')
            exercise_type = record.get('exercise_type', '未知类型')
            duration = record.get('duration', 0)
            calories = record.get('calories', 0)
            
            prompt += f"- 日期：{date}，类型：{exercise_type}，时长：{duration}分钟，消耗：{calories}千卡\n"
    else:
        prompt += "- 暂无运动记录\n"
    
    prompt += """
请根据以上信息，为用户生成3个运动计划项目。每个计划项目需要包含以下信息：
1. 运动类型（应从用户偏好中选择，如果没有偏好则推荐适合的）
2. 建议的运动时长（分钟）
3. 预计消耗的卡路里

请直接返回JSON格式的计划数据，不要包含其他文字说明。JSON格式如下：
[
  {
    "exercise_type": "运动类型名称",
    "duration": 30,
    "calories": 300
  },
  ...
]

注意事项：
- 运动时长总和应接近用户的每日目标时长
- 运动强度应根据用户情况适当调整
- 运动类型尽量从用户偏好中选择
- 请确保JSON格式正确，仅返回JSON数据
"""
    
    return prompt

def call_ai_model(prompt):
    """调用阿里云通义千问API生成计划"""
    try:
        # 准备请求数据
        payload = {
            "model": MODEL,
            "messages": [
                {
                    "role": "system", 
                    "content": "你是一名专业的健身教练和运动规划师，擅长根据用户情况制定合理的运动计划。"
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "max_tokens": 1000,
            "temperature": 0.7,
            "stream": False
        }
        
        # 设置请求头
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {API_KEY}"
        }
        
        # 发送请求
        response = requests.post(
            API_URL,
            headers=headers,
            json=payload,
            timeout=30
        )
        
        # 检查响应状态
        if response.status_code == 200:
            result = response.json()
            content = result['choices'][0]['message']['content']
            
            # 尝试解析JSON
            try:
                # 查找JSON开始的位置（处理可能的额外文字）
                json_start = content.find('[')
                json_end = content.rfind(']') + 1
                
                if json_start >= 0 and json_end > json_start:
                    json_str = content[json_start:json_end]
                    return json.loads(json_str)
                else:
                    # 尝试解析整个content
                    return json.loads(content)
            except json.JSONDecodeError:
                # 如果JSON解析失败，尝试从文本中提取计划
                logger.error(f"JSON解析失败，原始响应: {content}")
                return extract_plan_from_text(content)
        else:
            logger.error(f"API调用失败，状态码: {response.status_code}")
            logger.error(f"响应内容: {response.text}")
            return []
    
    except Exception as e:
        logger.error(f"调用AI模型发生错误: {str(e)}")
        return []

def extract_plan_from_text(text):
    """从文本内容中提取计划信息（备用方案）"""
    # 这是一个简单的提取方法，根据实际响应格式可能需要调整
    plans = []
    
    # 尝试寻找常见的运动类型关键词
    exercise_keywords = ["跑步", "步行", "游泳", "骑行", "篮球", "足球", "跳绳","羽毛球","健身"]
    
    for line in text.split('\n'):
        # 跳过空行
        if not line.strip():
            continue
            
        # 检查是否包含运动类型关键词
        contains_keyword = any(keyword in line for keyword in exercise_keywords)
        contains_duration = "分钟" in line or "min" in line.lower()
        
        if contains_keyword and contains_duration:
            # 提取运动类型
            exercise_type = "其他"
            for keyword in exercise_keywords:
                if keyword in line:
                    exercise_type = keyword
                    break
            
            # 提取时长（查找数字+分钟）
            duration = 30  # 默认值
            import re
            duration_match = re.search(r'(\d+)\s*分钟', line)
            if duration_match:
                duration = int(duration_match.group(1))
            
            # 提取卡路里（查找数字+卡路里/千卡）
            calories = 300  # 默认值
            calories_match = re.search(r'(\d+)\s*(卡路里|千卡|kcal)', line, re.IGNORECASE)
            if calories_match:
                calories = int(calories_match.group(1))
            
            plans.append({
                "exercise_type": exercise_type,
                "duration": duration,
                "calories": calories
            })
    
    # 如果没有找到计划，返回一个默认计划
    if not plans:
        plans.append({
            "exercise_type": "步行",
            "duration": 30,
            "calories": 150
        })
    
    return plans 