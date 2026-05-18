from flask import Blueprint, request, jsonify
import requests
import base64
import json
from Crypto.Cipher import AES
from datetime import datetime, date, timedelta
from app.models.models import db, User, HealthData
from config import Config
from flask_jwt_extended import jwt_required, get_jwt_identity

# 创建蓝图
health_bp = Blueprint('health', __name__)

# 解密微信数据的函数
def decrypt_data(session_key, encrypted_data, iv):
    # 将session_key、iv转为bytes
    session_key = base64.b64decode(session_key)
    iv = base64.b64decode(iv)
    encrypted_data = base64.b64decode(encrypted_data)
    
    # 创建AES解密器
    cipher = AES.new(session_key, AES.MODE_CBC, iv)
    
    # 解密数据
    decrypted = cipher.decrypt(encrypted_data)
    
    # 去除尾部填充数据
    padding = decrypted[-1]
    decrypted = decrypted[:-padding]
    
    # 转为JSON
    decrypted_data = json.loads(decrypted)
    return decrypted_data

# 获取微信session_key的函数
def get_session_key(code):
    url = "https://api.weixin.qq.com/sns/jscode2session"
    params = {
        "appid": Config.WECHAT_APPID,
        "secret": Config.WECHAT_SECRET,
        "js_code": code,
        "grant_type": "authorization_code"
    }
    
    response = requests.get(url, params=params)
    data = response.json()
    
    if "session_key" in data:
        return data["session_key"], data["openid"]
    else:
        return None, None

# 计算卡路里和运动时间的函数
def calculate_health_metrics(steps):
    # 假设平均每分钟100步，每步消耗0.04卡路里
    # 这些数值可以根据实际情况调整
    exercise_minutes = steps / 100 if steps > 0 else 0
    calories = steps * 0.04
    
    return round(calories), round(exercise_minutes)

# 同步微信运动数据的API端点
@health_bp.route('/sync/werun', methods=['POST'])
def sync_werun_data():
    data = request.json
    
    # 获取请求数据
    encrypted_data = data.get('encryptedData')
    iv = data.get('iv')
    code = data.get('code')
    
    if not all([encrypted_data, iv, code]):
        return jsonify({"error": "缺少必要参数"}), 400
    
    # 获取session_key和openid
    session_key, openid = get_session_key(code)
    
    if not session_key:
        return jsonify({"error": "获取session_key失败"}), 400
    
    try:
        # 解密数据
        decrypted_data = decrypt_data(session_key, encrypted_data, iv)
        step_info_list = decrypted_data.get('stepInfoList', [])
        
        # 查找用户
        user = User.query.filter_by(openid=openid).first()
        
        if not user:
            return jsonify({"error": "用户不存在"}), 404
        
        # 更新健康数据
        for step_info in step_info_list:
            timestamp = step_info['timestamp']
            steps = step_info['step']
            
            # 将时间戳转为日期
            record_date = datetime.fromtimestamp(timestamp).date()
            
            # 计算卡路里和运动时间
            calories, exercise_minutes = calculate_health_metrics(steps)
            
            # 查找或创建健康数据记录
            health_record = HealthData.query.filter_by(
                user_id=user.id, 
                date=record_date
            ).first()
            
            if health_record:
                # 更新记录
                health_record.total_steps = steps
                health_record.total_calories = calories
                health_record.total_exercise_minutes = exercise_minutes
            else:
                # 创建新记录
                health_record = HealthData(
                    user_id=user.id,
                    date=record_date,
                    total_steps=steps,
                    total_calories=calories,
                    total_exercise_minutes=exercise_minutes
                )
                db.session.add(health_record)
        
        # 提交更改
        db.session.commit()
        
        return jsonify({
            "message": "微信运动数据同步成功",
            "data": {
                "days_synced": len(step_info_list)
            }
        })
    
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"数据同步失败: {str(e)}"}), 500

