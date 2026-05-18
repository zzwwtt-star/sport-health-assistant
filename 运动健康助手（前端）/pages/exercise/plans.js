// pages/exercise/plans.js
// 引入API请求工具
const { api } = require('../../utils/request');

Page({

  /**
   * 页面的初始数据
   */
  data: {
    dateRange: [],           // 日期范围
    selectedDate: '',        // 选中的日期
    formattedDate: '',       // 格式化后的日期显示
    todayIndex: 0,           // 今天在dateRange中的索引
    selectedDateIndex: 0,    // 选中日期的索引
    loading: true,           // 加载状态
    generating: false,       // AI生成计划状态
    plans: [],               // 所有计划
    plansForSelectedDate: [], // 选中日期的计划
    // 运动类型图标映射
    exerciseIcons: {
      "跑步": "🏃‍♂️",
      "步行": "🚶‍♂️",
      "骑行": "🚴‍♂️",
      "游泳": "🏊‍♂️",
      "篮球": "🏀",
      "足球": "⚽",
      "羽毛球": "🏸",
      "健身": "💪",
      "瑜伽": "🧘‍♀️",
      "拉伸": "🤸‍♂️",
      "其他": "🎯",
      "健走": "🚶",
      "跳绳": "⭕"
    }
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function (options) {
    console.log('plans.js loaded', new Date().toISOString());
    this.initDateRange();

    // 确保已初始化全局打卡状态
    const app = getApp();
    if (!app.globalData.checkedPlans) {
      app.globalData.checkedPlans = {};
      // 尝试从本地存储中读取
      const savedCheckedPlans = wx.getStorageSync('checkedPlans');
      if (savedCheckedPlans) {
        try {
          app.globalData.checkedPlans = JSON.parse(savedCheckedPlans);
          console.log('计划页面从本地存储读取打卡状态');
        } catch (e) {
          console.error('解析打卡状态失败', e);
        }
      }
    }

    this.fetchPlans();
  },

  /**
   * 初始化日期范围（显示当前月的日期）
   */
  initDateRange: function () {
    const today = new Date();
    const dateRange = [];
    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];

    // 获取当前月的第一天和最后一天
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    // 生成当前月的所有日期
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const date = new Date(today.getFullYear(), today.getMonth(), i);
      const isToday = date.getDate() === today.getDate();

      dateRange.push({
        date: date,
        day: i,
        weekday: dayNames[date.getDay()],
        isToday: isToday,
        selected: isToday,
        formatted: `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`
      });

      if (isToday) {
        this.setData({
          todayIndex: i - 1,
          selectedDate: dateRange[i - 1].formatted,
          formattedDate: `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（周${dayNames[date.getDay()]}）`
        });
      }
    }

    this.setData({ dateRange });
  },

  /**
   * 选择日期
   */
  selectDate: function (e) {
    const index = e.currentTarget.dataset.index;
    const dateRange = this.data.dateRange.map((item, idx) => {
      return {
        ...item,
        selected: idx === index
      };
    });

    const selectedItem = dateRange[index];
    const selectedDate = selectedItem.date;
    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];

    this.setData({
      dateRange,
      selectedDate: selectedItem.formatted,
      formattedDate: `${selectedDate.getFullYear()}年${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日（周${dayNames[selectedDate.getDay()]}）`
    });

    this.filterPlansByDate();
  },

  /**
   * 获取所有计划
   */
  fetchPlans: function () {
    this.setData({ loading: true });
    console.log('开始获取所有计划...');

    // 添加时间戳参数，避免缓存问题
    const timestamp = new Date().getTime();

    // 调用后端API获取计划数据
    api.get('/plans', { t: timestamp, force_refresh: true })
      .then(res => {
        console.log('计划页获取计划响应:', res);

        if (res.code === 200) {
          // 确保有数据
          if (!res.data) {
            console.log('响应中没有data字段，设置空数组');
            this.setData({
              plans: [],
              plansForSelectedDate: [],
              loading: false
            });
            return;
          }

          // 尝试从不同的数据结构中获取计划数组
          let plansArray = [];

          // 结构1: res.data.plans 是数组
          if (res.data.plans && Array.isArray(res.data.plans)) {
            plansArray = res.data.plans;
            console.log('从res.data.plans获取计划数组，长度:', plansArray.length);
          }
          // 结构2: res.data 本身是数组
          else if (Array.isArray(res.data)) {
            plansArray = res.data;
            console.log('res.data本身是数组，长度:', plansArray.length);
          }
          // 结构3: res.data 中有其他可能的数组字段
          else {
            // 尝试常见的数组字段名
            const possibleArrayFields = ['plans', 'planList', 'items', 'list', 'records'];
            for (const field of possibleArrayFields) {
              if (res.data[field] && Array.isArray(res.data[field])) {
                plansArray = res.data[field];
                console.log(`从res.data.${field}获取计划数组，长度:`, plansArray.length);
                break;
              }
            }

            // 如果仍然找不到数组，检查res.data是否是对象数组
            if (plansArray.length === 0 && typeof res.data === 'object') {
              // 尝试将对象转为数组
              const values = Object.values(res.data);
              if (values.length > 0 && typeof values[0] === 'object') {
                plansArray = values;
                console.log('将res.data对象值转为数组，长度:', plansArray.length);
              }
            }
          }

          // 检查计划对象是否具有必要的属性
          plansArray = plansArray.filter(plan => {
            if (!plan || typeof plan !== 'object') {
              console.error('无效的计划对象:', plan);
              return false;
            }

            if (!plan.date) {
              console.error('计划缺少date属性:', plan);
              return false;
            }

            return true;
          });

          console.log('处理后的有效计划数组:', plansArray);

          // 获取全局状态
          const app = getApp();
          const checkedPlans = app.globalData.checkedPlans || {};

          // 打印每个计划的完成状态
          plansArray.forEach(plan => {
            console.log(`计划 ${plan.id} ${plan.exerciseType} 数据库完成状态:`,
              plan.is_completed || false);
            if (checkedPlans[plan.id]) {
              console.log(`计划 ${plan.id} 全局状态完成状态:`, checkedPlans[plan.id].completed);
            }
          });

          // 处理每个计划的completed字段，优先使用数据库状态
          const processedPlans = plansArray.map(plan => {
            // 首先检查数据库状态
            if (plan.is_completed !== undefined) {
              const updatedPlan = { ...plan, completed: plan.is_completed || false };
              // 更新全局状态
              if (plan.is_completed && !checkedPlans[plan.id]) {
                checkedPlans[plan.id] = {
                  completed: true,
                  completedAt: plan.completed_at || new Date().toISOString(),
                  updateTime: new Date().getTime()
                };
              }
              return updatedPlan;
            }

            // 其次检查全局状态
            if (checkedPlans[plan.id]) {
              return {
                ...plan,
                completed: checkedPlans[plan.id].completed,
                completedAt: checkedPlans[plan.id].completedAt
              };
            }

            // 最后使用原始状态
            return {
              ...plan,
              completed: plan.completed || false
            };
          });

          this.setData({
            plans: processedPlans,
            loading: false
          });

          // 筛选选中日期的计划
          this.filterPlansByDate();
        } else {
          console.error('API响应错误:', res.code, res.message);
          wx.showToast({
            title: '获取计划失败：' + res.message,
            icon: 'none'
          });
          this.setData({
            plans: [],
            plansForSelectedDate: [],
            loading: false
          });
        }
      })
      .catch(err => {
        console.error('获取计划失败:', err);
        wx.showToast({
          title: '获取计划失败，请重试',
          icon: 'none'
        });
        this.setData({
          plans: [],
          plansForSelectedDate: [],
          loading: false
        });
      });
  },

  /**
   * 筛选选中日期的计划
   */
  filterPlansByDate: function () {
    const selectedDate = this.data.selectedDate;
    // 从已处理的plans数组中筛选，保留completed属性
    const plansForSelectedDate = this.data.plans.filter(plan => plan.date === selectedDate);

    console.log('筛选后的计划数组:', plansForSelectedDate);
    console.log('筛选后的完成状态:', plansForSelectedDate.map(p => ({ id: p.id, completed: p.completed })));

    this.setData({
      plansForSelectedDate: plansForSelectedDate
    });
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady: function () {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function () {
    console.log('计划页面显示，重新获取最新数据');
    // 每次显示页面时重新获取数据，确保打卡状态同步
    this.fetchPlans();
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide: function () {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload: function () {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh: function () {
    this.fetchPlans();
    setTimeout(() => {
      wx.stopPullDownRefresh();
    }, 1000);
  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom: function () {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage: function () {

  },

  /**
   * 跳转到创建计划页面
   */
  navigateToCreatePlan: function () {
    wx.navigateTo({
      url: '/pages/exercise/plan-detail',
    });
  },

  /**
   * 删除当天所有计划
   */
  deleteAllPlans: function () {
    const that = this;
    const selectedDate = this.data.selectedDate;

    // 显示确认对话框
    wx.showModal({
      title: '删除所有计划',
      content: '确定要删除当天所有运动计划吗？此操作不可恢复。',
      confirmColor: '#ff4d4f',
      success: function (res) {
        if (res.confirm) {
          // 获取当天所有计划ID
          const planIds = that.data.plansForSelectedDate.map(plan => plan.id);

          if (planIds.length === 0) {
            wx.showToast({
              title: '没有计划可删除',
              icon: 'none'
            });
            return;
          }

          // 显示加载中
          wx.showLoading({
            title: '删除中...',
            mask: true
          });

          // 创建删除所有计划的Promise数组
          const deletePromises = planIds.map(id => {
            return api.delete(`/plans/${id}`);
          });

          // 执行所有删除请求
          Promise.all(deletePromises)
            .then(results => {
              wx.hideLoading();

              // 检查是否所有删除都成功
              const allSuccess = results.every(res => res.code === 200);

              if (allSuccess) {
                // 更新本地数据
                const updatedPlans = that.data.plans.filter(plan => plan.date !== selectedDate);

                that.setData({
                  plans: updatedPlans,
                  plansForSelectedDate: []
                });

                // 更新本地存储
                wx.setStorageSync('exercisePlans', updatedPlans);

                wx.showToast({
                  title: '已清空今日计划',
                  icon: 'success'
                });
              } else {
                wx.showToast({
                  title: '部分计划删除失败',
                  icon: 'none'
                });
              }
            })
            .catch(err => {
              wx.hideLoading();
              console.error('删除所有计划失败:', err);
              wx.showToast({
                title: '网络错误',
                icon: 'error'
              });
            });
        }
      }
    });
  },

  /**
   * 使用AI生成今日计划
   */
  generatePlans: function () {
    const that = this;
    // 获取选中日期的格式化字符串
    const selectedDate = this.data.selectedDate;

    console.log('正在生成计划，选中日期:', selectedDate);

    // 设置生成状态
    this.setData({
      generating: true
    });

    // 调用后端API生成计划
    api.post('/plans/generate', { date: selectedDate })
      .then(res => {
        console.log('生成计划API响应:', res);

        if (res.code === 200) {
          // 检查响应数据
          if (!res.data) {
            console.error('生成计划响应中没有data字段');
            wx.showToast({
              title: '生成计划失败，响应数据格式错误',
              icon: 'none'
            });
            return;
          }

          // 获取新生成的计划
          let newPlans = [];

          // 结构1: res.data 是数组
          if (Array.isArray(res.data)) {
            newPlans = res.data;
            console.log('新生成的计划是数组，长度:', newPlans.length);
          }
          // 结构2: res.data.plans 是数组
          else if (res.data.plans && Array.isArray(res.data.plans)) {
            newPlans = res.data.plans;
            console.log('从res.data.plans获取新计划，长度:', newPlans.length);
          }
          // 结构3: 其他可能的数组字段
          else if (typeof res.data === 'object') {
            // 尝试常见的数组字段名
            const possibleArrayFields = ['plans', 'items', 'list', 'generatedPlans'];
            for (const field of possibleArrayFields) {
              if (res.data[field] && Array.isArray(res.data[field])) {
                newPlans = res.data[field];
                console.log(`从res.data.${field}获取新计划，长度:`, newPlans.length);
                break;
              }
            }

            // 如果仍找不到数组，检查是否是单个计划对象
            if (newPlans.length === 0 && res.data.date) {
              console.log('响应似乎是单个计划对象，将其转为数组');
              newPlans = [res.data];
            }
          }

          // 验证新计划的有效性
          newPlans = newPlans.filter(plan => {
            if (!plan || typeof plan !== 'object') {
              console.error('无效的计划对象:', plan);
              return false;
            }

            if (!plan.date) {
              console.log('计划对象没有日期字段，添加当前选中日期');
              plan.date = selectedDate;
              return true;
            }

            return true;
          });

          console.log('处理后的有效新计划:', newPlans);

          if (newPlans.length === 0) {
            console.warn('没有获取到有效的新计划');
            wx.showToast({
              title: '未能生成有效计划',
              icon: 'none'
            });
            return;
          }

          // 添加新生成的计划到计划列表
          const allPlans = [...this.data.plans, ...newPlans];
          console.log('更新后的所有计划数量:', allPlans.length);

          // 过滤出当前日期的计划
          const plansForDate = allPlans.filter(plan => plan.date === selectedDate);
          console.log('当前日期的计划数量:', plansForDate.length);

          this.setData({
            plans: allPlans,
            plansForSelectedDate: plansForDate
          });

          // 保存到本地存储
          wx.setStorageSync('exercisePlans', allPlans);

          wx.showToast({
            title: '计划生成成功',
            icon: 'success'
          });
        } else {
          console.error('生成计划API返回错误:', res.code, res.message);
          wx.showToast({
            title: '生成失败: ' + (res.message || '未知错误'),
            icon: 'error'
          });
        }
      })
      .catch(err => {
        console.error('生成计划请求失败:', err);
        wx.showToast({
          title: '网络错误，请稍后重试',
          icon: 'error'
        });
      })
      .finally(() => {
        this.setData({
          generating: false
        });
      });
  },

  /**
   * 运动打卡功能
   */
  checkInExercise: function (e) {
    // 微信小程序事件对象没有stopPropagation方法
    if (e && e.preventDefault) {
      e.preventDefault(); // 阻止默认行为
    }

    const planId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;

    // 获取当前计划
    const plan = this.data.plansForSelectedDate[index];

    // 检查计划ID是否有效
    if (!planId) {
      wx.showToast({
        title: '计划ID无效',
        icon: 'none'
      });
      return;
    }

    // 显示加载中提示
    wx.showLoading({
      title: '处理中...',
      mask: true
    });

    // 切换完成状态
    const newStatus = !plan.completed;

    // 设置请求超时时间 - 15秒后自动关闭loading
    const loadingTimeout = setTimeout(() => {
      wx.hideLoading();
      wx.showToast({
        title: '请求超时，请重试',
        icon: 'none'
      });
    }, 15000);

    // 调用API更新状态
    api.checkInExercise({
      planId: planId,
      completed: newStatus,
      completedAt: newStatus ? new Date().toISOString() : null
    })
      .then(res => {
        clearTimeout(loadingTimeout); // 清除超时定时器

        if (res.code === 200) {
          // 更新本地数据 - 需要同时更新两个数组
          // 1. 更新选中日期的计划列表
          const plansForSelectedDate = [...this.data.plansForSelectedDate];
          plansForSelectedDate[index].completed = newStatus;

          // 2. 更新所有计划的列表
          const plans = [...this.data.plans];
          const planIndex = plans.findIndex(p => p.id === planId);
          if (planIndex !== -1) {
            plans[planIndex].completed = newStatus;
          }

          // 3. 更新全局状态
          const app = getApp();
          if (!app.globalData.checkedPlans) {
            app.globalData.checkedPlans = {};
          }
          app.globalData.checkedPlans[planId] = {
            completed: newStatus,
            completedAt: newStatus ? new Date().toISOString() : null,
            updateTime: new Date().getTime()
          };

          // 保存到本地存储，确保下次启动应用时能够恢复状态
          wx.setStorage({
            key: 'checkedPlans',
            data: JSON.stringify(app.globalData.checkedPlans),
            success: () => {
              console.log('打卡状态已保存到本地存储');
            }
          });

          console.log('计划页打卡成功，已更新全局状态:', planId, newStatus);

          this.setData({
            plansForSelectedDate,
            plans
          });

          // 显示成功提示
          wx.showToast({
            title: newStatus ? '打卡成功' : '已取消打卡',
            icon: 'success'
          });
        } else {
          throw new Error(res.message || '操作失败');
        }
      })
      .catch(err => {
        clearTimeout(loadingTimeout); // 清除超时定时器
        console.error('打卡操作失败:', err);

        // 特殊处理404错误
        if (err && err.code === 404) {
          wx.showToast({
            title: '计划不存在，请刷新页面',
            icon: 'none',
            duration: 2000
          });

          // 从本地数据中移除不存在的计划
          setTimeout(() => {
            // 1. 从当前日期的计划中移除
            const updatedDatePlans = this.data.plansForSelectedDate.filter(p => p.id !== planId);

            // 2. 从所有计划中移除
            const updatedAllPlans = this.data.plans.filter(p => p.id !== planId);

            this.setData({
              plansForSelectedDate: updatedDatePlans,
              plans: updatedAllPlans
            });
          }, 2000);
        }
        // 特殊处理超时错误
        else if (err && err.code === 408) {
          wx.showToast({
            title: '请求超时，请重试',
            icon: 'none'
          });
        }
        else {
          wx.showToast({
            title: '操作失败，请重试',
            icon: 'none'
          });
        }
      })
      .finally(() => {
        // 确保无论如何都关闭加载提示
        wx.hideLoading();
      });
  }
})