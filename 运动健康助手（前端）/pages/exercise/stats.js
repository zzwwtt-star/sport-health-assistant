import * as echarts from '../../components/ec-canvas/echarts';

// 初始化运动时长图表
function initDurationChart(canvas, width, height, dpr) {
  const chart = echarts.init(canvas, null, {
    width: width,
    height: height,
    devicePixelRatio: dpr
  });
  canvas.setChart(chart);

  const option = {
    color: ['#1aad19'],
    tooltip: {
      trigger: 'axis',
      formatter: '{b}: {c} 分钟',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      borderColor: '#eee',
      borderWidth: 1,
      textStyle: {
        color: '#333',
        fontSize: 12
      },
      padding: [5, 10]
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '13%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
      axisTick: {
        alignWithLabel: true
      },
      axisLine: {
        lineStyle: {
          color: '#999'
        }
      },
      axisLabel: {
        color: '#666',
        fontSize: 10
      }
    },
    yAxis: {
      type: 'value',
      name: '分钟',
      nameTextStyle: {
        color: '#666',
        fontSize: 10
      },
      axisLine: {
        show: false
      },
      axisTick: {
        show: false
      },
      axisLabel: {
        color: '#666',
        fontSize: 10
      },
      splitLine: {
        lineStyle: {
          color: '#eee'
        }
      }
    },
    series: [{
      name: '运动时长',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 5,
      showSymbol: false,
      lineStyle: {
        width: 3
      },
      data: [0, 0, 0, 0, 0, 0, 0],
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [{
            offset: 0, color: 'rgba(26, 173, 25, 0.3)'
          }, {
            offset: 1, color: 'rgba(26, 173, 25, 0.05)'
          }]
        }
      },
      emphasis: {
        itemStyle: {
          color: '#1aad19',
          borderColor: 'rgba(26, 173, 25, 0.3)',
          borderWidth: 8
        }
      }
    }]
  };

  chart.setOption(option);
  return chart;
}

// 初始化卡路里图表
function initCaloriesChart(canvas, width, height, dpr) {
  const chart = echarts.init(canvas, null, {
    width: width,
    height: height,
    devicePixelRatio: dpr
  });
  canvas.setChart(chart);

  const option = {
    color: ['#ff6b6b'],
    tooltip: {
      trigger: 'axis',
      formatter: '{b}: {c} 千卡',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      borderColor: '#eee',
      borderWidth: 1,
      textStyle: {
        color: '#333',
        fontSize: 12
      },
      padding: [5, 10]
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '13%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
      axisTick: {
        alignWithLabel: true
      },
      axisLine: {
        lineStyle: {
          color: '#999'
        }
      },
      axisLabel: {
        color: '#666',
        fontSize: 10
      }
    },
    yAxis: {
      type: 'value',
      name: '千卡',
      nameTextStyle: {
        color: '#666',
        fontSize: 10
      },
      axisLine: {
        show: false
      },
      axisTick: {
        show: false
      },
      axisLabel: {
        color: '#666',
        fontSize: 10
      },
      splitLine: {
        lineStyle: {
          color: '#eee'
        }
      }
    },
    series: [{
      name: '卡路里',
      type: 'bar',
      barWidth: '60%',
      data: [0, 0, 0, 0, 0, 0, 0],
      itemStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: '#ff6b6b' },
            { offset: 1, color: '#ff9f9f' }
          ]
        },
        borderRadius: [4, 4, 0, 0]
      },
      emphasis: {
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: '#ff5252' },
              { offset: 1, color: '#ff8484' }
            ]
          }
        }
      }
    }]
  };

  chart.setOption(option);
  return chart;
}

