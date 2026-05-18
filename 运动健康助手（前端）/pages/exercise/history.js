const { api } = require('../../utils/request');

Page({
  data: {
    records: [],            // 运动记录列表
    loading: true,          // 加载状态
    loadingMore: false,     // 加载更多状态
    currentPage: 1,         // 当前页码
    pageSize: 10,           // 每页记录数
    hasMore: true,          // 是否有更多数据
    totalCount: 0,          // 总记录数
    refreshing: false       // 下拉刷新状态
  },

  // 页面加载
  onLoad: function () {
    this.loadRecords();
  },

  // 页面显示
  onShow: function () {
    // 如果已经显示过页面（如回退操作），刷新数据
    if (!this.data.loading && this.data.records.length > 0) {
      this.refreshRecords();
    }
  },

  // 下拉刷新
  onPullDownRefresh: function () {
    this.refreshRecords();
  },

  // 刷新记录
  refreshRecords: function () {
    this.setData({
      currentPage: 1,
      hasMore: true,
      records: [],
      refreshing: true
    });

    this.loadRecords().finally(() => {
      // 停止下拉刷新动画
      wx.stopPullDownRefresh();
      this.setData({ refreshing: false });
    });
  },

  // 上拉加载更多
  onReachBottom: function () {
    if (this.data.hasMore && !this.data.loadingMore && !this.data.loading) {
      this.loadMoreRecords();
    }
  },

  // 加载更多记录
  loadMoreRecords: function () {
    if (!this.data.hasMore) return;

    // 页码加1
    this.setData({
      loadingMore: true,
      currentPage: this.data.currentPage + 1
    });

    // 加载下一页
    this.loadRecords();
  },

  // 加载运动记录
  loadRecords: function () {
    const { currentPage, pageSize, records, refreshing } = this.data;

    // 显示加载状态
    if (currentPage === 1 && !refreshing) {
      this.setData({ loading: true });
    }

    // 构建请求参数
    const params = {
      limit: pageSize * currentPage  // 获取所需数量的记录
    };

    // 请求API获取记录
    return new Promise((resolve, reject) => {
      api.getExerciseRecords(params)
        .then(res => {
          if (res && res.data) {
            // 直接使用API返回的分组数据
            const formattedRecords = this.formatRecordsFromApi(res.data);

            this.setData({
              records: formattedRecords,
              totalCount: this.countTotalRecords(formattedRecords),
              hasMore: formattedRecords.length > 0 && this.countTotalRecords(formattedRecords) >= pageSize * currentPage,
              loading: false,
              loadingMore: false
            });

            resolve(res);
          } else {
            throw new Error('无效的响应数据');
          }
        })
        .catch(err => {
          console.error('获取运动记录失败', err);

          if (currentPage === 1) {
            // 第一页加载失败，直接使用模拟数据
            this.setData({
              loading: false,
              loadingMore: false
            });

            // 使用模拟数据显示
            if (records.length === 0) {
              this.useMockData();
            }
          } else {
            // 加载更多失败，恢复页码
            this.setData({
              currentPage: this.data.currentPage - 1,
              loadingMore: false
            });

            wx.showToast({
              title: '加载更多记录失败',
              icon: 'none'
            });
          }

          reject(err);
        });
    });
  },

  // 从API响应格式化记录数据
  formatRecordsFromApi: function (apiData) {
    if (!apiData || apiData.length === 0) return [];

    // API数据已经按日期分组
    const formattedGroups = apiData.map(group => {
      // 日期标签：使用API返回的显示日期
      const dateLabel = group.display_date;

      // 格式化记录
      const formattedRecords = group.records.map(record => {
        // 根据运动类型名称匹配正确的图标路径
        let iconPath = record.exercise_type.icon;

        // 如果后端返回的图标路径不正确或不在static/images目录下，则使用本地映射
        if (!iconPath || !iconPath.includes('/static/images/exercise-')) {
          switch (record.exercise_type.name) {
            case '步行':
              iconPath = '/static/images/exercise-walking.png';
              break;
            case '跑步':
              iconPath = '/static/images/exercise-running.png';
              break;
            case '游泳':
              iconPath = '/static/images/exercise-swimming.png';
              break;
            case '篮球':
              iconPath = '/static/images/exercise-basketball.png';
              break;
            case '足球':
              iconPath = '/static/images/exercise-football.png';
              break;
            case '骑行':
              iconPath = '/static/images/exercise-cycling.png';
              break;
            case '跳绳':
              iconPath = '/static/images/exercise-skip.png';
              break;
            case '羽毛球':
              iconPath = '/static/images/exercise-badminton.png';
              break;
            case '健身':
              iconPath = '/static/images/exercise-fitness.png';
              break;
            default:
              iconPath = '/static/images/default-avatar.png';
          }
        }

        return {
          id: record.id,
          exercise_type_id: record.exercise_type.id,
          exercise_type_name: record.exercise_type.name,
          exercise_type_icon: iconPath,
          timeRange: `${record.start_time} - ${record.end_time}`,
          duration: record.duration,
          calories: record.calories,
          steps: record.steps,
          distance: record.distance,
          notes: record.notes
        };
      });

      return {
        date: group.date,
        dateLabel: dateLabel,
        records: formattedRecords
      };
    });

    return formattedGroups;
  },

  // 计算记录总数
  countTotalRecords: function (groups) {
    let total = 0;
    groups.forEach(group => {
      total += group.records.length;
    });
    return total;
  },

  // 使用模拟数据
  useMockData: function () {
    const mockData = [
      {
        id: 1,
        exercise_type_id: 1,
        exercise_type_name: '步行',
        date: '2025-04-04',
        start_time: '08:53',
        end_time: '09:23',
        duration: 30,
        calories: 150,
        steps: 3500,
        distance: 2.5,
        notes: '晨间散步，空气清新'
      },
      {
        id: 2,
        exercise_type_id: 2,
        exercise_type_name: '跑步',
        date: '2025-04-03',
        start_time: '18:30',
        end_time: '19:00',
        duration: 30,
        calories: 250,
        steps: 5000,
        distance: 3.8,
        notes: '傍晚跑步锻炼'
      },
      {
        id: 3,
        exercise_type_id: 3,
        exercise_type_name: '骑行',
        date: '2025-04-02',
        start_time: '15:00',
        end_time: '15:45',
        duration: 45,
        calories: 300,
        steps: 0,
        distance: 12.5,
        notes: '周末骑行活动'
      },
      {
        id: 4,
        exercise_type_id: 4,
        exercise_type_name: '游泳',
        date: '2025-04-01',
        start_time: '19:30',
        end_time: '20:15',
        duration: 45,
        calories: 400,
        steps: 0,
        distance: 1.2,
        notes: '游泳练习自由泳'
      },
      {
        id: 5,
        exercise_type_id: 5,
        exercise_type_name: '健身',
        date: '2025-03-30',
        start_time: '17:00',
        end_time: '18:00',
        duration: 60,
        calories: 350,
        steps: 0,
        distance: 0,
        notes: '力量训练和拉伸'
      }
    ];

    const formattedRecords = this.formatRecords(mockData);
    this.setData({
      records: formattedRecords,
      totalCount: mockData.length,
      hasMore: false
    });
  },

  // 格式化记录数据，按日期分组
  formatRecords: function (records) {
    if (!records || records.length === 0) return [];

    // 按日期分组
    const recordsByDate = {};

    records.forEach(record => {
      // 格式化日期和时间
      const recordDate = new Date(record.date);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      // 日期标签：今天、昨天或具体日期
      let dateLabel = '';
      if (this.isSameDay(recordDate, today)) {
        dateLabel = '今天';
      } else if (this.isSameDay(recordDate, yesterday)) {
        dateLabel = '昨天';
      } else {
        // 年-月-日 格式
        const year = recordDate.getFullYear();
        const month = recordDate.getMonth() + 1;
        const day = recordDate.getDate();

        // 如果是当年，则只显示月日
        if (year === today.getFullYear()) {
          dateLabel = `${month}月${day}日`;
        } else {
          dateLabel = `${year}年${month}月${day}日`;
        }
      }

      // 时间范围：开始时间-结束时间
      const timeRange = `${record.start_time} - ${record.end_time}`;

      // 为模拟数据补充图标
      let exerciseTypeIcon = '/static/images/default-avatar.png';
      switch (record.exercise_type_name) {
        case '步行':
          exerciseTypeIcon = '/static/images/exercise-walking.png';
          break;
        case '跑步':
          exerciseTypeIcon = '/static/images/exercise-running.png';
          break;
        case '游泳':
          exerciseTypeIcon = '/static/images/exercise-swimming.png';
          break;
        case '篮球':
          exerciseTypeIcon = '/static/images/exercise-basketball.png';
          break;
        case '足球':
          exerciseTypeIcon = '/static/images/exercise-football.png';
          break;
        case '骑行':
          exerciseTypeIcon = '/static/images/exercise-cycling.png';
          break;
        case '跳绳':
          exerciseTypeIcon = '/static/images/exercise-skip.png';
          break;
        case '羽毛球':
          exerciseTypeIcon = '/static/images/exercise-badminton.png';
          break;
        case '健身':
          exerciseTypeIcon = '/static/images/exercise-fitness.png';
          break;
      }

      // 格式化记录数据
      const formattedRecord = {
        ...record,
        timeRange,
        exercise_type_icon: exerciseTypeIcon
      };

      // 添加到对应日期组
      if (!recordsByDate[dateLabel]) {
        recordsByDate[dateLabel] = {
          date: record.date,
          dateLabel,
          records: []
        };
      }

      recordsByDate[dateLabel].records.push(formattedRecord);
    });

    // 转换为数组并按日期排序
    return Object.values(recordsByDate).sort((a, b) => {
      return new Date(b.date) - new Date(a.date);
    });
  },

  // 检查两个日期是否是同一天
  isSameDay: function (date1, date2) {
    return date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate();
  },

  // 点击删除图标
  handleDeleteClick: function (e) {
    const recordId = e.currentTarget.dataset.id;

    // 显示删除确认对话框
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条运动记录吗？删除后无法恢复。',
      confirmColor: '#ff4d4f',
      success: (res) => {
        if (res.confirm) {
          this.deleteRecord(recordId);
        }
      }
    });
  },

  // 删除记录
  deleteRecord: function (recordId) {
    wx.showLoading({ title: '删除中...' });

    api.deleteExerciseRecord(recordId)
      .then(res => {
        wx.hideLoading();
        wx.showToast({
          title: '删除成功',
          icon: 'success'
        });

        // 刷新列表
        this.refreshRecords();
      })
      .catch(err => {
        wx.hideLoading();
        wx.showToast({
          title: '删除失败，请重试',
          icon: 'none'
        });
        console.error('删除记录失败', err);
      });
  },

  // 图片加载错误处理
  onImageError: function (e) {
    const type = e.currentTarget.dataset.type;
    // 如果是运动类型图标加载错误，设置默认图标
    if (type === 'exercise-icon') {
      const recordIndex = e.currentTarget.dataset.index;
      const groupIndex = e.currentTarget.dataset.groupIndex;
      if (groupIndex !== undefined && recordIndex !== undefined) {
        // 获取当前运动类型名称
        const exerciseTypeName = this.data.records[groupIndex].records[recordIndex].exercise_type_name;
        // 根据运动类型名称选择对应图标
        let iconPath = '/static/images/default-avatar.png';

        // 匹配运动类型名称和图标
        switch (exerciseTypeName) {
          case '步行':
            iconPath = '/static/images/exercise-walking.png';
            break;
          case '跑步':
            iconPath = '/static/images/exercise-running.png';
            break;
          case '游泳':
            iconPath = '/static/images/exercise-swimming.png';
            break;
          case '篮球':
            iconPath = '/static/images/exercise-basketball.png';
            break;
          case '足球':
            iconPath = '/static/images/exercise-football.png';
            break;
          case '骑行':
            iconPath = '/static/images/exercise-cycling.png';
            break;
          case '跳绳':
            iconPath = '/static/images/exercise-skip.png';
            break;
          case '羽毛球':
            iconPath = '/static/images/exercise-badminton.png';
            break;
          case '健身':
            iconPath = '/static/images/exercise-fitness.png';
            break;
          default:
            iconPath = '/static/images/default-avatar.png';
        }

        const key = `records[${groupIndex}].records[${recordIndex}].exercise_type_icon`;
        this.setData({
          [key]: iconPath
        });
      }
    }
  },
})