// pages/index/index.js
const { api, handleImageUrl } = require('../../utils/request');

Page({
  data: {
    userInfo: null,
    todayData: {
      date: '',
      weekday: '',
      steps: 0,
      calories: 0,
      stepGoal: 300,
      calorieGoal: 300,
      exerciseMinutes: 0
    },
    todayPlans: [],
    healthStats: {
      weekSteps: 0,
      weekCalories: 0,
      weekExerciseDays: 0,
      weekExerciseMinutes: 0
    },
    loading: true,
    weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    // 用于展示"今日步数"进度环
    stepCircle: {
      percent: 0,
      width: 8,
      size: 170,
      color: '#1aad19',
      backgroundColor: '#eee',
    },
    // 同步微信运动状态
    isSyncing: false,
    // 步数环动画相关
    currentPercent: 0,
    animationTimer: null
  },

  onLoad() {
    this.initData();

    // 先设置默认数据，但不绘制圆环
    this.setData({
      'stepCircle.percent': 0,
      currentPercent: 0,
      loading: true
    });

    // 尝试同步微信运动数据
    this.syncWeRunData();

    // 添加一个延迟调用，确保在页面完全加载后绘制步数环
    setTimeout(() => {
      if (this.data.stepCircle.percent > 0) {
        this.drawStepCircle(this.data.stepCircle.percent);
      }
    }, 1000);
  },

  onShow() {
    // 每次页面显示时更新数据
    console.log('首页显示，重新获取最新数据');
    this.fetchUserData();
    this.fetchWeeklyStats();
    this.fetchTodayPlans(); // 获取今日运动计划
  },

  // 下拉刷新处理函数
  onPullDownRefresh() {
    // 重新获取所有数据
    this.initData();
    // 同步微信运动数据
    this.syncWeRunData();
    // 同步完成后刷新界面
    this.fetchUserData();
    this.fetchWeeklyStats();
    // 完成后停止下拉刷新动画
    wx.stopPullDownRefresh();
  },

  // 同步微信运动数据
  syncWeRunData() {
    // 检查登录状态
    const token = wx.getStorageSync('token');
    if (!token) {
      wx.navigateTo({ url: '/pages/login/login' });
      return;
    }

    // 避免重复同步
    if (this.data.isSyncing) return;

    this.setData({ isSyncing: true });

    // 检查用户是否授权获取微信运动数据
    wx.getSetting({
      success: (res) => {
        // 检查是否有获取微信运动步数的权限
        if (!res.authSetting['scope.werun']) {
          // 请求用户授权
          wx.authorize({
            scope: 'scope.werun',
            success: () => {
              // 用户已授权，获取微信运动数据
              this.getWeRunData();
            },
            fail: (err) => {
              console.error('微信运动步数授权失败:', err);
              // 引导用户打开设置页面进行授权
              wx.showModal({
                title: '需要授权访问微信运动',
                content: '请允许小程序访问微信运动数据，以便同步您的运动记录',
                confirmText: '去授权',
                success: (modalRes) => {
                  if (modalRes.confirm) {
                    wx.openSetting({
                      success: (settingRes) => {
                        if (settingRes.authSetting['scope.werun']) {
                          // 用户在设置页面中授权了
                          this.getWeRunData();
                        }
                      }
                    });
                  }
                },
                complete: () => {
                  this.setData({ isSyncing: false });
                }
              });
            }
          });
        } else {
          // 已有权限，直接获取微信运动数据
          this.getWeRunData();
        }
      },
      fail: (err) => {
        console.error('获取微信设置失败:', err);
        this.setData({ isSyncing: false });
        wx.showToast({
          title: '获取设置失败，请重试',
          icon: 'none'
        });
      }
    });
  },

  // 获取微信运动数据
  getWeRunData() {
    wx.getWeRunData({
      success: (res) => {
        // 获取到加密的运动数据
        const encryptedData = res.encryptedData;
        const iv = res.iv;

        // 需要通过小程序登录获取code
        wx.login({
          success: (loginRes) => {
            const code = loginRes.code;

            // 发送到后端进行解密和存储
            this.sendWeRunDataToServer(encryptedData, iv, code);
          },
          fail: (err) => {
            console.error('微信登录失败:', err);
            this.setData({ isSyncing: false });
            wx.showToast({
              title: '微信登录失败，无法同步运动数据',
              icon: 'none'
            });
          }
        });
      },
      fail: (err) => {
        console.error('获取微信运动数据失败:', err);
        this.setData({ isSyncing: false });
        wx.showToast({
          title: '获取运动数据失败',
          icon: 'none'
        });
      }
    });
  },

  // 发送微信运动数据到服务器
  sendWeRunDataToServer(encryptedData, iv, code) {
    // 使用API工具发送请求
    api.post('/health/sync/werun', {
      encryptedData: encryptedData,
      iv: iv,
      code: code
    })
      .then(res => {
        console.log('微信运动数据同步成功:', res);
        // 显示成功提示
        wx.showToast({
          title: '数据同步成功',
          icon: 'success',
          duration: 2000
        });
        // 同步成功后刷新今日数据
        this.fetchUserData();
        // 更新最后同步时间
        wx.setStorageSync('lastSyncWeRunTime', new Date().toString());
        getApp().globalData.lastSyncTime = new Date();
      })
      .catch(err => {
        console.log('检查微信运动同步错误:', typeof err, err);

        // 检查特殊情况：成功信息在错误对象中
        let isActuallySuccess = false;

        if (err && typeof err === 'object') {
          // 直接检查消息
          if (err.message === "微信运动数据同步成功") {
            isActuallySuccess = true;
          }
          // 检查嵌套的data对象
          else if (err.data) {
            if (err.data.message === "微信运动数据同步成功" ||
              (err.data.data && err.data.data.days_synced)) {
              isActuallySuccess = true;
            }
          }
        }

        if (isActuallySuccess) {
          console.log('检测到实际是同步成功的情况:', err);
          // 处理成功情况
          wx.showToast({
            title: '数据同步成功',
            icon: 'success',
            duration: 2000
          });
          // 刷新今日数据
          this.fetchUserData();
          // 更新最后同步时间
          wx.setStorageSync('lastSyncWeRunTime', new Date().toString());
          getApp().globalData.lastSyncTime = new Date();
        } else {
          // 真正的错误情况
          console.error('微信运动数据同步失败:', err);
          wx.showToast({
            title: '同步失败，请稍后重试',
            icon: 'none'
          });
        }
      })
      .finally(() => {
        this.setData({ isSyncing: false });
      });
  },

  // 初始化页面数据
  initData() {
    const app = getApp();

    // 获取用户信息
    this.setData({
      userInfo: app.globalData.userInfo || wx.getStorageSync('userInfo') || {}
    });

    // 设置当前日期信息
    const now = new Date();
    const weekdayIndex = now.getDay();
    this.setData({
      'todayData.date': `${now.getMonth() + 1}月${now.getDate()}日`,
      'todayData.weekday': this.data.weekdays[weekdayIndex]
    });
  },

  // 绘制步数圆环
  drawStepCircle(animationPercent) {
    const ctx = wx.createCanvasContext('stepCircle');
    const data = this.data.stepCircle;

    // 使用动画百分比或当前百分比
    const percent = (animationPercent !== undefined ? animationPercent : this.data.stepCircle.percent) / 100;

    console.log('绘制步数圆环，百分比：', percent * 100, '%');

    // 圆心坐标
    const x = data.size / 2;
    const y = data.size / 2;
    // 半径(减去线宽的一半)
    const radius = data.size / 2 - data.width / 2;

    // 清除整个画布
    ctx.clearRect(0, 0, data.size, data.size);

    // 定义圆弧的起始和结束角度，只绘制部分圆弧
    // 从左侧开始(180度/π弧度)，到右上方结束(约-60度/约-π/3弧度)
    // 这将创建一个约240度的圆弧，留出右上角的缺口
    const arcStartAngle = Math.PI; // 180度，左侧
    const arcEndAngle = -Math.PI / 3; // -60度，右上方

    // 处理角度，确保arcEndAngle大于arcStartAngle（Canvas需要顺时针绘制）
    const normalizedEndAngle = arcEndAngle < arcStartAngle ? arcEndAngle + 2 * Math.PI : arcEndAngle;

    // 计算圆弧总长度（弧度）
    const totalArcLength = normalizedEndAngle - arcStartAngle;

    // 画背景圆弧（灰色）
    ctx.beginPath();
    ctx.arc(x, y, radius, arcStartAngle, normalizedEndAngle, false);
    ctx.setStrokeStyle(data.backgroundColor);
    ctx.setLineWidth(data.width);
    ctx.setLineCap('round'); // 使圆弧两端是圆形的
    ctx.stroke();

    // 如果有进度，则绘制进度圆弧（绿色）
    if (percent > 0) {
      // 计算进度对应的结束角度
      const progressEndAngle = arcStartAngle + totalArcLength * percent;

      // 创建渐变色 - 从左到右的渐变
      const grd = ctx.createLinearGradient(0, y, data.size, y);
      grd.addColorStop(0, '#43e97b'); // 左侧颜色（较浅）
      grd.addColorStop(1, '#1aad19'); // 右侧颜色（较深）

      // 画进度圆弧
      ctx.beginPath();
      ctx.arc(x, y, radius, arcStartAngle, progressEndAngle, false);
      ctx.setStrokeStyle(grd);
      ctx.setLineWidth(data.width);
      ctx.setLineCap('round'); // 使圆弧两端是圆形的
      ctx.stroke();

      // 如果进度不是100%，绘制终点小圆点
      if (percent < 0.997) { // 使用0.997而不是1，避免浮点精度问题
        // 计算终点坐标
        const dotX = x + radius * Math.cos(progressEndAngle);
        const dotY = y + radius * Math.sin(progressEndAngle);

        // 画小圆点
        ctx.beginPath();
        ctx.arc(dotX, dotY, data.width / 2, 0, 2 * Math.PI);
        ctx.setFillStyle('#1aad19');
        ctx.fill();
      }
    }

    // 确保绘制生效
    ctx.draw(false);
  },

  // 更新步数圆环的动画效果
  animateStepCircle(targetPercent, duration = 1000) {
    // 清除可能存在的定时器
    if (this.animationTimer) {
      clearInterval(this.animationTimer);
      this.animationTimer = null;
    }

    // 如果没有目标百分比，直接绘制当前百分比
    if (targetPercent === undefined || targetPercent === null) {
      this.drawStepCircle(this.data.stepCircle.percent);
      return;
    }

    // 当前百分比
    const startPercent = this.data.currentPercent || 0;
    // 总帧数
    const frames = Math.ceil(duration / 16); // 约60fps
    // 当前帧
    let currentFrame = 0;

    // 动画函数
    const animate = () => {
      currentFrame++;

      // 使用缓动函数使动画更自然
      const progress = currentFrame / frames;
      const easedProgress = this.easeOutQuad(progress);

      // 计算当前帧的百分比
      const currentPercent = startPercent + (targetPercent - startPercent) * easedProgress;

      // 绘制当前帧
      this.drawStepCircle(currentPercent);

      // 如果动画未完成，继续下一帧
      if (currentFrame < frames) {
        this.animationTimer = setTimeout(animate, 16);
      } else {
        // 动画完成，设置最终百分比
        this.setData({ currentPercent: targetPercent });
      }
    };

    // 启动动画
    animate();
  },

  // 缓动函数，使动画更自然
  easeOutQuad(t) {
    return t * (2 - t);
  },

  // 图片加载错误处理
  onImageError(e) {
    console.error('图片加载错误', e);
    console.log('出错图片路径:', this.data.userInfo ? this.data.userInfo.avatar : '无头像');

    // 设置为本地默认头像
    const defaultAvatar = '/static/images/default-avatar.png';

    // 更新UI
    this.setData({
      'userInfo.avatar': defaultAvatar
    });

    // 更新全局和存储
    const userInfo = getApp().globalData.userInfo || {};
    userInfo.avatar = defaultAvatar;
    getApp().globalData.userInfo = userInfo;
    wx.setStorageSync('userInfo', userInfo);
  },

  // 获取用户今日运动数据
  fetchUserData() {
    // 验证登录状态
    const token = wx.getStorageSync('token');
    if (!token) {
      wx.navigateTo({ url: '/pages/login/login' });
      return;
    }

    wx.showLoading({ title: '加载数据中' });

    // 先获取用户目标
    api.getGoals().then(goalRes => {
      // 如果获取到目标数据，更新本地目标
      if (goalRes.code === 200 && goalRes.data && goalRes.data.goals) {
        const goals = goalRes.data.goals;
        // 确保目标步数有合理的默认值
        const stepGoal = goals.dailySteps || 300;
        this.setData({
          'todayData.stepGoal': stepGoal,
          'todayData.calorieGoal': goals.dailyCalories || 300
        });
      }

      // 获取今日数据
      return api.get('/health/today');
    })
      .then(res => {
        // 更新今日数据
        const steps = res.data.total_steps || 0;
        const stepGoal = this.data.todayData.stepGoal;

        this.setData({
          'todayData.steps': steps,
          'todayData.calories': res.data.total_calories || 0,
          'todayData.exerciseMinutes': res.data.total_exercise_minutes || 0,
          loading: false
        });

        // 计算步数完成百分比，确保分子分母都是数字并且分母不为0
        const stepPercent = stepGoal > 0 ? Math.min(100, Math.round((steps / stepGoal) * 100)) : 0;

        console.log('步数：', steps, '目标：', stepGoal, '完成百分比：', stepPercent);

        // 更新步数圆环数据
        this.setData({
          'stepCircle.percent': stepPercent,
          currentPercent: stepPercent
        }, () => {
          // 完全禁用动画，直接一次性绘制最终状态，避免多次绘制
          setTimeout(() => {
            this.drawStepCircle(stepPercent);
            // 不再使用动画过渡
            // this.animateStepCircle(stepPercent, 800);
          }, 100);
        });

        // 确保用户头像路径正确
        const app = getApp();
        const userInfo = app.globalData.userInfo || wx.getStorageSync('userInfo') || {};
        if (userInfo) {
          // 获取原始头像路径
          const originalAvatar = userInfo.avatar || '';
          console.log('原始头像路径:', originalAvatar);

          // 处理头像路径
          const processedAvatar = handleImageUrl(originalAvatar);
          console.log('处理后头像路径:', processedAvatar);

          // 只有当处理后的路径与原始路径不同时才更新
          if (processedAvatar !== originalAvatar) {
            userInfo.avatar = processedAvatar;

            // 更新全局数据和本地存储
            app.globalData.userInfo = userInfo;
            wx.setStorageSync('userInfo', userInfo);
          }

          // 更新页面数据
          this.setData({ userInfo });
        }
      })
      .catch(err => {
        console.error('获取今日数据失败', err);
        wx.showToast({
          title: '获取数据失败，请稍后重试',
          icon: 'none',
          duration: 2000
        });
      })
      .finally(() => {
        wx.hideLoading();
      });
  },

  // 获取每周健康统计
  fetchWeeklyStats() {
    // 验证登录状态
    const token = wx.getStorageSync('token');
    if (!token) return;

    // 使用api工具发起请求
    api.get('/health/weekly')
      .then(res => {
        // 处理数据 - 后端返回的格式是 {code, message, data} 格式
        const weekData = res.data;

        // 计算本周日期范围
        const today = new Date();
        const weekday = today.getDay() || 7; // 转换周日的0为7
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - weekday + 1); // 周一

        const weekStartStr = `${weekStart.getMonth() + 1}月${weekStart.getDate()}日`;
        const todayStr = `${today.getMonth() + 1}月${today.getDate()}日`;

        const weekRangeStr = weekStartStr === todayStr
          ? weekStartStr
          : `${weekStartStr}-${todayStr}`;

        // 计算各项统计数据
        // 计算本周锻炼天数
        const exerciseDays = weekData.filter(day => day.total_exercise_minutes > 0).length;

        // 计算总步数、总卡路里和总运动时间
        const totalSteps = weekData.reduce((sum, day) => sum + day.total_steps, 0);
        const totalCalories = weekData.reduce((sum, day) => sum + day.total_calories, 0);
        const totalMinutes = weekData.reduce((sum, day) => sum + day.total_exercise_minutes, 0);

        this.setData({
          'healthStats.weekSteps': totalSteps,
          'healthStats.weekCalories': totalCalories,
          'healthStats.weekExerciseDays': exerciseDays,
          'healthStats.weekExerciseMinutes': totalMinutes,
          'healthStats.weekRange': weekRangeStr
        });
      })
      .catch(err => {
        console.error('获取周数据失败', err);
      });
  },

  // 点击记录运动
  navigateToRecordExercise() {
    wx.navigateTo({
      url: '/pages/exercise/record'
    });
  },

  // 点击查看计划
  navigateToPlans() {
    wx.navigateTo({
      url: '/pages/exercise/plans'
    });
  },

  // 点击查看统计
  navigateToStats() {
    wx.navigateTo({
      url: '/pages/exercise/stats'
    });
  },

  // 点击设定目标
  navigateToGoals() {
    wx.navigateTo({
      url: '/pages/goals/setup'
    });
  },

  // 点击头像，导航到个人信息页面
  navigateToMyInfo() {
    wx.navigateTo({
      url: '/pages/profile/myinfo/myinfo'
    });
  },

  // 运动打卡功能
  checkInExercise(e) {
    // 微信小程序事件对象没有stopPropagation方法
    if (e && e.preventDefault) {
      e.preventDefault(); // 阻止默认行为
    }

    const planId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;

    // 获取当前计划
    const plan = this.data.todayPlans[index];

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
          // 更新本地数据
          const todayPlans = [...this.data.todayPlans];
          todayPlans[index].completed = newStatus;

          this.setData({
            todayPlans: todayPlans
          });

          // 更新全局状态，确保其他页面也能获取到最新数据
          // 将打卡状态保存到全局变量中，供其他页面使用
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

          console.log('打卡成功，已更新全局状态:', planId, newStatus);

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
            const updatedPlans = this.data.todayPlans.filter(p => p.id !== planId);
            this.setData({
              todayPlans: updatedPlans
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
  },

  // 获取今日运动计划
  fetchTodayPlans() {
    // 验证登录状态
    const token = wx.getStorageSync('token');
    if (!token) return;

    // 获取今天的日期字符串 YYYY-MM-DD
    const today = new Date();
    const dateStr = today.getFullYear() + '-' +
      String(today.getMonth() + 1).padStart(2, '0') + '-' +
      String(today.getDate()).padStart(2, '0');

    console.log('获取今日计划，日期:', dateStr);

    // 添加时间戳参数，避免缓存问题
    const timestamp = new Date().getTime();

    // 先获取全局的打卡状态，用于保存当前的打卡状态
    const app = getApp();
    const checkedPlans = app.globalData.checkedPlans || {};

    // 使用API获取计划列表
    api.get('/plans', { t: timestamp, force_refresh: true })
      .then(res => {
        console.log('首页获取计划响应:', res);

        if (res.code === 200) {
          // 确保有数据
          if (!res.data) {
            console.log('响应中没有data字段，设置空数组');
            this.setData({ todayPlans: [] });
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

          console.log('获取到的计划数组:', plansArray);

          // 先保存当前打卡状态，防止现有打卡状态被清除
          if (this.data.todayPlans && this.data.todayPlans.length > 0) {
            this.data.todayPlans.forEach(plan => {
              if (plan.completed && plan.id) {
                if (!checkedPlans[plan.id]) {
                  // 如果全局状态中没有，但本地有，则更新全局状态
                  checkedPlans[plan.id] = {
                    completed: true,
                    completedAt: plan.completedAt || new Date().toISOString(),
                    updateTime: new Date().getTime()
                  };
                  console.log(`从本地状态更新全局打卡状态：${plan.id}`);
                }
              }
            });
          }

          // 过滤出今天的计划
          const todayPlans = plansArray.filter(plan => {
            // 检查计划对象是否有效
            if (!plan || typeof plan !== 'object') {
              console.error('无效的计划对象:', plan);
              return false;
            }

            // 检查计划是否有日期
            if (!plan.date) {
              console.error('计划对象没有日期属性:', plan);
              return false;
            }

            console.log(`比较计划日期 [${plan.date}] 与今日 [${dateStr}]:`, plan.date === dateStr);
            return plan.date === dateStr;
          });

          console.log('今日计划筛选结果:', todayPlans);

          // 打印计划的完成状态，以便调试
          todayPlans.forEach(plan => {
            console.log(`计划 ${plan.id} ${plan.exerciseType} 完成状态:`,
              plan.is_completed || plan.completed ? '已完成' : '未完成');
          });

          // 首先优先使用数据库中的状态，如果没有则使用全局状态
          const updatedPlans = todayPlans.map(plan => {
            // 首先检查数据库状态
            if (plan.is_completed !== undefined) {
              console.log(`使用数据库状态：计划 ${plan.id} 完成状态为 ${plan.is_completed}`);
              return {
                ...plan,
                completed: plan.is_completed || false
              };
            }

            // 其次检查全局状态
            if (checkedPlans[plan.id]) {
              console.log(`使用全局状态：计划 ${plan.id} 完成状态为 ${checkedPlans[plan.id].completed}`);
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

          console.log('首页最终显示的计划数据:', updatedPlans);

          // 更新页面数据
          this.setData({
            todayPlans: updatedPlans || []
          });
        } else {
          // 响应成功但没有数据时设置空数组
          console.error('API响应错误码:', res.code, res.message);
          this.setData({
            todayPlans: []
          });
        }
      })
      .catch(err => {
        console.error('获取今日计划失败:', err);
        // 出错时也设置空数组，防止页面显示异常
        this.setData({
          todayPlans: []
        });
      });
  }
});
