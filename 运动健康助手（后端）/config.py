class Config:
    # 数据库连接配置
    SQLALCHEMY_DATABASE_URI = 'mysql+pymysql://root:1117q18a@localhost:3306/fitness_assistant'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SECRET_KEY = 'eiEfwfwfwgehrrjytj'
    JWT_SECRET_KEY = 'frkpogekrgepethhtt'
    
    # 微信小程序配置
    WECHAT_APPID = 'wx71407b1cdb5f4819'  # 替换为您的微信小程序 AppID
    WECHAT_SECRET = '43e53c55b2a02d81c1e0c9ac9f593d1d'  # 替换为您的微信小程序 AppSecret 