// 初始化运动类型分布图表
function initTypeChart(canvas, width, height, dpr) {
  const chart = echarts.init(canvas, null, {
    width: width,
    height: height,
    devicePixelRatio: dpr
  });
  canvas.setChart(chart);

  const option = {
    color: [
      '#1aad19', '#ff6b6b', '#4a90e2', '#ff9f43',
      '#0abde3', '#9b59b6', '#f1c40f', '#e74c3c',
      '#3498db', '#2ecc71'
    ],
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      borderColor: '#eee',
      borderWidth: 1,
      textStyle: {
        color: '#333',
        fontSize: 12
      },
      padding: [5, 10]
    },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center',
      itemWidth: 10,
      itemHeight: 10,
      textStyle: {
        fontSize: 10,
        color: '#666'
      },
      itemGap: 6,
      formatter: function (name) {
        return name.length > 6 ? name.slice(0, 6) + '...' : name;
      }
    },
    series: [{
      name: '运动类型',
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['35%', '50%'],
      avoidLabelOverlap: true,
      itemStyle: {
        borderRadius: 4,
        borderColor: '#fff',
        borderWidth: 2
      },
      label: {
        show: false
      },
      emphasis: {
        label: {
          show: false
        },
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: 'rgba(0, 0, 0, 0.2)'
        }
      },
      labelLine: {
        show: false
      },
      data: [
        { value: 0, name: '步行' },
        { value: 0, name: '跑步' },
        { value: 0, name: '骑行' },
        { value: 0, name: '健身' },
        { value: 0, name: '游泳' }
      ]
    }]
  };

  chart.setOption(option);
  return chart;
}

