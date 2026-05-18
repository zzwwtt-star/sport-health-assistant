// pages/exercise/record.js
const { api } = require('../../utils/request');

Page({
  data: {
    exerciseTypes: [],             // 运动类型列表
    selectedExerciseType: null,    // 选中的运动类型
    duration: 30,                  // 运动时长（分钟）
    calories: 0,                   // 消耗的卡路里
    exerciseDate: '',              // 运动日期
    startTime: '',                 // 开始时间
    endTime: '',                   // 结束时间
    notes: '',                     // 备注
    loading: true,                 // 加载状态
    todaySteps: 0,                 // 今日步数
    submitting: false              // 提交状态
  },

  onLoad() {
    console.log('记录运动页面加载');
    // 初始化日期和时间
    this.initDateAndTime();
    // 获取运动类型列表
    this.fetchExerciseTypes();
    // 获取今日步数
    this.fetchTodaySteps();
  },

  // 初始化日期和时间
  initDateAndTime() {
    const now = new Date();

    // 格式化日期：YYYY-MM-DD
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    const formattedDate = `${year}-${month}-${day}`;

    // 格式化时间：HH:MM
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const currentTime = `${hours}:${minutes}`;

    // 计算默认结束时间（当前时间+30分钟）
    const endTime = new Date(now.getTime() + 30 * 60000);
    const endHours = endTime.getHours().toString().padStart(2, '0');
    const endMinutes = endTime.getMinutes().toString().padStart(2, '0');
    const formattedEndTime = `${endHours}:${endMinutes}`;

    this.setData({
      exerciseDate: formattedDate,
      startTime: currentTime,
      endTime: formattedEndTime
    });
  },

  // 获取运动类型列表
  fetchExerciseTypes() {
    const app = getApp();
    const token = wx.getStorageSync('token');

    if (!token) {
      wx.navigateTo({
        url: '/pages/login/login'
      });
      return;
    }

    wx.showLoading({
      title: '加载数据中',
    });

    console.log('正在获取运动类型列表...');

    wx.request({
      url: `${app.globalData.baseUrl}/api/exercise/types`,
      method: 'GET',
      header: {
        'Authorization': 'Bearer ' + token
      },
      success: (res) => {
        console.log('获取运动类型响应:', res);
        if (res.statusCode === 200 && res.data && res.data.data) {
          console.log('获取到运动类型列表:', res.data.data);
          this.setData({
            exerciseTypes: res.data.data,
            loading: false
          });

          // 如果列表不为空，默认选择第一个
          if (res.data.data.length > 0) {
            this.setData({
              selectedExerciseType: res.data.data[0]
            });
            // 计算默认卡路里
            this.calculateCalories();
          } else {
            console.log('运动类型列表为空');
          }
        } else {
          console.error('获取运动类型响应格式错误:', res);
        }
      },
      fail: (err) => {
        console.error('获取运动类型失败', err);
        wx.showToast({
          title: '获取运动类型失败',
          icon: 'none'
        });
      },
      complete: () => {
        wx.hideLoading();
      }
    });
  },

  // 获取今日步数
  fetchTodaySteps() {
    // 验证登录状态
    const token = wx.getStorageSync('token');
    if (!token) return;

    console.log('正在获取今日步数...');

    // 使用api工具发起请求获取今日健康数据
    api.get('/exercise/steps/today')
      .then(res => {
        console.log('获取今日步数成功:', res);
        // 更新今日步数数据
        if (res && res.data) {
          this.setData({
            todaySteps: res.data.total_steps || 0
          });
          console.log('今日步数：', res.data.total_steps);
        } else {
          // 如果没有数据，设置默认值
          this.setData({
            todaySteps: 0
          });
        }
      })
      .catch(err => {
        console.error('获取今日步数失败', err);
        // 发生错误时设置默认值
        this.setData({
          todaySteps: 0
        });
      });
  },

  // 选择运动类型
  onExerciseTypeChange(e) {
    const index = e.detail.value;
    this.setData({
      selectedExerciseType: this.data.exerciseTypes[index]
    });

    // 更新卡路里计算
    this.calculateCalories();
  },

  // 输入时长变化
  onDurationChange(e) {
    const duration = parseInt(e.detail.value) || 0;
    this.setData({
      duration: duration
    });

    // 更新卡路里计算
    this.calculateCalories();

    // 更新结束时间
    this.updateEndTime();
  },

  // 日期选择器变化
  onDateChange(e) {
    this.setData({
      exerciseDate: e.detail.value
    });
  },

  // 开始时间选择器变化
  onStartTimeChange(e) {
    this.setData({
      startTime: e.detail.value
    });

    // 更新结束时间
    this.updateEndTime();
  },

  // 结束时间选择器变化
  onEndTimeChange(e) {
    this.setData({
      endTime: e.detail.value
    });

    // 计算时长
    this.calculateDuration();
  },

  // 备注输入变化
  onNotesInput(e) {
    this.setData({
      notes: e.detail.value
    });
  },

  // 更新结束时间
  updateEndTime() {
    const startTimeParts = this.data.startTime.split(':');
    const startHours = parseInt(startTimeParts[0]);
    const startMinutes = parseInt(startTimeParts[1]);

    // 创建开始时间的日期对象
    const startDate = new Date();
    startDate.setHours(startHours, startMinutes, 0);

    // 添加持续时间
    const endDate = new Date(startDate.getTime() + this.data.duration * 60000);

    // 格式化结束时间
    const endHours = endDate.getHours().toString().padStart(2, '0');
    const endMinutes = endDate.getMinutes().toString().padStart(2, '0');

    this.setData({
      endTime: `${endHours}:${endMinutes}`
    });
  },

  // 计算持续时间
  calculateDuration() {
    // 解析开始时间和结束时间
    const startTimeParts = this.data.startTime.split(':');
    const endTimeParts = this.data.endTime.split(':');

    const startHours = parseInt(startTimeParts[0]);
    const startMinutes = parseInt(startTimeParts[1]);
    const endHours = parseInt(endTimeParts[0]);
    const endMinutes = parseInt(endTimeParts[1]);

    // 创建日期对象以计算差异
    const startDate = new Date();
    startDate.setHours(startHours, startMinutes, 0);

    const endDate = new Date();
    endDate.setHours(endHours, endMinutes, 0);

    // 如果结束时间早于开始时间，假设是第二天
    if (endDate < startDate) {
      endDate.setDate(endDate.getDate() + 1);
    }

    // 计算分钟差异
    const diffMinutes = Math.round((endDate - startDate) / 60000);

    this.setData({
      duration: diffMinutes
    });

    // 更新卡路里计算
    this.calculateCalories();
  },

  // 计算卡路里
  calculateCalories() {
    if (!this.data.selectedExerciseType) return;

    // 根据运动类型的每小时卡路里和持续时间(分钟)计算总卡路里
    const caloriesPerHour = this.data.selectedExerciseType.calories_per_hour || 300;
    const totalCalories = Math.round(caloriesPerHour * (this.data.duration / 60));

    this.setData({
      calories: totalCalories
    });
  },

  // 提交记录
  submitRecord() {
    if (!this.data.selectedExerciseType) {
      wx.showToast({
        title: '请选择运动类型',
        icon: 'none'
      });
      return;
    }

    if (this.data.duration <= 0) {
      wx.showToast({
        title: '运动时长必须大于0',
        icon: 'none'
      });
      return;
    }

    // 避免重复提交
    if (this.data.submitting) return;

    this.setData({
      submitting: true
    });

    const app = getApp();
    const token = wx.getStorageSync('token');

    wx.showLoading({
      title: '提交记录中',
    });

    // 构建请求数据
    const recordData = {
      exercise_type_id: this.data.selectedExerciseType.id,
      date: this.data.exerciseDate,
      start_time: this.data.startTime,
      end_time: this.data.endTime,
      duration: this.data.duration,
      calories: this.data.calories,
      steps: this.data.todaySteps, // 添加步数
      notes: this.data.notes
    };

    wx.request({
      url: `${app.globalData.baseUrl}/api/exercise/record`,
      method: 'POST',
      header: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      data: recordData,
      success: (res) => {
        if (res.statusCode === 201 || res.statusCode === 200) {
          wx.showToast({
            title: '记录成功',
            icon: 'success'
          });

          // 延迟返回首页
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        } else {
          wx.showToast({
            title: res.data.message || '记录失败',
            icon: 'none'
          });
        }
      },
      fail: (err) => {
        console.error('提交运动记录失败', err);
        wx.showToast({
          title: '提交失败，请重试',
          icon: 'none'
        });
      },
      complete: () => {
        wx.hideLoading();
        this.setData({
          submitting: false
        });
      }
    });
  },

  // 导航到历史记录页面
  navigateToRecords() {
    wx.navigateTo({
      url: '/pages/exercise/history'
    });
  }
}) 