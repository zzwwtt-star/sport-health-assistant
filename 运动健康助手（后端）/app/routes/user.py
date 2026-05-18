from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import User, db
import os
from werkzeug.utils import secure_filename
from datetime import datetime

user_bp = Blueprint('user', __name__)

@user_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_user_profile():
    """获取用户个人资料"""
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
            
        return jsonify({
            'code': 200,
            'message': '获取成功',
            'data': {
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'gender': user.gender,
                    'age': user.age,
                    'height': user.height,
                    'weight': user.weight,
                    'avatar': user.avatar
                }
            }
        })
    except Exception as e:
        current_app.logger.error(f'获取用户资料失败: {str(e)}')
        return jsonify({
            'code': 500,
            'message': '服务器错误'
        }), 500

@user_bp.route('/profile', methods=['POST'])
@jwt_required()
def update_user_profile():
    """更新用户个人资料"""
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
            
        # 获取请求中的数据
        data = request.json
        if not data:
            return jsonify({
                'code': 400,
                'message': '请求数据不能为空'
            }), 400
            
        # 更新用户资料
        if 'username' in data:
            user.username = data['username']
        if 'gender' in data:
            user.gender = data['gender']
        if 'age' in data:
            user.age = data['age']
        if 'height' in data:
            user.height = data['height']
        if 'weight' in data:
            user.weight = data['weight']
        if 'avatar' in data and data['avatar'].startswith('http'):
            # 如果是外部链接则直接保存
            user.avatar = data['avatar']
            
        # 保存更改
        db.session.commit()
        
        return jsonify({
            'code': 200,
            'message': '更新成功',
            'data': {
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'gender': user.gender,
                    'age': user.age,
                    'height': user.height,
                    'weight': user.weight,
                    'avatar': user.avatar
                }
            }
        })
    except Exception as e:
        current_app.logger.error(f'更新用户资料失败: {str(e)}')
        db.session.rollback()
        return jsonify({
            'code': 500,
            'message': '服务器错误'
        }), 500

@user_bp.route('/avatar', methods=['POST'])
@jwt_required()
def upload_avatar():
    """上传用户头像"""
    try:
        current_user_id = get_jwt_identity()
        user_id = int(current_user_id) if isinstance(current_user_id, str) and current_user_id.isdigit() else current_user_id
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({
                'code': 404,
                'message': '用户不存在'
            }), 404
        
        # 检查是否有文件
        if 'avatar' not in request.files:
            return jsonify({
                'code': 400,
                'message': '没有头像文件'
            }), 400
            
        avatar_file = request.files['avatar']
        
        # 检查文件是否为空
        if avatar_file.filename == '':
            return jsonify({
                'code': 400,
                'message': '文件名为空'
            }), 400
            
        # 检查文件类型
        allowed_extensions = {'png', 'jpg', 'jpeg', 'gif'}
        if not allowed_file(avatar_file.filename, allowed_extensions):
            return jsonify({
                'code': 400,
                'message': '不支持的文件类型'
            }), 400
            
        # 确保保存目录存在
        upload_folder = os.path.join(current_app.static_folder, 'avatars')
        if not os.path.exists(upload_folder):
            os.makedirs(upload_folder)
            
        # 生成安全的文件名
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        filename = secure_filename(f"user_{user_id}_{timestamp}_{avatar_file.filename}")
        filepath = os.path.join(upload_folder, filename)
        
        # 保存文件
        avatar_file.save(filepath)
        
        # 更新用户头像URL，使用相对路径
        avatar_url = f"/static/avatars/{filename}"
        user.avatar = avatar_url
        db.session.commit()
        
        # 记录日志，帮助调试
        current_app.logger.info(f'头像上传成功: {avatar_url}')
        
        return jsonify({
            'code': 200,
            'message': '头像上传成功',
            'data': {
                'url': avatar_url
            }
        })
        
    except Exception as e:
        current_app.logger.error(f'上传头像失败: {str(e)}')
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

@user_bp.route('/static/avatars/<path:filename>')
def serve_avatar(filename):
    """提供头像文件访问服务"""
    try:
        upload_folder = os.path.join(current_app.static_folder, 'avatars')
        return send_from_directory(upload_folder, filename)
    except Exception as e:
        current_app.logger.error(f'访问头像文件失败: {str(e)}')
        return jsonify({
            'code': 500,
            'message': f'服务器错误: {str(e)}'
        }), 500

def allowed_file(filename, allowed_extensions):
    """检查文件类型是否允许"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions

@user_bp.route('/debug/avatar')
def debug_avatar():
    """调试头像文件访问"""
    try:
        # 检查静态文件目录
        static_folder = current_app.static_folder
        avatars_folder = os.path.join(static_folder, 'avatars')
        
        # 检查目录是否存在
        static_exists = os.path.exists(static_folder)
        avatars_exists = os.path.exists(avatars_folder)
        
        # 检查文件权限
        static_readable = os.access(static_folder, os.R_OK) if static_exists else False
        avatars_readable = os.access(avatars_folder, os.R_OK) if avatars_exists else False
        
        # 列出所有头像文件
        avatar_files = []
        if avatars_exists:
            try:
                avatar_files = os.listdir(avatars_folder)
            except Exception as e:
                avatar_files = [f"读取目录出错: {str(e)}"]
        
        # 返回调试信息
        return jsonify({
            'code': 200,
            'message': '调试信息',
            'data': {
                'static_folder': static_folder,
                'avatars_folder': avatars_folder,
                'static_exists': static_exists,
                'avatars_exists': avatars_exists,
                'static_readable': static_readable,
                'avatars_readable': avatars_readable,
                'avatar_files': avatar_files,
                'app_root': current_app.root_path,
                'server_url': request.host_url
            }
        })
    except Exception as e:
        current_app.logger.error(f'调试接口出错: {str(e)}')
        return jsonify({
            'code': 500,
            'message': f'调试接口出错: {str(e)}'
        }), 500 