Page({
  data: {
    activeTimeRange: 'week',  // 当前激活的时间范围：day, week, month
    dateRange: '',            // 显示的日期范围
    loading: true,            // 加载状态
    hasData: true,  // 是否有数据
    chartReady: false,        // 图表组件是否准备好

    // 图表配置
    durationChartEc: {
      onInit: initDurationChart
    },
    caloriesChartEc: {
      onInit: initCaloriesChart
    },
    typeChartEc: {
      onInit: initTypeChart
    },

    // 统计数据
    statsSummary: {
      totalDuration: 0,       // 总运动时长（分钟）
      totalCalories: 0,       // 总消耗卡路里
      exerciseCount: 0,       // 运动次数
      durationProgress: 0,    // 运动时长目标完成率
      caloriesProgress: 0,    // 卡路里目标完成率
      currentDuration: 0,     // 当前运动时长（分钟）
      targetDuration: 0,      // 运动时长目标（分钟）
      currentCalories: 0,     // 当前消耗卡路里
      targetCalories: 0       // 卡路里目标（千卡）
    },

    // 图表数据
    chartData: {
      durationSeries: [],     // 运动时长数据
      caloriesSeries: [],     // 卡路里数据
      typeSeries: [],         // 运动类型分布数据
      xAxisLabels: []         // X轴标签（日期）
    },

    // 报告生成状态
    reportGenerating: false,   // 是否正在生成报告
    currentDate: new Date(),  // 当前选中的日期
    showDatePickerModal: false,
    datePickerYear: new Date().getFullYear(),
    datePickerMonth: new Date().getMonth() + 1,
    datePickerDay: new Date().getDate(),
    selectedShortcut: 'today'  // 默认选中"今天"
  },

  onLoad() {
    // 设置初始日期范围（本周）
    this.setInitialDateRange();

    // 获取统计数据
    this.fetchStatsData(this.data.activeTimeRange);
  },

  // 修改onReady方法，延迟初始化图表
  onReady() {
    // 设置chartReady为true，表示组件已经准备好
    // 增加更长的延迟，等待DOM完全渲染
    setTimeout(() => {
      this.setData({
        chartReady: true
      }, () => {
        console.log('图表组件已准备就绪');

        // 如果数据已加载完成（loading为false），则尝试初始化图表
        if (!this.data.loading && this.data.hasData) {
          // 再次延迟确保DOM完全渲染
          setTimeout(() => {
            this.initCharts();
          }, 500);
        }
      });
    }, 500);
  },

  // 设置初始日期范围
  setInitialDateRange() {
    const today = new Date();
    this.setData({
      currentDate: today
    });
    this.updateDateRangeDisplay(this.data.activeTimeRange);
  },

  // 切换时间范围
  switchTimeRange(e) {
    const range = e.currentTarget.dataset.range;

    if (range === this.data.activeTimeRange) return;

    this.setData({
      activeTimeRange: range,
      loading: true
    });

    // 更新日期范围显示
    this.updateDateRangeDisplay(range);

    // 获取对应时间范围的数据
    this.fetchStatsData(range);
  },

  // 更新日期范围显示
  updateDateRangeDisplay(range) {
    const date = this.data.currentDate;
    let dateRangeText = '';

    if (range === 'day') {
      dateRangeText = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
    } else if (range === 'week') {
      const weekStart = new Date(date);
      const day = date.getDay() || 7; // 转换周日的0为7
      weekStart.setDate(date.getDate() - day + 1); // 周一

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6); // 周日

      if (weekStart.getMonth() === weekEnd.getMonth()) {
        dateRangeText = `${weekStart.getFullYear()}年${weekStart.getMonth() + 1}月${weekStart.getDate()}-${weekEnd.getDate()}日`;
      } else {
        dateRangeText = `${weekStart.getFullYear()}年${weekStart.getMonth() + 1}月${weekStart.getDate()}日-${weekEnd.getMonth() + 1}月${weekEnd.getDate()}日`;
      }
    } else if (range === 'month') {
      dateRangeText = `${date.getFullYear()}年${date.getMonth() + 1}月`;
    }

    this.setData({
      dateRange: dateRangeText
    });
  },

  // 日期导航前后切换
  navigateDate(e) {
    const direction = e.currentTarget.dataset.direction;
    const currentDate = new Date(this.data.currentDate);
    const range = this.data.activeTimeRange;

    if (direction === 'prev') {
      if (range === 'day') {
        currentDate.setDate(currentDate.getDate() - 1);
      } else if (range === 'week') {
        currentDate.setDate(currentDate.getDate() - 7);
      } else if (range === 'month') {
        currentDate.setMonth(currentDate.getMonth() - 1);
      }
    } else if (direction === 'next') {
      const today = new Date();
      if (range === 'day') {
        currentDate.setDate(currentDate.getDate() + 1);
        if (currentDate > today) return; // 不能超过今天
      } else if (range === 'week') {
        currentDate.setDate(currentDate.getDate() + 7);
        if (currentDate > today) return; // 不能超过今天
      } else if (range === 'month') {
        currentDate.setMonth(currentDate.getMonth() + 1);
        if (currentDate > today) return; // 不能超过今天
      }
    }

    this.setData({
      currentDate,
      loading: true
    });

    this.updateDateRangeDisplay(range);
    this.fetchStatsData(range);
  },

  // 显示日期选择器
  showDatePicker() {
    // 根据当前范围类型显示不同的选择器
    const range = this.data.activeTimeRange;
    const currentDate = this.data.currentDate;

    if (range === 'day') {
      wx.showActionSheet({
        itemList: ['今天', '昨天', '选择日期'],
        success: (res) => {
          const today = new Date();
          let selectedDate;

          if (res.tapIndex === 0) {
            selectedDate = today;
          } else if (res.tapIndex === 1) {
            selectedDate = new Date(today);
            selectedDate.setDate(today.getDate() - 1);
          } else if (res.tapIndex === 2) {
            this.openCalendar();
            return;
          }

          this.setData({
            currentDate: selectedDate,
            loading: true
          });

          this.updateDateRangeDisplay(range);
          this.fetchStatsData(range);
        }
      });
    } else if (range === 'week') {
      wx.showActionSheet({
        itemList: ['本周', '上周', '选择周'],
        success: (res) => {
          const today = new Date();
          let selectedDate;

          if (res.tapIndex === 0) {
            selectedDate = today;
          } else if (res.tapIndex === 1) {
            selectedDate = new Date(today);
            selectedDate.setDate(today.getDate() - 7);
          } else if (res.tapIndex === 2) {
            this.openCalendar();
            return;
          }

          this.setData({
            currentDate: selectedDate,
            loading: true
          });

          this.updateDateRangeDisplay(range);
          this.fetchStatsData(range);
        }
      });
    } else if (range === 'month') {
      wx.showActionSheet({
        itemList: ['本月', '上个月', '选择月份'],
        success: (res) => {
          const today = new Date();
          let selectedDate;

          if (res.tapIndex === 0) {
            selectedDate = today;
          } else if (res.tapIndex === 1) {
            selectedDate = new Date(today);
            selectedDate.setMonth(today.getMonth() - 1);
          } else if (res.tapIndex === 2) {
            this.openCalendar();
            return;
          }

          this.setData({
            currentDate: selectedDate,
            loading: true
          });

          this.updateDateRangeDisplay(range);
          this.fetchStatsData(range);
        }
      });
    }
  },

  // 打开日历选择器
  openCalendar() {
    // 显示自定义日期选择器弹窗
    this.setData({
      showDatePickerModal: true,
      datePickerYear: this.data.currentDate.getFullYear(),
      datePickerMonth: this.data.currentDate.getMonth() + 1,
      datePickerDay: this.data.currentDate.getDate(),
      selectedShortcut: 'custom'  // 默认选中"选择日期"
    });
  },

  // 关闭日期选择器弹窗
  closeDatePicker() {
    this.setData({
      showDatePickerModal: false
    });
  },

  // 获取统计数据
  fetchStatsData(period) {
    const app = getApp();
    const token = wx.getStorageSync('token');
    const { api } = require('../../utils/request');

    wx.showLoading({
      title: '加载数据中',
    });

    // 构建请求参数
    const params = {
      period: period,
      date: this.formatDateForRequest(this.data.currentDate)
    };

    // 使用api工具类发起请求
    api.get('/exercise/stats', params)
      .then(res => {
        console.log('统计数据响应:', res);

        if (res.code === 200) {
          const responseData = res.data || {};

          // 若返回数据为空，设置hasData为false
          const hasData = responseData && Object.keys(responseData).length > 0;
          this.setData({
            hasData: hasData
          });

          if (hasData) {
            // 处理统计数据
            this.processStatsData(responseData, period);
          }
        } else {
          console.error('获取统计数据失败', res);
          wx.showToast({
            title: res.message || '获取数据失败',
            icon: 'none'
          });

          // 设置无数据状态
          this.setData({
            hasData: false,
            loading: false
          });
        }
      })
      .catch(err => {
        console.error('获取统计数据失败', err);
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none'
        });

        // 设置无数据状态
        this.setData({
          hasData: false,
          loading: false
        });
      })
      .finally(() => {
        wx.hideLoading();
        this.setData({
          loading: false
        });
      });
  },

  // 格式化日期参数
  formatDateForRequest(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  },

  // 处理统计数据
  processStatsData(data, period) {
    // 处理摘要数据
    const summary = data.summary || {};
    const goals = data.goals || {};

    // 计算目标完成率
    const durationProgress = goals.weekly_exercise_minutes
      ? Math.min(100, (summary.total_minutes / goals.weekly_exercise_minutes) * 100)
      : 0;

    const caloriesProgress = goals.daily_calories
      ? Math.min(100, (summary.total_calories / (goals.daily_calories * 7)) * 100)
      : 0;

    const stepsProgress = goals.daily_steps
      ? Math.min(100, (summary.total_steps / (goals.daily_steps * 7)) * 100)
      : 0;

    // 设置摘要数据
    this.setData({
      'statsSummary.totalDuration': summary.total_minutes || 0,
      'statsSummary.totalCalories': summary.total_calories || 0,
      'statsSummary.exerciseCount': summary.exercise_count || 0,
      'statsSummary.durationProgress': durationProgress,
      'statsSummary.caloriesProgress': caloriesProgress,
      'statsSummary.currentDuration': summary.total_minutes || 0,
      'statsSummary.targetDuration': goals.weekly_exercise_minutes || 0,
      'statsSummary.currentCalories': summary.total_calories || 0,
      'statsSummary.targetCalories': goals.daily_calories * 7 || 0
    });

    // 处理图表数据
    const chartData = data.chart_data || {};

    // 获取X轴标签
    let xLabels = [];
    switch (period) {
      case 'day':
        xLabels = ['早上', '上午', '中午', '下午', '晚上', '深夜'];
        break;
      case 'week':
        xLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
        break;
      case 'month':
        // 生成当月日期标签
        const now = new Date();
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        xLabels = Array.from({ length: daysInMonth }, (_, i) => `${i + 1}日`);
        break;
    }

    // 运动类型分布数据
    const typeDistribution = chartData.type_distribution || {};
    const typeSeries = Object.keys(typeDistribution).map(key => {
      return {
        name: key,
        value: typeDistribution[key]
      };
    });

    // 设置图表数据
    this.setData({
      'chartData.durationSeries': chartData.minutes || [],
      'chartData.caloriesSeries': chartData.calories || [],
      'chartData.typeSeries': typeSeries,
      'chartData.xAxisLabels': xLabels,
      hasData: Object.keys(data).length > 0
    }, () => {
      // 在数据更新完成后，如果图表组件已经准备好，则初始化图表
      if (this.data.chartReady) {
        console.log('数据已加载完成，准备初始化图表');
        // 增加延迟确保数据更新后DOM完全渲染
        setTimeout(() => {
          this.initCharts();
        }, 500);
      }
    });
  },

  // 优化initCharts方法，安全地初始化所有图表
  initCharts() {
    console.log('开始初始化图表...');
    // 增加延迟以确保组件已完全挂载
    setTimeout(() => {
      // 延迟依次初始化每个图表，避免同时初始化造成的资源竞争
      this.initDurationChart();
    }, 300);
  },

  // 拆分为三个单独的初始化方法，便于逐个初始化和单独调试
  initDurationChart() {
    try {
      console.log('正在初始化运动时长图表...');
      const durationChart = this.selectComponent('#durationChart');
      if (durationChart && durationChart.init) {
        durationChart.init((canvas, width, height, dpr) => {
          const chart = echarts.init(canvas, null, {
            width: width,
            height: height,
            devicePixelRatio: dpr
          });

          const option = this.getDurationChartOption();
          chart.setOption(option);

          // 图表初始化成功后，继续初始化下一个图表
          setTimeout(() => {
            this.initCaloriesChart();
          }, 300);

          return chart;
        });
      } else {
        console.error('运动时长图表组件不存在或没有init方法');
        // 如果当前图表初始化失败，仍然尝试初始化下一个图表
        setTimeout(() => {
          this.initCaloriesChart();
        }, 300);
      }
    } catch (e) {
      console.error('初始化运动时长图表失败:', e);
      // 出错时也尝试初始化下一个图表
      setTimeout(() => {
        this.initCaloriesChart();
      }, 300);
    }
  },

  initCaloriesChart() {
    try {
      console.log('正在初始化卡路里图表...');
      const caloriesChart = this.selectComponent('#caloriesChart');
      if (caloriesChart && caloriesChart.init) {
        caloriesChart.init((canvas, width, height, dpr) => {
          const chart = echarts.init(canvas, null, {
            width: width,
            height: height,
            devicePixelRatio: dpr
          });

          const option = this.getCaloriesChartOption();
          chart.setOption(option);

          // 图表初始化成功后，继续初始化下一个图表
          setTimeout(() => {
            this.initTypeChart();
          }, 300);

          return chart;
        });
      } else {
        console.error('卡路里图表组件不存在或没有init方法');
        // 如果当前图表初始化失败，仍然尝试初始化下一个图表
        setTimeout(() => {
          this.initTypeChart();
        }, 300);
      }
    } catch (e) {
      console.error('初始化卡路里图表失败:', e);
      // 出错时也尝试初始化下一个图表
      setTimeout(() => {
        this.initTypeChart();
      }, 300);
    }
  },

  initTypeChart() {
    try {
      console.log('正在初始化运动类型图表...');
      const typeChart = this.selectComponent('#typeChart');
      if (typeChart && typeChart.init) {
        typeChart.init((canvas, width, height, dpr) => {
          const chart = echarts.init(canvas, null, {
            width: width,
            height: height,
            devicePixelRatio: dpr
          });

          const option = this.getTypeChartOption();
          chart.setOption(option);

          console.log('所有图表初始化完成');
          return chart;
        });
      } else {
        console.error('运动类型图表组件不存在或没有init方法');
      }
    } catch (e) {
      console.error('初始化运动类型图表失败:', e);
    }
  },

  // 获取运动时长图表配置
  getDurationChartOption() {
    return {
      backgroundColor: 'transparent',
      color: ['#5470c6'],
      tooltip: {
        trigger: 'axis',
        formatter: '{b}: {c} 分钟'
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: this.data.chartData.xAxisLabels,
        axisLine: {
          lineStyle: {
            color: '#ccc'
          }
        },
        axisLabel: {
          color: '#666',
          fontSize: 10
        }
      },
      yAxis: {
        type: 'value',
        axisLine: {
          lineStyle: {
            color: '#ccc'
          }
        },
        axisLabel: {
          color: '#666',
          fontSize: 10
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(0,0,0,0.05)'
          }
        }
      },
      series: [{
        name: '运动时长',
        type: 'line',
        smooth: true,
        data: this.data.chartData.durationSeries,
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [{
              offset: 0, color: 'rgba(84,112,198,0.5)'
            }, {
              offset: 1, color: 'rgba(84,112,198,0.1)'
            }]
          }
        }
      }]
    };
  },

  // 获取卡路里图表配置
  getCaloriesChartOption() {
    return {
      backgroundColor: 'transparent',
      color: ['#f2734c'],
      tooltip: {
        trigger: 'axis',
        formatter: '{b}: {c} 千卡'
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        top: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: this.data.chartData.xAxisLabels,
        axisLine: {
          lineStyle: {
            color: '#ccc'
          }
        },
        axisLabel: {
          color: '#666',
          fontSize: 10
        }
      },
      yAxis: {
        type: 'value',
        axisLine: {
          lineStyle: {
            color: '#ccc'
          }
        },
        axisLabel: {
          color: '#666',
          fontSize: 10
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(0,0,0,0.05)'
          }
        }
      },
      series: [{
        name: '卡路里',
        type: 'line',
        smooth: true,
        data: this.data.chartData.caloriesSeries,
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [{
              offset: 0, color: 'rgba(242,115,76,0.5)'
            }, {
              offset: 1, color: 'rgba(242,115,76,0.1)'
            }]
          }
        }
      }]
    };
  },

  // 获取运动类型图表配置
  getTypeChartOption() {
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)'
      },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 10,
        top: 20,
        bottom: 20,
        textStyle: {
          color: '#666',
          fontSize: 10
        },
        data: this.data.chartData.typeSeries.map(item => item.name)
      },
      series: [{
        name: '运动类型',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['40%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 12,
            fontWeight: 'bold'
          }
        },
        labelLine: {
          show: false
        },
        data: this.data.chartData.typeSeries
      }]
    };
  },

  // 更新图表(修改为使用新initCharts方法，避免直接操作chart对象)
  updateCharts() {
    // 如果图表组件已准备好，则初始化图表
    if (this.data.chartReady) {
      this.initCharts();
    }
  },

  // 生成统计报告
  generateReport() {
    // 跳转到运动报告查看页面
    wx.navigateTo({
      url: '/pages/report/view'
    });
  },

  // 分享报告
  onShareAppMessage() {
    return {
      title: '我的运动健康报告',
      path: '/pages/exercise/stats',
      imageUrl: '/static/images/share-stats.png'
    };
  },

  // 页面相关事件处理函数--监听用户下拉动作
  onPullDownRefresh() {
    this.fetchStatsData(this.data.activeTimeRange);
    wx.stopPullDownRefresh();
  },

  // 选择日期快捷方式
  selectDateShortcut(e) {
    const shortcut = e.currentTarget.dataset.shortcut;
    const today = new Date();
    let selectedDate;

    if (shortcut === 'today') {
      selectedDate = today;

      this.setData({
        currentDate: selectedDate,
        datePickerYear: selectedDate.getFullYear(),
        datePickerMonth: selectedDate.getMonth() + 1,
        datePickerDay: selectedDate.getDate(),
        selectedShortcut: 'today'
      });

      // 如果不是选择自定义日期，直接关闭弹窗并重新加载数据
      this.confirmDateSelection();
    } else if (shortcut === 'yesterday') {
      selectedDate = new Date(today);
      selectedDate.setDate(today.getDate() - 1);

      this.setData({
        currentDate: selectedDate,
        datePickerYear: selectedDate.getFullYear(),
        datePickerMonth: selectedDate.getMonth() + 1,
        datePickerDay: selectedDate.getDate(),
        selectedShortcut: 'yesterday'
      });

      // 如果不是选择自定义日期，直接关闭弹窗并重新加载数据
      this.confirmDateSelection();
    } else if (shortcut === 'custom') {
      // 切换到自定义日期选择，不做其他操作
      this.setData({
        selectedShortcut: 'custom'
      });
    } else {
      return; // 不处理其他情况
    }
  },

  // 确认日期选择
  confirmDateSelection() {
    const { datePickerYear, datePickerMonth, datePickerDay } = this.data;
    const selectedDate = new Date(datePickerYear, datePickerMonth - 1, datePickerDay);

    this.setData({
      currentDate: selectedDate,
      showDatePickerModal: false,
      loading: true
    });

    this.updateDateRangeDisplay(this.data.activeTimeRange);
    this.fetchStatsData(this.data.activeTimeRange);
  },

  // 选择年份
  selectYear(e) {
    this.setData({
      datePickerYear: 2023 + parseInt(e.detail.value)
    });
  },

  // 选择月份
  selectMonth(e) {
    this.setData({
      datePickerMonth: parseInt(e.detail.value) + 1
    });
  },

  // 选择日期
  selectDay(e) {
    this.setData({
      datePickerDay: parseInt(e.detail.value) + 1
    });
  },

  // 日期选择器整体变化事件
  onDatePickerChange(e) {
    const values = e.detail.value;
    this.setData({
      datePickerYear: 2023 + values[0],
      datePickerMonth: values[1] + 1,
      datePickerDay: values[2] + 1
    });
  }
}) 