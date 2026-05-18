from functools import wraps
from flask import jsonify, request, g
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity

def token_required(f):
    """检查用户是否通过JWT认证的装饰器"""
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            # 验证JWT
            verify_jwt_in_request()
            # 获取用户ID并存储在g对象中，方便后续使用
            g.user_id = get_jwt_identity()
            return f(*args, **kwargs)
        except Exception as e:
            return jsonify({
                'success': False, 
                'message': '认证失败，请重新登录',
                'error': str(e)
            }), 401
    return decorated 