# 获取今日健康数据的API端点
@health_bp.route('/today', methods=['GET'])
@jwt_required()
def get_today_health_data():
    try:
        # 获取当前登录用户ID
        current_user_id = get_jwt_identity()
        # 确保user_id是整数，因为在token中是字符串
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        # 查找用户
        user = User.query.get(user_id)
        
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
        
        # 获取今日日期
        today = date.today()
        
        # 查询今日健康数据
        health_data = HealthData.query.filter_by(
            user_id=user.id,
            date=today
        ).first()
        
        # 查询用户的目标
        goals = user.goals[0] if user.goals else None
        
        if not health_data:
            # 如果没有今日数据，返回零值
            response_data = {
                'code': 200,
                'message': '获取成功',
                'data': {
                    "date": today.strftime("%Y-%m-%d"),
                    "total_steps": 0,
                    "total_calories": 0,
                    "total_exercise_minutes": 0,
                    "steps_percentage": 0,
                    "calories_percentage": 0,
                    "exercise_minutes_percentage": 0
                }
            }
        else:
            # 计算目标完成百分比
            steps_percentage = 0
            calories_percentage = 0
            exercise_minutes_percentage = 0
            
            if goals:
                if goals.daily_steps > 0:
                    steps_percentage = round((health_data.total_steps / goals.daily_steps) * 100, 2)
                if goals.daily_calories > 0:
                    calories_percentage = round((health_data.total_calories / goals.daily_calories) * 100, 2)
                if goals.daily_duration > 0:
                    exercise_minutes_percentage = round((health_data.total_exercise_minutes / goals.daily_duration) * 100, 2)
            
            response_data = {
                'code': 200,
                'message': '获取成功',
                'data': {
                    "date": health_data.date.strftime("%Y-%m-%d"),
                    "total_steps": health_data.total_steps,
                    "total_calories": health_data.total_calories,
                    "total_exercise_minutes": health_data.total_exercise_minutes,
                    "steps_percentage": steps_percentage,
                    "calories_percentage": calories_percentage,
                    "exercise_minutes_percentage": exercise_minutes_percentage
                }
            }
        
        return jsonify(response_data)
    
    except Exception as e:
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

# 获取过去7天健康数据的API端点
@health_bp.route('/weekly', methods=['GET'])
@jwt_required()
def get_weekly_health_data():
    try:
        # 获取当前登录用户ID
        current_user_id = get_jwt_identity()
        # 确保user_id是整数，因为在token中是字符串
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        # 查找用户
        user = User.query.get(user_id)
        
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
        
        # 计算本周的开始（周一）和结束（周日）
        today = date.today()
        weekday = today.weekday()  # 0=周一，6=周日
        week_start = today - timedelta(days=weekday)  # 周一
        week_end = week_start + timedelta(days=6)  # 周日
        
        # 如果week_end大于today，则使用today作为结束日期
        if week_end > today:
            week_end = today
        
        # 查询本周的健康数据
        health_data_list = HealthData.query.filter(
            HealthData.user_id == user.id,
            HealthData.date >= week_start,
            HealthData.date <= week_end
        ).all()
        
        # 准备响应数据
        response_data_list = []
        
        # 创建日期到数据的映射
        data_map = {data.date.strftime("%Y-%m-%d"): data for data in health_data_list}
        
        # 填充每天的数据（从周一到今天或周日）
        days_to_fill = (week_end - week_start).days + 1  # 包含首尾
        
        for i in range(days_to_fill):
            current_date = week_start + timedelta(days=i)
            date_str = current_date.strftime("%Y-%m-%d")
            
            if date_str in data_map:
                data = data_map[date_str]
                response_data_list.append({
                    "date": date_str,
                    "weekday": i,  # 0=周一，6=周日
                    "total_steps": data.total_steps,
                    "total_calories": data.total_calories,
                    "total_exercise_minutes": data.total_exercise_minutes
                })
            else:
                # 如果没有数据，填充零值
                response_data_list.append({
                    "date": date_str,
                    "weekday": i,  # 0=周一，6=周日
                    "total_steps": 0,
                    "total_calories": 0,
                    "total_exercise_minutes": 0
                })
        
        return jsonify({
            'code': 200,
            'message': '获取成功',
            'data': response_data_list
        })
    
    except Exception as e:
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500 