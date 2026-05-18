// 导入API请求工具
const { api } = require('../../utils/request');

Page({
  data: {
    // 每日目标
    dailyDuration: 30, // 每日运动时长（分钟）
    dailyCalories: 300, // 每日消耗热量（千卡）
    dailySteps: 8000, // 每日步数

    // 每周目标
    weeklyFrequency: 4, // 每周运动次数

    // 健康目标
    targetWeight: '', // 目标体重（公斤）
    goalType: 'maintain', // 目标类型：减重(lose)、保持(maintain)、增重(gain)、增肌(muscle)

    // 喜好的运动类型
    exerciseTypes: [
      { id: 1, name: '步行', icon: 'exercise-walking.png', selected: true },
      { id: 2, name: '跑步', icon: 'exercise-running.png', selected: false },
      { id: 3, name: '游泳', icon: 'exercise-swimming.png', selected: false },
      { id: 4, name: '篮球', icon: 'exercise-basketball.png', selected: false },
      { id: 5, name: '足球', icon: 'exercise-football.png', selected: false },
      { id: 6, name: '骑行', icon: 'exercise-cycling.png', selected: false },
      { id: 7, name: '跳绳', icon: 'exercise-skip.png', selected: false },
      { id: 8, name: '羽毛球', icon: 'exercise-badminton.png', selected: false },
      { id: 9, name: '健身', icon: 'exercise-fitness.png', selected: false }
    ],

    // 保存按钮状态
    isSaving: false,

    // 首次登录标记
    isFirstLogin: false,
    showGuide: false
  },

  onLoad: function (options) {
    // 检查是否是首次登录
    const app = getApp();
    const isFirstLogin = options.isFirstLogin === 'true' || app.globalData.isFirstLogin || wx.getStorageSync('isFirstLogin') || false;

    this.setData({
      isFirstLogin: isFirstLogin,
      showGuide: isFirstLogin
    });

    console.log('目标设置页面加载, 是否首次登录:', isFirstLogin);

    // 如果是首次登录，显示引导提示
    if (this.data.showGuide) {
      wx.showToast({
        title: '请设置您的健康目标',
        icon: 'none',
        duration: 3000
      });
    }

    // 尝试加载已保存的用户目标
    this.loadUserGoals();
  },

  // 加载已保存的用户目标
  loadUserGoals: function () {
    const token = wx.getStorageSync('token');

    if (!token) {
      // 未登录用户先从本地缓存尝试获取
      wx.getStorage({
        key: 'userGoals',
        success: function (res) {
          if (res.data) {
            this.setData(res.data);
          }
        }.bind(this)
      });
      return;
    }

    // 已登录用户从服务器获取
    wx.showLoading({
      title: '加载目标设置',
    });

    // 使用API工具获取目标
    api.getGoals()
      .then(res => {
        if (res.code === 200 && res.data && res.data.goals) {
          const goals = res.data.goals;

          // 更新运动类型
          let exerciseTypes = this.data.exerciseTypes;
          if (goals.exerciseTypes && goals.exerciseTypes.length > 0) {
            exerciseTypes = goals.exerciseTypes;
          }

          this.setData({
            dailySteps: goals.dailySteps || 8000,
            dailyDuration: goals.dailyDuration || 30,
            dailyCalories: goals.dailyCalories || 300,
            weeklyFrequency: goals.weeklyFrequency || 4,
            targetWeight: goals.targetWeight || '',
            goalType: goals.goalType || 'maintain',
            exerciseTypes: exerciseTypes
          });
        }
      })
      .catch(err => {
        console.error('加载目标设置失败', err);
        // 失败时尝试从本地加载
        this.loadLocalGoals();
      })
      .finally(() => {
        wx.hideLoading();
      });
  },

  // 从本地加载目标设置
  loadLocalGoals: function () {
    var that = this;
    wx.getStorage({
      key: 'userGoals',
      success: function (res) {
        if (res.data) {
          that.setData(res.data);
        }
      }
    });
  },

  // 每日运动时长变化处理
  onDailyDurationChange: function (e) {
    this.setData({
      dailyDuration: parseInt(e.detail.value)
    });
  },

  // 每日消耗热量变化处理
  onDailyCaloriesChange: function (e) {
    this.setData({
      dailyCalories: parseInt(e.detail.value)
    });
  },

  // 每日步数变化处理
  onDailyStepsChange: function (e) {
    this.setData({
      dailySteps: parseInt(e.detail.value)
    });
  },

  // 每周运动次数选择
  selectFrequency: function (e) {
    const value = parseInt(e.currentTarget.dataset.value);
    this.setData({
      weeklyFrequency: value
    });
  },

  // 目标体重变化处理
  onTargetWeightChange: function (e) {
    this.setData({
      targetWeight: e.detail.value
    });
  },

  // 目标类型选择
  selectGoalType: function (e) {
    const type = e.currentTarget.dataset.type;
    this.setData({
      goalType: type
    });
  },

  // 切换运动类型选择
  toggleExerciseType: function (e) {
    const id = parseInt(e.currentTarget.dataset.id);
    var types = this.data.exerciseTypes.slice();

    // 找到并切换选中状态
    for (var i = 0; i < types.length; i++) {
      if (types[i].id === id) {
        types[i].selected = !types[i].selected;
        break;
      }
    }

    this.setData({
      exerciseTypes: types
    });
  },

  // 重置目标设置
  resetGoals: function () {
    var that = this;
    wx.showModal({
      title: '确认重置',
      content: '确定要重置所有目标设定吗？',
      success: function (res) {
        if (res.confirm) {
          // 默认值
          var defaultExerciseTypes = that.data.exerciseTypes.map(function (item) {
            return {
              id: item.id,
              name: item.name,
              icon: item.icon,
              selected: item.id === 1 // 默认只选中跑步
            };
          });

          var defaultData = {
            dailyDuration: 30,
            dailyCalories: 300,
            dailySteps: 8000,
            weeklyFrequency: 4,
            targetWeight: '',
            goalType: 'maintain',
            exerciseTypes: defaultExerciseTypes
          };

          that.setData(defaultData);

          wx.showToast({
            title: '已重置为默认值',
            icon: 'success',
            duration: 2000
          });
        }
      }
    });
  },

  // 保存目标设置
  saveGoals: function () {
    // 防止重复点击
    if (this.data.isSaving) {
      return;
    }

    // 验证数据
    if (this.data.targetWeight && isNaN(parseFloat(this.data.targetWeight))) {
      wx.showToast({
        title: '目标体重必须为数字',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 设置保存状态
    this.setData({
      isSaving: true
    });

    // 准备要保存的数据
    const goalData = {
      dailySteps: this.data.dailySteps,
      dailyDuration: this.data.dailyDuration,
      dailyCalories: this.data.dailyCalories,
      weeklyFrequency: this.data.weeklyFrequency,
      targetWeight: this.data.targetWeight || null,
      goalType: this.data.goalType,
      exerciseTypes: this.data.exerciseTypes.map(item => ({
        id: item.id,
        name: item.name,
        selected: item.selected
      }))
    };

    // 使用API工具保存目标
    api.setupGoals(goalData)
      .then(res => {
        if (res.code === 200) {
          // 保存到本地
          wx.setStorageSync('userGoals', {
            dailyDuration: this.data.dailyDuration,
            dailyCalories: this.data.dailyCalories,
            dailySteps: this.data.dailySteps,
            weeklyFrequency: this.data.weeklyFrequency,
            targetWeight: this.data.targetWeight,
            goalType: this.data.goalType,
            exerciseTypes: this.data.exerciseTypes
          });

          // 更新全局数据
          const app = getApp();
          if (app.globalData) {
            app.globalData.userGoals = goalData;
          }

          // 如果是首次登录，在保存成功后标记首次登录流程已完成
          if (this.data.isFirstLogin) {
            app.globalData.isFirstLogin = false;
            wx.removeStorageSync('isFirstLogin'); // 移除首次登录标记

            // 添加永久性标记，表示用户已完成首次登录设置
            wx.setStorageSync('has_completed_setup', true);

            // 记录日志
            console.log('用户已完成首次登录设置流程');

            // 显示完成引导的提示
            wx.showToast({
              title: '设置完成！开始您的健康旅程吧',
              icon: 'success',
              duration: 2000,
              success: () => {
                // 等待提示显示完成后再跳转
                setTimeout(() => {
                  // 首次登录完成后跳转到首页
                  wx.reLaunch({
                    url: '/pages/index/index',
                    fail: (err) => {
                      console.error('跳转失败：', err);
                      // 如果跳转失败，尝试返回上一页
                      wx.navigateBack({
                        delta: 1,
                        fail: (backErr) => {
                          console.error('返回失败：', backErr);
                          wx.showToast({
                            title: '跳转失败，请手动返回',
                            icon: 'none',
                            duration: 2000
                          });
                        }
                      });
                    }
                  });
                }, 2000);
              }
            });
          } else {
            // 非首次登录的常规保存提示
            wx.showToast({
              title: '保存成功',
              icon: 'success',
              duration: 2000,
              success: () => {
                // 等待提示显示完成后再跳转
                setTimeout(() => {
                  wx.navigateBack({
                    delta: 1,
                    fail: (err) => {
                      console.error('返回失败：', err);
                      wx.showToast({
                        title: '返回失败，请手动返回',
                        icon: 'none',
                        duration: 2000
                      });
                    }
                  });
                }, 2000);
              }
            });
          }
        } else {
          wx.showToast({
            title: res.message || '保存失败',
            icon: 'none',
            duration: 2000
          });
        }
      })
      .catch(err => {
        console.error('保存目标设置失败', err);
        wx.showToast({
          title: '保存失败，请重试',
          icon: 'none',
          duration: 2000
        });
      })
      .finally(() => {
        this.setData({
          isSaving: false
        });
      });
  }
}); 