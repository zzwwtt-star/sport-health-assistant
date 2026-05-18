from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

# 用户信息表
class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    openid = db.Column(db.String(100), unique=True, nullable=False)  # 微信openid
    username = db.Column(db.String(80))
    gender = db.Column(db.String(10))  # 性别
    age = db.Column(db.Integer)  # 年龄
    height = db.Column(db.Float)  # 身高（cm）
    weight = db.Column(db.Float)  # 体重（kg）
    avatar = db.Column(db.String(255))  # 头像
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)
    
    # 与其他表的关系
    goals = db.relationship('Goal', backref='user', lazy=True)
    exercise_records = db.relationship('ExerciseRecord', backref='user', lazy=True)
    health_data = db.relationship('HealthData', backref='user', lazy=True)
    exercise_type_goals = db.relationship('UserExerciseTypeGoal', backref='user', lazy=True)
    exercise_preferences = db.relationship('UserExercisePreference', backref='user', lazy=True)

# 运动目标表
class Goal(db.Model):
    __tablename__ = 'goals'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    daily_steps = db.Column(db.Integer, default=0)  # 每日步数目标
    daily_duration = db.Column(db.Integer, default=30)  # 每日运动时长（分钟）
    daily_calories = db.Column(db.Integer, default=300)  # 每日消耗卡路里目标
    weekly_frequency = db.Column(db.Integer, default=4)  # 每周运动次数
    target_weight = db.Column(db.Float)  # 目标体重（公斤）
    goal_type = db.Column(db.String(20), default='maintain')  # 目标类型：减重(lose)、保持(maintain)、增重(gain)、增肌(muscle)
    weekly_total_exercise_minutes = db.Column(db.Integer, default=0)  # 每周总运动时长目标（分钟）
    weekly_exercise_days = db.Column(db.Integer, default=0)  # 每周运动天数
    calories_per_day = db.Column(db.Integer, default=0)  # 每日消耗卡路里目标
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)

# 用户运动类型目标表
class UserExerciseTypeGoal(db.Model):
    __tablename__ = 'user_exercise_type_goals'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    exercise_type_id = db.Column(db.Integer, db.ForeignKey('exercise_types.id'), nullable=False)
    weekly_frequency = db.Column(db.Integer, default=1)  # 每周频率
    weekly_minutes = db.Column(db.Integer, default=30)  # 每周时长目标（分钟）
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)
    
    # 与运动类型的关系
    exercise_type = db.relationship('ExerciseType', backref='user_goals', lazy=True)

# 用户运动类型偏好表
class UserExercisePreference(db.Model):
    __tablename__ = 'user_exercise_preferences'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    exercise_type_id = db.Column(db.Integer, db.ForeignKey('exercise_types.id'), nullable=False)
    is_selected = db.Column(db.Boolean, default=True)  # 是否选中
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)
    
    # 与运动类型的关系
    exercise_type = db.relationship('ExerciseType', backref='user_preferences', lazy=True)

# 运动类型表
class ExerciseType(db.Model):
    __tablename__ = 'exercise_types'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)  # 运动名称
    calories_per_hour = db.Column(db.Integer)  # 每小时消耗卡路里
    suitable_crowd = db.Column(db.String(255))  # 适合人群
    description = db.Column(db.Text)  # 运动描述
    icon = db.Column(db.String(255))  # 图标
    created_at = db.Column(db.DateTime, default=datetime.now)
    
    # 与运动记录的关系
    records = db.relationship('ExerciseRecord', backref='exercise_type', lazy=True)
    plans = db.relationship('ExercisePlan', backref='exercise_type', lazy=True)

# 运动记录表
class ExerciseRecord(db.Model):
    __tablename__ = 'exercise_records'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    exercise_type_id = db.Column(db.Integer, db.ForeignKey('exercise_types.id'), nullable=False)
    duration = db.Column(db.Integer)  # 运动时长（分钟）
    distance = db.Column(db.Float, default=0)  # 运动距离（公里）
    steps = db.Column(db.Integer, default=0)  # 步数
    calories = db.Column(db.Integer, default=0)  # 消耗卡路里
    start_time = db.Column(db.DateTime)  # 开始时间
    end_time = db.Column(db.DateTime)  # 结束时间
    notes = db.Column(db.Text)  # 备注信息
    created_at = db.Column(db.DateTime, default=datetime.now)

# 健康数据表
class HealthData(db.Model):
    __tablename__ = 'health_data'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    date = db.Column(db.Date, nullable=False)  # 记录日期
    total_steps = db.Column(db.Integer, default=0)  # 当日总步数
    total_calories = db.Column(db.Integer, default=0)  # 当日总消耗卡路里
    total_exercise_minutes = db.Column(db.Integer, default=0)  # 当日总运动时长
    created_at = db.Column(db.DateTime, default=datetime.now)

# 运动计划表
class ExercisePlan(db.Model):
    __tablename__ = 'exercise_plans'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    exercise_type_id = db.Column(db.Integer, db.ForeignKey('exercise_types.id'), nullable=False)
    plan_date = db.Column(db.Date, nullable=False)  # 计划日期
    duration = db.Column(db.Integer)  # 计划运动时长（分钟）
    is_completed = db.Column(db.Boolean, default=False)  # 是否已完成
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)

# 运动报告表
class ExerciseReport(db.Model):
    __tablename__ = 'exercise_reports'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    report_type = db.Column(db.String(20))  # 报告类型：周报、月报
    start_date = db.Column(db.Date, nullable=False)  # 报告开始日期
    end_date = db.Column(db.Date, nullable=False)  # 报告结束日期
    total_steps = db.Column(db.Integer, default=0)  # 总步数
    total_calories = db.Column(db.Integer, default=0)  # 总消耗卡路里
    total_exercise_minutes = db.Column(db.Integer, default=0)  # 总运动时长
    goal_completion_rate = db.Column(db.Float, default=0)  # 目标完成率
    content = db.Column(db.Text)  # 报告内容
    created_at = db.Column(db.DateTime, default=datetime.now)

