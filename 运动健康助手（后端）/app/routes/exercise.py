from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, ExerciseType, ExerciseRecord, HealthData
from datetime import datetime, time, timedelta
import logging

exercise_bp = Blueprint('exercise', __name__)
logger = logging.getLogger(__name__)

# 获取运动类型列表
@exercise_bp.route('/types', methods=['GET'])
@jwt_required()
def get_exercise_types():
    try:
        types = ExerciseType.query.all()
        result = []
        for t in types:
            type_data = {
                'id': t.id,
                'name': t.name,
                'calories_per_hour': t.calories_per_hour
            }
            # 只有在图标存在且有效时才添加
            if t.icon and len(t.icon) > 0:
                type_data['icon'] = t.icon
                
            result.append(type_data)
        return jsonify({'code': 200, 'message': '成功', 'data': result})
    except Exception as e:
        logger.error(f"获取运动类型失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误'}), 500

# 获取用户当日步数
@exercise_bp.route('/steps/today', methods=['GET'])
@jwt_required()
def get_today_steps():
    try:
        user_id = get_jwt_identity()
        today = datetime.now().date()
        
        # 从健康数据表获取当日步数
        health_data = HealthData.query.filter_by(user_id=user_id, date=today).first()
        
        if health_data:
            steps = health_data.total_steps
        else:
            steps = 0
            
        return jsonify({
            'code': 200, 
            'message': '成功', 
            'data': {
                'date': today.strftime('%Y-%m-%d'),
                'total_steps': steps
            }
        })
    except Exception as e:
        logger.error(f"获取今日步数失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误'}), 500

# 提交运动记录
@exercise_bp.route('/record', methods=['POST'])
@jwt_required()
def add_exercise_record():
    try:
        user_id = get_jwt_identity()
        data = request.json
        
        # 创建日期时间对象
        record_date = datetime.strptime(data['date'], '%Y-%m-%d').date()
        start_datetime = datetime.combine(record_date, datetime.strptime(data['start_time'], '%H:%M').time())
        end_datetime = datetime.combine(record_date, datetime.strptime(data['end_time'], '%H:%M').time())
        
        # 获取运动类型信息
        exercise_type = ExerciseType.query.get(data['exercise_type_id'])
        if not exercise_type:
            return jsonify({'code': 400, 'message': '运动类型不存在'}), 400
        
        # 计算卡路里消耗（如果前端未提供）
        calories = data.get('calories', 0)
        if calories == 0 and exercise_type.calories_per_hour > 0:
            duration_hours = data['duration'] / 60
            calories = int(exercise_type.calories_per_hour * duration_hours)
        
        # 创建运动记录
        exercise_record = ExerciseRecord(
            user_id=user_id,
            exercise_type_id=data['exercise_type_id'],
            duration=data['duration'],
            distance=data.get('distance', 0),
            steps=data.get('steps', 0),
            calories=calories,
            start_time=start_datetime,
            end_time=end_datetime,
            notes=data.get('notes', '')
        )
        
        db.session.add(exercise_record)
        
        # 更新当日健康数据
        health_data = HealthData.query.filter_by(user_id=user_id, date=record_date).first()
        if not health_data:
            health_data = HealthData(
                user_id=user_id,
                date=record_date,
                total_steps=data.get('steps', 0),
                total_calories=calories,
                total_exercise_minutes=data['duration']
            )
            db.session.add(health_data)
        else:
            health_data.total_steps += data.get('steps', 0)
            health_data.total_calories += calories
            health_data.total_exercise_minutes += data['duration']
        
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'message': '记录成功',
            'data': {
                'id': exercise_record.id,
                'exercise_type': exercise_type.name,
                'date': data['date'],
                'start_time': data['start_time'],
                'end_time': data['end_time'],
                'duration': data['duration'],
                'steps': data.get('steps', 0),
                'distance': data.get('distance', 0),
                'calories': calories,
                'notes': data.get('notes', ''),
                'created_at': exercise_record.created_at.isoformat()
            }
        })
    except Exception as e:
        db.session.rollback()
        logger.error(f"记录运动失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误'}), 500

# 计算热量消耗
@exercise_bp.route('/calculate-calories', methods=['POST'])
@jwt_required()
def calculate_calories():
    try:
        data = request.json
        exercise_type = ExerciseType.query.get(data['exercise_type_id'])
        if not exercise_type:
            return jsonify({'code': 400, 'message': '运动类型不存在'}), 400
        
        duration_hours = data['duration'] / 60
        calories = int(exercise_type.calories_per_hour * duration_hours)
        
        return jsonify({
            'code': 200,
            'message': '成功',
            'data': {
                'calories': calories
            }
        })
    except Exception as e:
        logger.error(f"计算卡路里失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误'}), 500

# 获取用户运动历史记录
@exercise_bp.route('/history', methods=['GET'])
@jwt_required()
def get_exercise_history():
    try:
        user_id = get_jwt_identity()
        
        # 获取查询参数
        start_date = request.args.get('start_date', None)
        end_date = request.args.get('end_date', None)
        exercise_type_id = request.args.get('exercise_type_id', None)
        limit = request.args.get('limit', 50, type=int)
        
        # 构建查询
        query = ExerciseRecord.query.filter_by(user_id=user_id).order_by(ExerciseRecord.start_time.desc())
        
        # 按日期范围筛选
        if start_date:
            start_date = datetime.strptime(start_date, '%Y-%m-%d').date()
            query = query.filter(ExerciseRecord.start_time >= datetime.combine(start_date, time.min))
        
        if end_date:
            end_date = datetime.strptime(end_date, '%Y-%m-%d').date()
            query = query.filter(ExerciseRecord.start_time <= datetime.combine(end_date, time.max))
        
        # 按运动类型筛选
        if exercise_type_id:
            query = query.filter_by(exercise_type_id=exercise_type_id)
        
        # 执行查询
        records = query.limit(limit).all()
        
        # 按日期分组结果
        grouped_records = {}
        
        for record in records:
            # 获取日期作为字符串
            record_date = record.start_time.date().strftime('%Y-%m-%d')
            
            # 获取运动类型
            exercise_type = ExerciseType.query.get(record.exercise_type_id)
            
            # 格式化记录数据
            record_data = {
                'id': record.id,
                'exercise_type': {
                    'id': exercise_type.id,
                    'name': exercise_type.name,
                    'icon': exercise_type.icon
                },
                'start_time': record.start_time.strftime('%H:%M'),
                'end_time': record.end_time.strftime('%H:%M'),
                'duration': record.duration,
                'distance': record.distance,
                'steps': record.steps,
                'calories': record.calories,
                'notes': record.notes
            }
            
            # 将记录添加到相应的日期组
            if record_date not in grouped_records:
                # 计算日期对应的中文表示（今天、昨天、或具体日期）
                today = datetime.now().date()
                record_datetime = record.start_time.date()
                
                if record_datetime == today:
                    display_date = "今天"
                elif record_datetime == today.replace(day=today.day-1):
                    display_date = "昨天"
                else:
                    # 对于其他日期，使用月和日
                    display_date = f"{record_datetime.month}月{record_datetime.day}日"
                
                grouped_records[record_date] = {
                    'date': record_date,
                    'display_date': display_date,
                    'records': []
                }
            
            grouped_records[record_date]['records'].append(record_data)
        
        # 转换为列表并排序
        result = list(grouped_records.values())
        
        return jsonify({
            'code': 200,
            'message': '获取成功',
            'data': result
        })
    except Exception as e:
        logger.error(f"获取运动历史记录失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误', 'error': str(e)}), 500

# 获取运动记录详情
@exercise_bp.route('/record/<int:record_id>', methods=['GET'])
@jwt_required()
def get_exercise_record_detail(record_id):
    try:
        user_id = get_jwt_identity()
        
        # 查询指定ID的运动记录
        record = ExerciseRecord.query.filter_by(id=record_id, user_id=user_id).first()
        
        if not record:
            return jsonify({'code': 404, 'message': '运动记录不存在'}), 404
        
        # 获取运动类型信息
        exercise_type = ExerciseType.query.get(record.exercise_type_id)
        
        # 构建详细数据
        record_data = {
            'id': record.id,
            'exercise_type': {
                'id': exercise_type.id,
                'name': exercise_type.name,
                'icon': exercise_type.icon,
                'calories_per_hour': exercise_type.calories_per_hour,
                'description': exercise_type.description
            },
            'date': record.start_time.date().strftime('%Y-%m-%d'),
            'start_time': record.start_time.strftime('%H:%M'),
            'end_time': record.end_time.strftime('%H:%M'),
            'duration': record.duration,
            'distance': record.distance,
            'steps': record.steps,
            'calories': record.calories,
            'notes': record.notes,
            'created_at': record.created_at.isoformat()
        }
        
        return jsonify({
            'code': 200,
            'message': '获取成功',
            'data': record_data
        })
    except Exception as e:
        logger.error(f"获取运动记录详情失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误', 'error': str(e)}), 500

# 删除运动记录
@exercise_bp.route('/record/<int:record_id>', methods=['DELETE'])
@jwt_required()
def delete_exercise_record(record_id):
    try:
        user_id = get_jwt_identity()
        
        # 查询指定ID的运动记录
        record = ExerciseRecord.query.filter_by(id=record_id, user_id=user_id).first()
        
        if not record:
            return jsonify({'code': 404, 'message': '运动记录不存在'}), 404
        
        # 获取记录日期
        record_date = record.start_time.date()
        
        # 从当日健康数据中减去相关数值
        health_data = HealthData.query.filter_by(user_id=user_id, date=record_date).first()
        if health_data:
            health_data.total_steps -= record.steps
            health_data.total_calories -= record.calories
            health_data.total_exercise_minutes -= record.duration
            
            # 确保值不为负
            health_data.total_steps = max(0, health_data.total_steps)
            health_data.total_calories = max(0, health_data.total_calories)
            health_data.total_exercise_minutes = max(0, health_data.total_exercise_minutes)
        
        # 删除记录
        db.session.delete(record)
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'message': '删除成功'
        })
    except Exception as e:
        db.session.rollback()
        logger.error(f"删除运动记录失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误', 'error': str(e)}), 500

# 获取用户运动统计数据
@exercise_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_exercise_stats():
    try:
        user_id = get_jwt_identity()
        period = request.args.get('period', 'week')  # 默认为周统计
        date_str = request.args.get('date', None)
        
        # 处理日期参数
        if date_str:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        else:
            target_date = datetime.now().date()
            
        # 获取用户目标
        from app.routes.goals import get_user_goals_data
        goals_data = get_user_goals_data(user_id).get('goals', {})
        
        # 根据时间范围获取统计数据
        stats_data = {}
        if period == 'day':
            stats_data = get_daily_stats(user_id, target_date)
        elif period == 'week':
            stats_data = get_weekly_stats(user_id, target_date)
        elif period == 'month':
            stats_data = get_monthly_stats(user_id, target_date)
        else:
            return jsonify({'code': 400, 'message': '不支持的统计周期'}), 400
            
        # 构建返回数据
        result = {
            'summary': {
                'total_minutes': stats_data.get('total_minutes', 0),
                'total_calories': stats_data.get('total_calories', 0),
                'exercise_count': stats_data.get('exercise_count', 0),
                'total_steps': stats_data.get('total_steps', 0)
            },
            'chart_data': {
                'minutes': stats_data.get('minutes_chart', []),
                'calories': stats_data.get('calories_chart', []),
                'type_distribution': stats_data.get('type_distribution', {})
            },
            'goals': {
                'daily_steps': goals_data.get('dailySteps', 0),
                'daily_duration': goals_data.get('dailyDuration', 0),
                'daily_calories': goals_data.get('dailyCalories', 0),
                'weekly_exercise_minutes': goals_data.get('weeklyExerciseDuration', 0)
            }
        }
        
        return jsonify({'code': 200, 'message': '获取成功', 'data': result})
    except Exception as e:
        logger.error(f"获取运动统计数据失败: {str(e)}")
        return jsonify({'code': 500, 'message': '服务器错误', 'error': str(e)}), 500

# 辅助函数：获取日统计数据
def get_daily_stats(user_id, target_date):
    from sqlalchemy import func
    
    # 查询当天的运动记录
    records = ExerciseRecord.query.filter(
        ExerciseRecord.user_id == user_id,
        func.date(ExerciseRecord.start_time) == target_date
    ).all()
    
    # 统计数据
    total_minutes = sum(r.duration for r in records) if records else 0
    total_calories = sum(r.calories for r in records) if records else 0
    exercise_count = len(records)
    
    # 获取健康数据
    health_data = HealthData.query.filter_by(user_id=user_id, date=target_date).first()
    total_steps = health_data.total_steps if health_data else 0
    
    # 按时段统计
    time_periods = ['早上', '上午', '中午', '下午', '晚上', '深夜']
    minutes_chart = [0] * len(time_periods)
    calories_chart = [0] * len(time_periods)
    
    for record in records:
        hour = record.start_time.hour
        if 5 <= hour < 8:
            minutes_chart[0] += record.duration
            calories_chart[0] += record.calories
        elif 8 <= hour < 11:
            minutes_chart[1] += record.duration
            calories_chart[1] += record.calories
        elif 11 <= hour < 14:
            minutes_chart[2] += record.duration
            calories_chart[2] += record.calories
        elif 14 <= hour < 18:
            minutes_chart[3] += record.duration
            calories_chart[3] += record.calories
        elif 18 <= hour < 22:
            minutes_chart[4] += record.duration
            calories_chart[4] += record.calories
        else:
            minutes_chart[5] += record.duration
            calories_chart[5] += record.calories
    
    # 按运动类型统计
    type_distribution = {}
    for record in records:
        exercise_type = ExerciseType.query.get(record.exercise_type_id)
        if exercise_type:
            type_name = exercise_type.name
            if type_name in type_distribution:
                type_distribution[type_name] += record.duration
            else:
                type_distribution[type_name] = record.duration
    
    return {
        'total_minutes': total_minutes,
        'total_calories': total_calories,
        'exercise_count': exercise_count,
        'total_steps': total_steps,
        'minutes_chart': minutes_chart,
        'calories_chart': calories_chart,
        'type_distribution': type_distribution
    }

# 辅助函数：获取周统计数据
def get_weekly_stats(user_id, target_date):
    from sqlalchemy import func
    
    # 计算一周的开始和结束日期
    # 假设周一为一周的开始
    weekday = target_date.weekday()
    week_start = target_date - timedelta(days=weekday)
    week_end = week_start + timedelta(days=6)
    
    # 查询一周的运动记录
    records = ExerciseRecord.query.filter(
        ExerciseRecord.user_id == user_id,
        func.date(ExerciseRecord.start_time) >= week_start,
        func.date(ExerciseRecord.start_time) <= week_end
    ).all()
    
    # 统计数据
    total_minutes = sum(r.duration for r in records) if records else 0
    total_calories = sum(r.calories for r in records) if records else 0
    exercise_count = len(records)
    
    # 获取健康数据
    health_data = HealthData.query.filter(
        HealthData.user_id == user_id,
        HealthData.date >= week_start,
        HealthData.date <= week_end
    ).all()
    total_steps = sum(h.total_steps for h in health_data) if health_data else 0
    
    # 按天统计
    days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
    minutes_chart = [0] * 7
    calories_chart = [0] * 7
    
    for record in records:
        day_index = record.start_time.weekday()
        minutes_chart[day_index] += record.duration
        calories_chart[day_index] += record.calories
    
    # 按运动类型统计
    type_distribution = {}
    for record in records:
        exercise_type = ExerciseType.query.get(record.exercise_type_id)
        if exercise_type:
            type_name = exercise_type.name
            if type_name in type_distribution:
                type_distribution[type_name] += record.duration
            else:
                type_distribution[type_name] = record.duration
    
    return {
        'total_minutes': total_minutes,
        'total_calories': total_calories,
        'exercise_count': exercise_count,
        'total_steps': total_steps,
        'minutes_chart': minutes_chart,
        'calories_chart': calories_chart,
        'type_distribution': type_distribution
    }

# 辅助函数：获取月统计数据
def get_monthly_stats(user_id, target_date):
    from sqlalchemy import func
    
    # 计算月初和月末
    month_start = target_date.replace(day=1)
    if month_start.month == 12:
        next_month = month_start.replace(year=month_start.year+1, month=1)
    else:
        next_month = month_start.replace(month=month_start.month+1)
    month_end = next_month - timedelta(days=1)
    
    # 查询当月的运动记录
    records = ExerciseRecord.query.filter(
        ExerciseRecord.user_id == user_id,
        func.date(ExerciseRecord.start_time) >= month_start,
        func.date(ExerciseRecord.start_time) <= month_end
    ).all()
    
    # 统计数据
    total_minutes = sum(r.duration for r in records) if records else 0
    total_calories = sum(r.calories for r in records) if records else 0
    exercise_count = len(records)
    
    # 获取健康数据
    health_data = HealthData.query.filter(
        HealthData.user_id == user_id,
        HealthData.date >= month_start,
        HealthData.date <= month_end
    ).all()
    total_steps = sum(h.total_steps for h in health_data) if health_data else 0
    
    # 按日期统计
    days_in_month = month_end.day
    minutes_chart = [0] * days_in_month
    calories_chart = [0] * days_in_month
    
    for record in records:
        day_index = record.start_time.day - 1  # 日期从1开始，索引从0开始
        minutes_chart[day_index] += record.duration
        calories_chart[day_index] += record.calories
    
    # 按运动类型统计
    type_distribution = {}
    for record in records:
        exercise_type = ExerciseType.query.get(record.exercise_type_id)
        if exercise_type:
            type_name = exercise_type.name
            if type_name in type_distribution:
                type_distribution[type_name] += record.duration
            else:
                type_distribution[type_name] = record.duration
    
    return {
        'total_minutes': total_minutes,
        'total_calories': total_calories,
        'exercise_count': exercise_count,
        'total_steps': total_steps,
        'minutes_chart': minutes_chart,
        'calories_chart': calories_chart,
        'type_distribution': type_distribution
    } 