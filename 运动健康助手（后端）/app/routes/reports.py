from flask import Blueprint, request, jsonify, g, current_app, Response, stream_with_context
from datetime import datetime, timedelta
import logging
from sqlalchemy import func
import json

from app.models import db, User, ExerciseRecord, ExerciseType, ExerciseReport
from app.utils.auth import token_required
from app.utils.ai_model import AIModelClient
from app.config.ai_config import ALIBABA_API_KEY

# 创建蓝图
reports_bp = Blueprint('reports', __name__)
logger = logging.getLogger(__name__)

# 初始化AI模型客户端
ai_client = AIModelClient(ALIBABA_API_KEY)


@reports_bp.route('/generate', methods=['POST'])
@token_required
def generate_report():
    """生成运动健康报告"""
    try:
        # 获取请求数据
        data = request.json
        if not data:
            return jsonify({'success': False, 'message': '请求数据为空'}), 400

        # 是否使用流式输出，默认开启
        use_stream = data.get('stream', True)

        # 获取时间范围，默认为过去7天
        days = data.get('days', 7)
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)

        # 获取用户信息
        user_id = g.user_id
        
        logger.info(f"开始为用户 {user_id} 生成运动报告, 时间范围: {start_date} 至 {end_date}, 流式模式: {use_stream}")
        
        user = User.query.get(user_id)
        if not user:
            return jsonify({'success': False, 'message': '用户不存在'}), 404

        # 构建用户信息
        user_info = {
            'gender': user.gender or '未知',
            'age': user.age or 0,
            'height': user.height or 0,
            'weight': user.weight or 0
        }
        
        logger.info(f"用户信息: {user_info}")

        # 获取用户在指定时间范围内的运动记录
        records = ExerciseRecord.query.filter(
            ExerciseRecord.user_id == user_id,
            ExerciseRecord.created_at.between(start_date, end_date)
        ).all()

        logger.info(f"查询到 {len(records)} 条运动记录")

        # 如果没有运动记录，返回错误
        if not records:
            return jsonify({'success': False, 'message': '该时间段内没有运动记录，请先进行一些运动记录'}), 400

        # 构建运动数据
        exercise_data = {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d'),
            'records': []
        }

        # 确保用户信息有效
        for key, value in user_info.items():
            if value is None:
                user_info[key] = '未知' if key == 'gender' else 0
        
        logger.info(f"处理后的用户信息: {user_info}")

        # 填充运动记录
        for record in records:
            try:
                # 获取运动类型名称
                exercise_type = ExerciseType.query.get(record.exercise_type_id)
                exercise_type_name = exercise_type.name if exercise_type else '未知'

                # 构建记录数据
                record_data = {
                    'date': record.created_at.strftime('%Y-%m-%d'),
                    'exercise_type': exercise_type_name,
                    'duration': record.duration,
                    'calories': record.calories or 0,
                    'steps': record.steps or 0,
                    'distance': record.distance or 0
                }
                exercise_data['records'].append(record_data)
            except Exception as e:
                logger.error(f"处理运动记录时出错: {str(e)}")
                # 继续处理下一条记录

        # 调用大模型生成报告，启用流式输出
        logger.info(f"开始调用AI模型生成报告，流式模式: {use_stream}")
        report_result = ai_client.generate_exercise_report(user_info, exercise_data, stream=use_stream)

        if not report_result.get('success'):
            error_msg = report_result.get('error', '未知错误')
            logger.error(f"AI模型调用失败: {error_msg}")
            return jsonify({
                'success': False,
                'message': '生成报告失败',
                'error': error_msg
            }), 500

        logger.info("AI模型调用成功，开始保存报告")
        
        # 创建新的报告记录
        report_content = report_result.get('content')
        new_report = ExerciseReport(
            user_id=user_id,
            report_type='week',  # 设置报告类型为周报
            content=report_content,
            start_date=start_date,
            end_date=end_date,
            total_steps=sum(record.steps or 0 for record in records),
            total_calories=sum(record.calories or 0 for record in records),
            total_exercise_minutes=sum(record.duration or 0 for record in records),
            goal_completion_rate=0.0  # 暂时设为0.0
        )

        # 保存到数据库
        db.session.add(new_report)
        db.session.commit()
        
        logger.info(f"报告生成成功，ID: {new_report.id}")

        return jsonify({
            'success': True,
            'message': '报告生成成功',
            'data': {
                'report_id': new_report.id,
                'content': report_content,
                'start_date': start_date.strftime('%Y-%m-%d'),
                'end_date': end_date.strftime('%Y-%m-%d')
            }
        })

    except Exception as e:
        logger.error(f"生成报告时发生错误: {str(e)}", exc_info=True)
        db.session.rollback()
        return jsonify({'success': False, 'message': f'生成报告失败: {str(e)}'}), 500


