from app import create_app, db
import logging

# 配置日志
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

def init_database():
    app = create_app()
    with app.app_context():
        try:
            print("开始初始化数据库...")
            # 删除所有表（如果存在）
            db.drop_all()
            logger.info("已删除所有现有表")
            print("已删除所有现有表")
            
            # 创建所有表
            db.create_all()
            logger.info("数据库表创建成功！")
            print("数据库表创建成功！")
            
            # 添加初始运动类型数据
            from app.models.models import ExerciseType
            
            # 检查是否已有运动类型数据
            if ExerciseType.query.count() == 0:
                exercise_types = [
                    ExerciseType(name="步行", calories_per_hour=300, suitable_crowd="所有人群", description="轻松的步行运动", icon="/static/images/walking.png"),
                    ExerciseType(name="跑步", calories_per_hour=600, suitable_crowd="所有人群", description="户外或室内跑步运动", icon="/static/images/running.png"),
                    ExerciseType(name="游泳", calories_per_hour=500, suitable_crowd="所有人群", description="水中全身运动", icon="/static/images/swimming.png"),
                    ExerciseType(name="篮球", calories_per_hour=550, suitable_crowd="青少年及成年人", description="团队球类运动，锻炼全身协调性", icon="/static/images/basketball.png"),
                    ExerciseType(name="足球", calories_per_hour=580, suitable_crowd="青少年及成年人", description="团队球类运动，提高下肢力量和耐力", icon="/static/images/football.png"),
                    ExerciseType(name="骑行", calories_per_hour=450, suitable_crowd="所有人群", description="自行车骑行运动", icon="/static/images/cycling.png"),
                    ExerciseType(name="跳绳", calories_per_hour=700, suitable_crowd="所有人群", description="高效燃脂有氧运动", icon="/static/images/jumprope.png"),
                    ExerciseType(name="羽毛球", calories_per_hour=480, suitable_crowd="所有人群", description="室内球类运动，提高协调性和反应能力", icon="/static/images/badminton.png"),
                    ExerciseType(name="健身", calories_per_hour=550, suitable_crowd="青少年及成年人", description="力量训练，增强肌肉和体能", icon="/static/images/fitness.png")
                ]
                
                db.session.add_all(exercise_types)
                db.session.commit()
                logger.info(f"已添加{len(exercise_types)}种运动类型")
                print(f"已添加{len(exercise_types)}种运动类型：")
                for i, exercise_type in enumerate(exercise_types):
                    print(f"{i+1}. {exercise_type.name} ({exercise_type.calories_per_hour}千卡/小时)")
                
                # 再次查询确认所有类型都添加成功
                all_types = ExerciseType.query.all()
                print(f"\n数据库中的所有运动类型({len(all_types)}种):")
                for i, type_obj in enumerate(all_types):
                    print(f"{i+1}. {type_obj.name} ({type_obj.calories_per_hour}千卡/小时)")
            else:
                print("已存在运动类型数据，跳过初始化")
            
            # 验证表结构
            from app.models.models import Goal
            columns = [column.name for column in Goal.__table__.columns]
            logger.info(f"Goal表结构: {columns}")
            print(f"Goal表结构: {columns}")
            print("数据库初始化完成!")
            
        except Exception as e:
            logger.error(f"发生错误: {str(e)}")
            print(f"初始化失败，错误: {str(e)}")
            raise

if __name__ == '__main__':
    init_database() 