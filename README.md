# 运动健康助手

运动健康助手是一个完整的健康管理应用，包括微信小程序前端和Python Flask后端，旨在帮助用户跟踪运动记录、设置健康目标、分析运动数据并提供个性化建议。

## 项目结构

项目分为前端和后端两个部分：

- `运动健康助手（前端）/`: 基于微信小程序开发的前端应用
- `运动健康助手（后端）/`: 基于Python Flask开发的后端服务

## 功能特点

- **用户管理**：用户注册、登录和个人资料管理
- **健康目标设置**：设置每日步数、运动时长和消耗卡路里目标
- **运动记录**：记录不同类型的运动活动和相关数据
- **运动计划**：创建和管理个人运动计划
- **数据分析**：生成健康报告，分析运动目标完成情况
- **智能建议**：基于用户数据提供个性化的健身建议
- **微信运动集成**：同步微信运动数据，无需手动记录步数

## 技术栈

### 前端

- 微信小程序开发框架
- ECharts（用于数据可视化）

### 后端

- Python Flask框架
- SQLAlchemy ORM
- Flask-JWT-Extended（用于认证）
- Flask-CORS（处理跨域请求）

## 安装与运行

### 前端（微信小程序）

1. 安装微信开发者工具
2. 导入项目文件夹 `运动健康助手（前端）`
3. 在开发者工具中点击"编译"运行项目

### 后端（Python Flask）

1. 安装Python 3.8+
2. 安装依赖：
   ```
   cd 运动健康助手（后端）
   pip install -r requirements.txt
   ```
3. 初始化数据库：
   ```
   python init_db.py
   ```
4. 启动服务器：
   ```
   python run.py
   ```

## API文档

后端提供以下主要API端点：

- `/api/auth/*`: 用户认证相关API
- `/api/user/*`: 用户信息管理API
- `/api/goals/*`: 健康目标管理API
- `/api/health/*`: 健康数据管理API
- `/api/exercise/*`: 运动记录管理API
- `/api/reports/*`: 报告生成和管理API
- `/api/plans/*`: 运动计划管理API

详细API文档请参考后端代码中的各路由文件或项目文档。

## 配置说明

### 前端配置

在 `app.js` 中修改 `globalData.baseUrl` 为后端服务器地址：

```javascript
globalData: {
  // ...
  baseUrl: 'http://your-server-ip:5000'
  // ...
}
```

### 后端配置

在 `config.py` 中配置数据库连接和其他设置：

```python
class Config:
    SECRET_KEY = 'your-secret-key'
    SQLALCHEMY_DATABASE_URI = 'sqlite:///app.db'  # 或使用其他数据库
    JWT_SECRET_KEY = 'your-jwt-secret'
    # ...
```

## 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'Add some amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 创建Pull Request

## 许可证

本项目采用 MIT 许可证 