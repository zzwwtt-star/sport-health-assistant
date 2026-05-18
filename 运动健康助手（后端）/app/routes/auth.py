from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
import requests
from app.models import User, db
from datetime import datetime, timedelta

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/wechat_login', methods=['GET', 'POST'])
def wechat_login():
    """微信登录接口"""
    # 处理GET请求
    if request.method == 'GET':
        return jsonify({
            'code': 200,
            'message': 'GET方法测试成功'
        })
        
    # 处理POST请求
    try:
        # 获取前端传来的code
        code = request.json.get('code')
        if not code:
            return jsonify({
                'code': 400,
                'message': '缺少code参数'
            }), 400
        
        # 调用微信接口获取openid
        wx_response = requests.get(
            'https://api.weixin.qq.com/sns/jscode2session',
            params={
                'appid': current_app.config['WECHAT_APPID'],
                'secret': current_app.config['WECHAT_SECRET'],
                'js_code': code,
                'grant_type': 'authorization_code'
            }
        )
        
        wx_data = wx_response.json()
        if 'errcode' in wx_data:
            return jsonify({
                'code': 401,
                'message': f'微信登录失败: {wx_data.get("errmsg", "未知错误")}'
            }), 401
            
        openid = wx_data.get('openid')
        if not openid:
            return jsonify({
                'code': 401,
                'message': '获取openid失败'
            }), 401
            
        # 查找或创建用户
        user = User.query.filter_by(openid=openid).first()
        if not user:
            user = User(openid=openid)
            db.session.add(user)
            db.session.commit()
            
        # 生成token
        access_token = create_access_token(
            identity=str(user.id),
            expires_delta=timedelta(days=30)  # token有效期30天
        )
        
        return jsonify({
            'code': 200,
            'message': '登录成功',
            'data': {
                'access_token': access_token,
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'gender': user.gender,
                    'age': user.age,
                    'height': user.height,
                    'weight': user.weight,
                    'is_new_user': not bool(user.username)
                }
            }
        })
        
    except Exception as e:
        current_app.logger.error(f'登录失败: {str(e)}')
        return jsonify({
            'code': 500,
            'message': '服务器错误'
        }), 500

@auth_bp.route('/test_login', methods=['GET', 'POST'])
def test_login():
    """测试用登录接口，跳过微信验证"""
    # 处理GET请求
    if request.method == 'GET':
        return jsonify({
            'code': 200,
            'message': 'GET方法测试成功'
        })
    
    # 处理POST请求
    try:
        # 测试用固定openid
        test_openid = 'test_openid_123456'
            
        # 查找或创建用户
        user = User.query.filter_by(openid=test_openid).first()
        if not user:
            user = User(openid=test_openid)
            db.session.add(user)
            db.session.commit()
            
        # 生成token
        access_token = create_access_token(
            identity=str(user.id),
            expires_delta=timedelta(days=30)  # token有效期30天
        )
        
        return jsonify({
            'code': 200,
            'message': '测试登录成功',
            'data': {
                'access_token': access_token,
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'gender': user.gender,
                    'age': user.age,
                    'height': user.height,
                    'weight': user.weight,
                    'is_new_user': not bool(user.username)
                }
            }
        })
        
    except Exception as e:
        current_app.logger.error(f'测试登录失败: {str(e)}')
        return jsonify({
            'code': 500,
            'message': '服务器错误'
        }), 500

@auth_bp.route('/check_token', methods=['GET'])
@jwt_required()
def check_token():
    """验证token是否有效"""
    try:
        current_user_id = get_jwt_identity()
        user = User.query.get(current_user_id)
        
        if not user:
            return jsonify({
                'code': 401,
                'message': '用户不存在'
            }), 401
            
        return jsonify({
            'code': 200,
            'message': 'token有效',
            'data': {
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'gender': user.gender,
                    'age': user.age,
                    'height': user.height,
                    'weight': user.weight
                }
            }
        })
        
    except Exception as e:
        current_app.logger.error(f'验证token失败: {str(e)}')
        return jsonify({
            'code': 500,
            'message': '服务器错误'
        }), 500 