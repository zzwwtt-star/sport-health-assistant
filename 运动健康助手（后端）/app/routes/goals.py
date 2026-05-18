from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import db, User, Goal, ExerciseType, UserExerciseTypeGoal, UserExercisePreference

goals_bp = Blueprint('goals', __name__)

@goals_bp.route('/setup', methods=['POST'])
@jwt_required()
def setup_goals():
    """设置用户运动目标"""
    try:
        current_user_id = get_jwt_identity()
        # 确保user_id是整数，因为在token中是字符串
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
            
        # 获取请求数据
        data = request.json
        if not data:
            return jsonify({
                'code': 400,
                'message': '请求数据不能为空'
            }), 400
            
        current_app.logger.info(f"接收到的数据: {data}")
        
        # 开始事务
        try:
            # 创建或更新目标
            goal = Goal.query.filter_by(user_id=user_id).first()
            if not goal:
                goal = Goal(user_id=user_id)
                db.session.add(goal)
                
            # 更新目标值
            goal.daily_steps = data.get('dailySteps', 8000)
            goal.daily_duration = data.get('dailyDuration', 30)
            goal.daily_calories = data.get('dailyCalories', 300)
            goal.weekly_frequency = data.get('weeklyFrequency', 4)
            goal.target_weight = data.get('targetWeight')
            goal.goal_type = data.get('goalType', 'maintain')
            goal.weekly_total_exercise_minutes = data.get('dailyDuration', 30) * data.get('weeklyFrequency', 4)
            goal.weekly_exercise_days = data.get('weeklyFrequency', 4)
            goal.calories_per_day = data.get('dailyCalories', 300)
            
            # 处理运动类型目标和偏好
            if 'exerciseTypes' in data:
                # 删除旧的运动类型目标
                UserExerciseTypeGoal.query.filter_by(user_id=user_id).delete()
                
                # 删除旧的偏好设置
                UserExercisePreference.query.filter_by(user_id=user_id).delete()
                
                # 筛选选中的运动类型
                selected_types = [et for et in data['exerciseTypes'] if et.get('selected', False)]
                
                # 添加新的运动类型目标
                for exercise_type in selected_types:
                    # 验证运动类型是否存在
                    exercise_type_exists = ExerciseType.query.get(exercise_type['id'])
                    if not exercise_type_exists:
                        current_app.logger.warning(f"运动类型ID {exercise_type['id']} 不存在")
                        continue
                        
                    # 添加用户运动类型偏好
                    preference = UserExercisePreference(
                        user_id=user_id,
                        exercise_type_id=exercise_type['id'],
                        is_selected=True
                    )
                    db.session.add(preference)
                    
                    # 计算每周时长（按每次30分钟计算）
                    weekly_minutes = 30 * data.get('weeklyFrequency', 4) / len(selected_types) if selected_types else 30
                        
                    type_goal = UserExerciseTypeGoal(
                        user_id=user_id,
                        exercise_type_id=exercise_type['id'],
                        weekly_frequency=max(1, data.get('weeklyFrequency', 4) // len(selected_types)) if selected_types else 1,
                        weekly_minutes=weekly_minutes
                    )
                    db.session.add(type_goal)
            
            # 提交事务
            db.session.commit()
            current_app.logger.info("目标设置保存成功")
            
            return jsonify({
                'code': 200,
                'message': '目标设置成功',
                'data': get_user_goals_data(user_id)
            })
            
        except Exception as inner_e:
            current_app.logger.error(f"处理目标设置时出错: {str(inner_e)}", exc_info=True)
            db.session.rollback()
            raise
            
    except Exception as e:
        current_app.logger.error(f'设置目标失败: {str(e)}', exc_info=True)
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

@goals_bp.route('/setup', methods=['GET'])
@jwt_required()
def get_goals():
    """获取用户运动目标"""
    try:
        current_user_id = get_jwt_identity()
        # 确保user_id是整数，因为在token中是字符串
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
            
        # 获取用户目标数据
        return jsonify({
            'code': 200,
            'message': '获取目标成功',
            'data': get_user_goals_data(user_id)
        })
    except Exception as e:
        current_app.logger.error(f'获取目标失败: {str(e)}', exc_info=True)
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

@goals_bp.route('/exercise_type_goals', methods=['POST'])
@jwt_required()
def update_exercise_type_goals():
    """更新用户运动类型目标"""
    try:
        current_user_id = get_jwt_identity()
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
            
        # 获取请求数据
        data = request.json
        if not data or not isinstance(data, list):
            return jsonify({
                'code': 400,
                'message': '请求数据格式不正确，应为运动类型目标列表'
            }), 400
            
        try:
            # 删除旧的运动类型目标
            UserExerciseTypeGoal.query.filter_by(user_id=user_id).delete()
            
            # 添加新的运动类型目标
            for goal_data in data:
                if not all(k in goal_data for k in ['exercise_type_id', 'weekly_frequency', 'weekly_minutes']):
                    continue
                    
                # 验证运动类型是否存在
                exercise_type = ExerciseType.query.get(goal_data['exercise_type_id'])
                if not exercise_type:
                    continue
                    
                goal = UserExerciseTypeGoal(
                    user_id=user_id,
                    exercise_type_id=goal_data['exercise_type_id'],
                    weekly_frequency=goal_data['weekly_frequency'],
                    weekly_minutes=goal_data['weekly_minutes']
                )
                db.session.add(goal)
            
            db.session.commit()
            
            return jsonify({
                'code': 200,
                'message': '运动类型目标更新成功',
                'data': {
                    'exercise_type_goals': get_exercise_type_goals(user_id)
                }
            })
            
        except Exception as inner_e:
            current_app.logger.error(f"更新运动类型目标出错: {str(inner_e)}", exc_info=True)
            db.session.rollback()
            raise
            
    except Exception as e:
        current_app.logger.error(f'更新运动类型目标失败: {str(e)}', exc_info=True)
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

@goals_bp.route('/exercise_type_goals', methods=['GET'])
@jwt_required()
def get_exercise_type_goals_api():
    """获取用户运动类型目标"""
    try:
        current_user_id = get_jwt_identity()
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
            
        return jsonify({
            'code': 200,
            'message': '获取运动类型目标成功',
            'data': {
                'exercise_type_goals': get_exercise_type_goals(user_id)
            }
        })
        
    except Exception as e:
        current_app.logger.error(f'获取运动类型目标失败: {str(e)}', exc_info=True)
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

def get_user_goals_data(user_id):
    """获取用户目标数据结构"""
    # 获取用户目标
    goal = Goal.query.filter_by(user_id=user_id).first()
    
    if not goal:
        # 默认目标值
        return {
            'goals': {
                'dailySteps': 8000,
                'dailyDuration': 30,
                'dailyCalories': 300,
                'weeklyFrequency': 4,
                'targetWeight': '',
                'goalType': 'maintain',
                'weeklyExerciseDuration': 150,
                'weeklyCalories': 1200,
                'exerciseTypes': []
            }
        }
    
    # 获取所有运动类型
    all_exercise_types = ExerciseType.query.all()
    exercise_type_map = {et.id: et.name for et in all_exercise_types}
    
    # 获取用户的运动类型偏好
    user_preferences = UserExercisePreference.query.filter_by(user_id=user_id).all()
    selected_type_ids = [p.exercise_type_id for p in user_preferences]
    
    # 如果没有用户偏好，则从目标中获取
    if not selected_type_ids:
        user_exercise_type_goals = UserExerciseTypeGoal.query.filter_by(user_id=user_id).all()
        selected_type_ids = [g.exercise_type_id for g in user_exercise_type_goals]
    
    exercise_types = []
    for et_id in exercise_type_map:
        exercise_types.append({
            'id': et_id,
            'name': exercise_type_map[et_id],
            'selected': et_id in selected_type_ids
        })
    
    return {
        'goals': {
            'dailySteps': goal.daily_steps,
            'dailyDuration': goal.daily_duration,
            'dailyCalories': goal.daily_calories,
            'weeklyFrequency': goal.weekly_frequency,
            'targetWeight': goal.target_weight,
            'goalType': goal.goal_type,
            'weeklyExerciseDuration': goal.weekly_total_exercise_minutes,
            'weeklyCalories': goal.calories_per_day * goal.weekly_exercise_days,
            'exerciseTypes': exercise_types
        },
        'exercise_type_goals': get_exercise_type_goals(user_id)
    }

def get_exercise_type_goals(user_id):
    """获取用户运动类型目标数据结构"""
    type_goals = UserExerciseTypeGoal.query.filter_by(user_id=user_id).all()
    
    result = []
    for goal in type_goals:
        exercise_type = ExerciseType.query.get(goal.exercise_type_id)
        if not exercise_type:
            continue
            
        result.append({
            'id': goal.id,
            'exercise_type_id': goal.exercise_type_id,
            'exercise_type_name': exercise_type.name,
            'weekly_frequency': goal.weekly_frequency,
            'weekly_minutes': goal.weekly_minutes,
            'calories_per_week': int(exercise_type.calories_per_hour * goal.weekly_minutes / 60)
        })
    
    return result 