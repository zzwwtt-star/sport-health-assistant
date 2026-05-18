// 导入API请求工具
const { api } = require('../../utils/request');

Page({
  data: {
    userInfo: {
      username: '',
      gender: '男',
      age: 25,
      height: 170,
      weight: 60
    },
    genderOptions: ['男', '女'],
    genderIndex: 0,
    ageArray: Array.from({ length: 83 }, (_, i) => i + 18), // 18-100岁
    ageIndex: 7, // 默认25岁
    heightArray: Array.from({ length: 121 }, (_, i) => i + 130), // 130-250cm
    heightIndex: 40, // 默认170cm
    weightArray: Array.from({ length: 151 }, (_, i) => i + 30), // 30-180kg
    weightIndex: 30, // 默认60kg
    isSubmitting: false,
    isFirstLogin: false, // 添加首次登录标记
    showWelcomeGuide: false // 添加引导标记
  },

  onLoad(options) {
    // 检查是否是首次登录
    const app = getApp();
    this.setData({
      isFirstLogin: options.isFirstLogin === 'true' || app.globalData.isFirstLogin || wx.getStorageSync('isFirstLogin') || false,
      showWelcomeGuide: options.isFirstLogin === 'true' || app.globalData.isFirstLogin || wx.getStorageSync('isFirstLogin') || false
    });

    console.log('个人信息编辑页面加载, 是否首次登录:', this.data.isFirstLogin);

    // 如果是首次登录，显示欢迎引导
    if (this.data.showWelcomeGuide) {
      wx.showToast({
        title: '欢迎使用运动健康助手！请先完善您的个人信息',
        icon: 'none',
        duration: 3000
      });
    }

    // 尝试获取已有的用户信息
    const userInfo = app.globalData.userInfo || wx.getStorageSync('userInfo');

    if (userInfo) {
      // 如果有现有用户信息，则预先填充表单
      this.setData({
        'userInfo.username': userInfo.username || '',
        'userInfo.gender': userInfo.gender || '男',
        'userInfo.age': userInfo.age || 25,
        'userInfo.height': userInfo.height || 170,
        'userInfo.weight': userInfo.weight || 60,
        genderIndex: userInfo.gender === '女' ? 1 : 0,
        ageIndex: this.findIndexInArray(this.data.ageArray, userInfo.age || 25),
        heightIndex: this.findIndexInArray(this.data.heightArray, userInfo.height || 170),
        weightIndex: this.findIndexInArray(this.data.weightArray, userInfo.weight || 60)
      });
    }
  },

  // 在数组中查找值的索引，如果找不到则返回最接近的
  findIndexInArray(array, value) {
    const index = array.indexOf(value);
    if (index !== -1) return index;

    // 如果找不到精确匹配，找最接近的值
    for (let i = 0; i < array.length; i++) {
      if (array[i] > value) return Math.max(0, i - 1);
    }
    return array.length - 1;
  },

  // 用户名输入
  onUsernameInput(e) {
    this.setData({
      'userInfo.username': e.detail.value
    });
  },

  // 性别选择
  onGenderChange(e) {
    const index = e.detail.value;
    this.setData({
      genderIndex: index,
      'userInfo.gender': this.data.genderOptions[index]
    });
  },

  // 年龄选择
  onAgeChange(e) {
    const index = e.detail.value;
    this.setData({
      ageIndex: index,
      'userInfo.age': this.data.ageArray[index]
    });
  },

  // 身高选择
  onHeightChange(e) {
    const index = e.detail.value;
    this.setData({
      heightIndex: index,
      'userInfo.height': this.data.heightArray[index]
    });
  },

  // 体重选择
  onWeightChange(e) {
    const index = e.detail.value;
    this.setData({
      weightIndex: index,
      'userInfo.weight': this.data.weightArray[index]
    });
  },

  // 提交表单
  submitForm() {
    // 表单验证
    if (!this.data.userInfo.username) {
      wx.showToast({
        title: '请输入您的姓名',
        icon: 'none'
      });
      return;
    }

    this.setData({ isSubmitting: true });

    // 提交到服务器
    const app = getApp();

    // 使用API工具更新用户资料
    api.updateUserProfile(this.data.userInfo)
      .then(res => {
        if (res.code === 200) {
          // 更新本地存储的用户信息
          const userInfo = res.data.user;
          wx.setStorageSync('userInfo', userInfo);
          app.globalData.userInfo = userInfo;

          // 保存成功后，跳转到目标设置页面
          wx.showToast({
            title: '信息保存成功',
            icon: 'success',
            duration: 1500
          });

          // 判断是否为首次登录流程
          if (this.data.isFirstLogin) {
            // 延迟跳转，确保用户看到成功提示
            setTimeout(function () {
              wx.navigateTo({
                url: '/pages/goals/setup?isFirstLogin=true'
              });
            }, 1500);
          } else {
            // 非首次登录，返回上一页
            setTimeout(function () {
              wx.navigateBack({
                delta: 1
              });
            }, 1500);
          }
        }
      })
      .catch(err => {
        console.error('保存资料失败', err);
        wx.showToast({
          title: '保存失败: ' + (err.message || '请重试'),
          icon: 'none'
        });
      })
      .finally(() => {
        this.setData({ isSubmitting: false });
      });
  }
}); 