@reports_bp.route('/', methods=['GET'])
@token_required
def get_reports():
    """获取用户的所有运动报告"""
    try:
        user_id = g.user_id
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 10, type=int)

        # 分页查询
        pagination = ExerciseReport.query.filter_by(user_id=user_id) \
            .order_by(ExerciseReport.created_at.desc()) \
            .paginate(page=page, per_page=per_page, error_out=False)

        reports = pagination.items
        total = pagination.total

        # 格式化结果
        result = []
        for report in reports:
            result.append({
                'id': report.id,
                'start_date': report.start_date.strftime('%Y-%m-%d'),
                'end_date': report.end_date.strftime('%Y-%m-%d'),
                'created_at': report.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'total_steps': report.total_steps,
                'total_calories': report.total_calories,
                'total_exercise_minutes': report.total_exercise_minutes
            })

        return jsonify({
            'success': True,
            'data': {
                'reports': result,
                'total': total,
                'page': page,
                'per_page': per_page,
                'pages': pagination.pages
            }
        })

    except Exception as e:
        logger.error(f"获取报告列表时发生错误: {str(e)}")
        return jsonify({'success': False, 'message': f'获取报告列表失败: {str(e)}'}), 500


@reports_bp.route('/<int:report_id>', methods=['GET'])
@token_required
def get_report_detail(report_id):
    """获取指定运动报告的详细内容"""
    try:
        user_id = g.user_id
        report = ExerciseReport.query.filter_by(id=report_id, user_id=user_id).first()
        
        if not report:
            return jsonify({'success': False, 'message': '报告不存在或无权访问'}), 404

        # 格式化结果
        result = {
            'id': report.id,
            'content': report.content,
            'start_date': report.start_date.strftime('%Y-%m-%d'),
            'end_date': report.end_date.strftime('%Y-%m-%d'),
            'created_at': report.created_at.strftime('%Y-%m-%d %H:%M:%S'),
            'total_steps': report.total_steps,
            'total_calories': report.total_calories,
            'total_exercise_minutes': report.total_exercise_minutes
        }

        return jsonify({
            'success': True,
            'data': result
        })

    except Exception as e:
        logger.error(f"获取报告详情时发生错误: {str(e)}")
        return jsonify({'success': False, 'message': f'获取报告详情失败: {str(e)}'}), 500


@reports_bp.route('/<int:report_id>', methods=['DELETE'])
@token_required
def delete_report(report_id):
    """删除指定的运动报告"""
    try:
        user_id = g.user_id
        report = ExerciseReport.query.filter_by(id=report_id, user_id=user_id).first()
        
        if not report:
            return jsonify({'success': False, 'message': '报告不存在或无权访问'}), 404

        # 删除报告
        db.session.delete(report)
        db.session.commit()

        return jsonify({
            'success': True,
            'message': '报告删除成功'
        })

    except Exception as e:
        logger.error(f"删除报告时发生错误: {str(e)}")
        db.session.rollback()
        return jsonify({'success': False, 'message': f'删除报告失败: {str(e)}'}), 500


