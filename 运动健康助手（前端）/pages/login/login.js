// 引入API请求工具
const { api } = require('../../utils/request');

Page({
  data: {
    isLoading: false,
    logo: '/static/images/logo.png',
    // 开发环境标志，实际项目中可根据需要修改
    isDev: true
  },

  onLoad() {
    // 检查是否已登录，如果已登录直接跳转到首页
    const token = wx.getStorageSync('token');
    const app = getApp();
    if (token && app.globalData.isLoggedIn) {
      wx.switchTab({
        url: '/pages/index/index'
      });
    }
  },

  // 用户点击登录按钮
  handleLogin() {
    this.setData({ isLoading: true });

    wx.login({
      success: function (res) {
        if (res.code) {
          // 获取code成功，调用后端登录接口
          this.loginWithCode(res.code);
        } else {
          wx.showToast({
            title: '登录失败，请重试',
            icon: 'none'
          });
          this.setData({ isLoading: false });
        }
      }.bind(this),
      fail: function () {
        wx.showToast({
          title: '微信登录失败，请检查网络后重试',
          icon: 'none'
        });
        this.setData({ isLoading: false });
      }.bind(this)
    });
  },

  // 使用code调用后端登录接口
  loginWithCode(code) {
    const app = getApp();
    var that = this;

    // 添加登录超时处理
    const loginTimeout = setTimeout(() => {
      wx.hideLoading();
      that.setData({ isLoading: false });
      wx.showToast({
        title: '登录请求超时，请重试',
        icon: 'none',
        duration: 2000
      });
    }, 15000); // 15秒超时

    // 使用API工具调用登录接口
    api.login(code)
      .then(res => {
        clearTimeout(loginTimeout); // 清除超时定时器

        // 保存登录凭证
        wx.setStorageSync('token', res.data.access_token);
        wx.setStorageSync('userInfo', res.data.user);
        app.globalData.isLoggedIn = true;
        app.globalData.userInfo = res.data.user;

        // 读取已保存的首次登录完成标记
        const hasCompletedSetup = wx.getStorageSync('has_completed_setup');

        // 判断是否为首次登录，增加条件判断
        const isFirstLogin = (res.data.is_new_user || !res.data.user.has_profile) &&
          !res.data.user.has_completed_setup &&
          !hasCompletedSetup;

        app.globalData.isFirstLogin = isFirstLogin;
        wx.setStorageSync('isFirstLogin', isFirstLogin);

        console.log('登录成功，是否首次登录:', isFirstLogin,
          '后端返回is_new_user:', res.data.is_new_user,
          '后端返回has_profile:', res.data.user.has_profile,
          '后端返回has_completed_setup:', res.data.user.has_completed_setup,
          '本地存储has_completed_setup:', hasCompletedSetup);

        // 先停止加载状态
        that.setData({ isLoading: false });

        if (isFirstLogin) {
          // 首次登录，进入引导流程：个人信息编辑页面
          wx.navigateTo({
            url: '/pages/profile/edit?isFirstLogin=true',
            fail: function (err) {
              console.error('导航到个人信息页失败:', err);
              wx.showToast({
                title: '导航失败，请重试',
                icon: 'none'
              });
            }
          });
        } else {
          // 非首次登录，使用reLaunch方式跳转到首页，避免switchTab可能的问题
          wx.showToast({
            title: '登录成功',
            icon: 'success',
            duration: 1500
          });

          setTimeout(() => {
            wx.reLaunch({
              url: '/pages/index/index',
              fail: function (err) {
                console.error('跳转到首页失败:', err);
                // 如果reLaunch失败，尝试switchTab
                wx.switchTab({
                  url: '/pages/index/index',
                  fail: function (err2) {
                    console.error('通过switchTab跳转首页也失败:', err2);
                    wx.showToast({
                      title: '跳转失败，请手动进入首页',
                      icon: 'none'
                    });
                  }
                });
              }
            });
          }, 1500);
        }
      })
      .catch(err => {
        clearTimeout(loginTimeout); // 清除超时定时器
        console.error('登录失败:', err);
        wx.showToast({
          title: '登录失败: ' + (err.message || '未知错误'),
          icon: 'none'
        });
        that.setData({ isLoading: false });
      });
  },

  // 使用测试账号登录（仅在开发环境中使用）
  handleTestLogin() {
    this.setData({ isLoading: true });

    const app = getApp();
    var that = this;

    // 添加登录超时处理
    const loginTimeout = setTimeout(() => {
      wx.hideLoading();
      that.setData({ isLoading: false });
      wx.showToast({
        title: '登录请求超时，请重试',
        icon: 'none',
        duration: 2000
      });
    }, 15000); // 15秒超时

    // 使用API工具调用测试登录接口
    api.testLogin()
      .then(res => {
        clearTimeout(loginTimeout); // 清除超时定时器

        // 保存登录凭证
        wx.setStorageSync('token', res.data.access_token);
        wx.setStorageSync('userInfo', res.data.user);
        app.globalData.isLoggedIn = true;
        app.globalData.userInfo = res.data.user;

        // 读取已保存的首次登录完成标记
        const hasCompletedSetup = wx.getStorageSync('has_completed_setup');

        // 判断是否为首次登录，增加条件判断
        const isFirstLogin = (res.data.is_new_user || !res.data.user.has_profile) &&
          !res.data.user.has_completed_setup &&
          !hasCompletedSetup;

        app.globalData.isFirstLogin = isFirstLogin;
        wx.setStorageSync('isFirstLogin', isFirstLogin);

        console.log('测试登录成功，是否首次登录:', isFirstLogin,
          '后端返回is_new_user:', res.data.is_new_user,
          '后端返回has_profile:', res.data.user.has_profile,
          '后端返回has_completed_setup:', res.data.user.has_completed_setup,
          '本地存储has_completed_setup:', hasCompletedSetup);

        // 先停止加载状态
        that.setData({ isLoading: false });

        if (isFirstLogin) {
          // 首次登录，进入引导流程：个人信息编辑页面
          wx.navigateTo({
            url: '/pages/profile/edit?isFirstLogin=true',
            fail: function (err) {
              console.error('导航到个人信息页失败:', err);
              wx.showToast({
                title: '导航失败，请重试',
                icon: 'none'
              });
            }
          });
        } else {
          // 非首次登录，使用reLaunch方式跳转到首页，避免switchTab可能的问题
          wx.showToast({
            title: '登录成功',
            icon: 'success',
            duration: 1500
          });

          setTimeout(() => {
            wx.reLaunch({
              url: '/pages/index/index',
              fail: function (err) {
                console.error('跳转到首页失败:', err);
                // 如果reLaunch失败，尝试switchTab
                wx.switchTab({
                  url: '/pages/index/index',
                  fail: function (err2) {
                    console.error('通过switchTab跳转首页也失败:', err2);
                    wx.showToast({
                      title: '跳转失败，请手动进入首页',
                      icon: 'none'
                    });
                  }
                });
              }
            });
          }, 1500);
        }
      })
      .catch(err => {
        clearTimeout(loginTimeout); // 清除超时定时器
        console.error('测试登录失败:', err);
        wx.showToast({
          title: '测试登录失败: ' + (err.message || '未知错误'),
          icon: 'none'
        });
        that.setData({ isLoading: false });
      });
  }
}) 