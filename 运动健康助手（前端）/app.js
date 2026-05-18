// app.js
// 导入API请求工具
const { api, handleImageUrl } = require('./utils/request');

App({
  globalData: {
    userInfo: null,
    isLoggedIn: false,
    isFirstLogin: false, // 增加标志表示是否首次登录
    token: null,
    systemInfo: null,
    statusBarHeight: 0,
    menuButtonInfo: null,
    navBarHeight: 0,
    // 用户的健康和运动目标
    userGoals: {
      dailySteps: 10000,
      weeklyExerciseDuration: 150, // 分钟
      weeklyCalories: 2000 // 千卡
    },
    baseUrl: 'http://192.168.1.108:5000', // 后端API基础URL，不包含/api前缀
    lastSyncTime: null,  // 记录最后同步时间
    // 存储打卡状态的对象，用于在不同页面间共享打卡状态
    checkedPlans: {}
  },

  onLaunch() {
    // 初始化云环境
    if (wx.cloud) {
      wx.cloud.init({
        env: 'cloud1-8g123456', // 使用你的云环境ID
        traceUser: true
      });
    }

    // 初始化打卡状态
    if (!this.globalData.checkedPlans) {
      this.globalData.checkedPlans = {};
      // 尝试从本地存储中读取保存的打卡状态
      const savedCheckedPlans = wx.getStorageSync('checkedPlans');
      if (savedCheckedPlans) {
        try {
          const parsedPlans = JSON.parse(savedCheckedPlans);
          this.globalData.checkedPlans = parsedPlans;
          console.log('从本地存储读取打卡状态:', Object.keys(parsedPlans).length, '条记录');
        } catch (e) {
          console.error('解析保存的打卡状态失败:', e);
        }
      }
    }

    // 添加全局错误监听器
    wx.onError(err => {
      console.error('全局错误:', err);

      // 处理图片加载错误
      if (err.indexOf('Failed to load image') !== -1) {
        // 检查是否涉及临时文件
        if (err.indexOf('__tmp__') > -1 ||
          err.indexOf('http://127.0.0.1') > -1 ||
          err.indexOf('https://127.0.0.1') > -1 ||
          err.indexOf('wxfile://') > -1) {
          console.warn('检测到临时图片路径加载错误');
          // 重置用户头像
          this.resetUserAvatar();
          // 显示toast提示
          wx.showToast({
            title: '头像加载失败',
            icon: 'none',
            duration: 2000
          });
        }
        // 处理连接超时错误
        else if (err.indexOf('ERR_CONNECTION_TIMED_OUT') > -1 ||
          err.indexOf('timeout') > -1) {
          console.warn('图片加载连接超时');
          // 检查是否包含服务器IP地址
          if (err.indexOf('192.168.') > -1) {
            console.warn('检测到服务器IP地址变更，重置用户头像');
            this.resetUserAvatar();
            // 显示提示
            wx.showToast({
              title: '服务器地址已变更，图片加载失败',
              icon: 'none',
              duration: 2000
            });
          } else {
            // 重置用户头像
            this.resetUserAvatar();
            // 显示toast提示
            wx.showToast({
              title: '图片加载超时',
              icon: 'none',
              duration: 2000
            });
          }
        }
        // 处理服务器500错误
        else if (err.indexOf('status of 500') > -1) {
          console.warn('图片服务器响应500错误');
          // 重置用户头像
          this.resetUserAvatar();
          // 显示toast提示
          wx.showToast({
            title: '图片服务器错误',
            icon: 'none',
            duration: 2000
          });
        }
      }

      // 处理JSON解析错误
      if (err.indexOf('Unexpected token') !== -1 &&
        err.indexOf('JSON.parse') !== -1) {
        console.warn('检测到JSON解析错误，可能是服务器返回了非JSON格式的数据');
        // 显示全局提示
        wx.showToast({
          title: '数据解析错误，请稍后重试',
          icon: 'none',
          duration: 2000
        });
      }
    });

    // 启动应用时检查登录状态
    const token = wx.getStorageSync('token');

    if (token) {
      // 有token，设置为已登录状态并加载用户信息
      this.globalData.isLoggedIn = true;
      const userInfo = wx.getStorageSync('userInfo');

      if (userInfo) {
        console.log('启动时读取用户信息:', userInfo);
        this.globalData.userInfo = userInfo;

        // 检查并重置头像URL
        this.resetUserAvatar();

        // 检查是否需要同步微信运动数据
        this.checkAndSyncWeRunData();
      }
    }

    // 获取系统信息
    this.getSystemInfo();
  },

  // 检查并同步微信运动数据
  checkAndSyncWeRunData() {
    // 获取上次同步时间
    const lastSyncTime = wx.getStorageSync('lastSyncWeRunTime');
    const now = new Date();

    // 如果从未同步过，或者距离上次同步已经过了至少6小时，则进行同步
    if (!lastSyncTime || (now - new Date(lastSyncTime)) > 6 * 60 * 60 * 1000) {
      console.log('应用启动时触发微信运动数据同步');

      // 延迟几秒执行，确保小程序完全启动
      setTimeout(() => {
        // 调用首页的同步方法
        const pages = getCurrentPages();
        const indexPage = pages.find(page => page.route === 'pages/index/index');

        if (indexPage && typeof indexPage.syncWeRunData === 'function') {
          indexPage.syncWeRunData();
        } else {
          // 如果首页没有加载，则在下次进入首页时会自动执行同步
          console.log('首页未加载，将在下次进入首页时同步微信运动数据');
        }

        // 更新最后同步时间
        wx.setStorageSync('lastSyncWeRunTime', now.toString());
        this.globalData.lastSyncTime = now;
      }, 3000);
    } else {
      console.log('距离上次同步时间不足6小时，跳过自动同步');
    }
  },

  // 重置用户头像为默认图片
  resetUserAvatar() {
    if (!this.globalData.userInfo) return;

    // 默认头像路径
    const defaultAvatar = '/static/images/default-avatar.png';

    // 获取当前头像
    const currentAvatar = this.globalData.userInfo.avatar;
    console.log('当前头像路径:', currentAvatar);

    // 判断是否需要重置头像
    let needReset = false;

    // 1. 如果头像为空或未定义
    if (!currentAvatar) {
      needReset = true;
      console.log('头像为空，需要重置');
    }
    // 2. 检查是否为临时路径
    else if (currentAvatar.indexOf('tmp_') === 0 ||
      currentAvatar.indexOf('wxfile://') > -1 ||
      currentAvatar.indexOf('__tmp__') > -1 ||
      currentAvatar.indexOf('http://tmp/') > -1) {
      needReset = true;
      console.log('临时文件路径，需要重置:', currentAvatar);
    }
    // 3. 检查是否包含旧的IP地址
    else if (currentAvatar.indexOf('192.168.2.195') > -1) {
      needReset = true;
      console.log('检测到旧的服务器IP地址，需要重置:', currentAvatar);
    }

    if (needReset) {
      // 重置为默认头像
      console.log('重置头像为默认头像');
      this.globalData.userInfo.avatar = defaultAvatar;
      wx.setStorageSync('userInfo', this.globalData.userInfo);

      // 通知页面刷新
      this.notifyPagesRefresh();
    }
    else if (currentAvatar.startsWith('/static/')) {
      // 如果是相对路径，构建完整URL，使用当前的baseUrl
      console.log('构建完整头像URL，使用当前baseUrl');
      const fullUrl = `${this.globalData.baseUrl}${currentAvatar}`;

      // 仅临时保存完整URL以在UI上显示，不修改原始存储
      this.globalData.tempAvatarUrl = fullUrl;
      console.log('构建的完整头像URL:', fullUrl);
    }
  },

  // 通知页面刷新
  notifyPagesRefresh() {
    const pages = getCurrentPages();
    if (pages.length > 0) {
      const currentPage = pages[pages.length - 1];
      if (currentPage && typeof currentPage.onShow === 'function') {
        currentPage.onShow();
      }
    }
  },

  // 全局异常处理方法，可在页面中调用
  handleException(error, context = '未知') {
    console.error(`异常(${context}):`, error);

    // 根据错误类型处理
    if (error instanceof SyntaxError && error.message.indexOf('JSON') > -1) {
      wx.showToast({
        title: '数据格式错误，请稍后重试',
        icon: 'none'
      });
    } else {
      wx.showToast({
        title: '操作失败，请稍后重试',
        icon: 'none'
      });
    }

    // 可以在这里添加上报错误到服务器的逻辑
  },

  checkLoginStatus() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');

    if (token && userInfo) {
      this.globalData.isLoggedIn = true;
      this.globalData.userInfo = userInfo;
      this.globalData.token = token;

      // 使用API工具验证token有效性
      api.checkToken()
        .then(res => {
          console.log('Token有效，用户已登录');
        })
        .catch(err => {
          console.log('Token无效，清除登录状态');
          this.clearLoginInfo();

          // 如果不在登录页，则跳转到登录页
          const pages = getCurrentPages();
          if (pages.length > 0) {
            const currentPage = pages[pages.length - 1];
            if (currentPage.route !== 'pages/login/login') {
              wx.redirectTo({
                url: '/pages/login/login'
              });
            }
          }
        });
    } else {
      this.globalData.isLoggedIn = false;
    }
  },

  getSystemInfo() {
    wx.getSystemInfo({
      success: (res) => {
        this.globalData.systemInfo = res;
        this.globalData.statusBarHeight = res.statusBarHeight;

        // 获取胶囊按钮位置信息
        const menuButtonInfo = wx.getMenuButtonBoundingClientRect();
        this.globalData.menuButtonInfo = menuButtonInfo;

        // 计算导航栏高度
        const navBarHeight = (menuButtonInfo.top - res.statusBarHeight) * 2 + menuButtonInfo.height;
        this.globalData.navBarHeight = navBarHeight;
      }
    });
  },

  // 清除登录信息
  clearLoginInfo() {
    wx.removeStorageSync('token');
    wx.removeStorageSync('userInfo');
    this.globalData.isLoggedIn = false;
    this.globalData.userInfo = null;
    this.globalData.token = null;
  }
})
