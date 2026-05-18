from flask import Flask, jsonify, send_from_directory
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_migrate import Migrate
from config import Config
from app.models import db, User, Goal, ExerciseType, ExerciseRecord, HealthData, ExercisePlan, ExerciseReport, UserExerciseTypeGoal
import os

jwt = JWTManager()
migrate = Migrate()

def create_app():
    app = Flask(__name__, static_folder='static')
    app.config.from_object(Config)
    
    # 确保静态文件目录存在
    if not os.path.exists(app.static_folder):
        os.makedirs(app.static_folder)
    avatars_folder = os.path.join(app.static_folder, 'avatars')
    if not os.path.exists(avatars_folder):
        os.makedirs(avatars_folder)
    
    # 添加CORS支持
    CORS(app)
    
    # 初始化数据库
    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db, directory='migrations')  # 指定migrations目录
    
    # 添加全局静态资源路由
    @app.route('/static/<path:filename>')
    def serve_static(filename):
        return send_from_directory(app.static_folder, filename)
    
    # JWT错误处理
    @jwt.invalid_token_loader
    def invalid_token_callback(error):
        return jsonify({
            'code': 401,
            'message': '无效的token',
            'error': str(error)
        }), 401
        
    @jwt.unauthorized_loader
    def missing_token_callback(error):
        return jsonify({
            'code': 401,
            'message': '缺少token',
            'error': str(error)
        }), 401
    
    # 调试路由
    @app.route('/debug', methods=['GET'])
    def debug():
        return jsonify({'status': 'ok', 'message': '服务器运行正常'})
    
    # 注册蓝图
    from app.routes.auth import auth_bp
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    
    # 注册用户路由蓝图
    from app.routes.user import user_bp
    app.register_blueprint(user_bp, url_prefix='/api/user')
    
    # 注册目标路由蓝图
    from app.routes.goals import goals_bp
    app.register_blueprint(goals_bp, url_prefix='/api/goals')
    
    # 注册健康数据路由蓝图
    from app.routes.health import health_bp
    app.register_blueprint(health_bp, url_prefix='/api/health')
    
    # 注册运动记录路由蓝图
    from app.routes.exercise import exercise_bp
    app.register_blueprint(exercise_bp, url_prefix='/api/exercise')
    
    # 注册运动报告路由蓝图
    from app.routes.reports import reports_bp
    app.register_blueprint(reports_bp, url_prefix='/api/reports')
    
    # 注册运动计划路由蓝图
    from app.routes.plans import plans_bp
    app.register_blueprint(plans_bp, url_prefix='/api/plans')
    
    return app 