@reports_bp.route('/generate-stream', methods=['POST'])
@token_required
def generate_report_stream():
    """生成运动健康报告（流式响应版本）"""
    
    def generate():
        try:
            user_id = g.user_id
            data = request.json
            
            # 获取时间范围，默认为过去7天
            days = data.get('days', 7) if data else 7
            end_date = datetime.now()
            start_date = end_date - timedelta(days=days)
            
            # 获取用户信息
            user = User.query.get(user_id)
            if not user:
                yield f"data: {json.dumps({'event': 'error', 'message': '用户不存在'})}\n\n"
                return
                
            # 构建用户信息
            user_info = {
                'gender': user.gender or '未知',
                'age': user.age or 0,
                'height': user.height or 0,
                'weight': user.weight or 0
            }
            
            # 通知前端已开始处理
            yield f"data: {json.dumps({'event': 'start', 'message': '开始生成报告'})}\n\n"
            
            # 获取用户在指定时间范围内的运动记录
            records = ExerciseRecord.query.filter(
                ExerciseRecord.user_id == user_id,
                ExerciseRecord.created_at.between(start_date, end_date)
            ).all()
            
            if not records:
                yield f"data: {json.dumps({'event': 'error', 'message': '该时间段内没有运动记录，请先进行一些运动记录'})}\n\n"
                return
                
            # 构建运动数据
            exercise_data = {
                'start_date': start_date.strftime('%Y-%m-%d'),
                'end_date': end_date.strftime('%Y-%m-%d'),
                'records': []
            }
            
            # 填充运动记录
            for record in records:
                try:
                    # 获取运动类型名称
                    exercise_type = ExerciseType.query.get(record.exercise_type_id)
                    exercise_type_name = exercise_type.name if exercise_type else '未知'
                    
                    # 构建记录数据
                    record_data = {
                        'date': record.created_at.strftime('%Y-%m-%d'),
                        'exercise_type': exercise_type_name,
                        'duration': record.duration,
                        'calories': record.calories or 0,
                        'steps': record.steps or 0,
                        'distance': record.distance or 0
                    }
                    exercise_data['records'].append(record_data)
                except Exception as e:
                    logger.error(f"处理运动记录时出错: {str(e)}")
            
            # 构建提示词
            prompt = ai_client._build_prompt(user_info, exercise_data)
            
            # 准备请求数据
            payload = {
                "model": ai_client.model,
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
                "Authorization": f"Bearer {ai_client.api_key}",
                "Accept": "text/event-stream"  # 接收SSE格式响应
            }
            
            # 发送请求
            try:
                import requests
                import sseclient
                
                # 通知前端开始发送请求
                yield f"data: {json.dumps({'event': 'api_call', 'message': '正在调用AI生成报告'})}\n\n"
                
                # 发送请求到通义千问API
                response = requests.post(
                    ai_client.api_url,
                    headers=headers,
                    json=payload,
                    stream=True,
                    timeout=60
                )
                
                if response.status_code != 200:
                    error_msg = f"API调用失败: {response.text}"
                    yield f"data: {json.dumps({'event': 'error', 'message': error_msg})}\n\n"
                    return
                
                # 使用SSE客户端处理流式响应
                client = sseclient.SSEClient(response)
                
                # 创建一个新的报告记录
                new_report = ExerciseReport(
                    user_id=user_id,
                    report_type='week',
                    content="",  # 先创建空内容
                    start_date=start_date,
                    end_date=end_date,
                    total_steps=sum(record.steps or 0 for record in records),
                    total_calories=sum(record.calories or 0 for record in records),
                    total_exercise_minutes=sum(record.duration or 0 for record in records),
                    goal_completion_rate=0.0
                )
                
                db.session.add(new_report)
                db.session.commit()
                
                # 通知前端报告ID
                yield f"data: {json.dumps({'event': 'report_created', 'report_id': new_report.id})}\n\n"
                
                # 完整内容，用于最后保存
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
                                
                                # 向前端发送增量内容
                                yield f"data: {json.dumps({'event': 'content', 'content': content_piece})}\n\n"
                    except json.JSONDecodeError:
                        logger.warning(f"无法解析事件数据: {event.data}")
                
                # 更新报告内容
                new_report.content = full_content
                db.session.commit()
                
                # 通知前端生成完成
                yield f"data: {json.dumps({'event': 'complete', 'message': '报告生成完成'})}\n\n"
                
            except Exception as e:
                error_msg = f"流式API请求异常: {str(e)}"
                logger.error(error_msg)
                yield f"data: {json.dumps({'event': 'error', 'message': error_msg})}\n\n"
                
        except Exception as e:
            error_msg = f"生成报告时发生错误: {str(e)}"
            logger.error(error_msg, exc_info=True)
            yield f"data: {json.dumps({'event': 'error', 'message': error_msg})}\n\n"
    
    # 使用Flask的stream_with_context返回流式响应
    return Response(
        stream_with_context(generate()),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no'  # 禁用Nginx的缓冲
        }
    ) 