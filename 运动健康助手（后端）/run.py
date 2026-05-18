from app import create_app, db

app = create_app()

# 创建所有数据表
with app.app_context():
    db.create_all()
    print("数据库表创建成功！")

if __name__ == '__main__':
    app.run(debug=True,host='0.0.0.0', port=5000) 