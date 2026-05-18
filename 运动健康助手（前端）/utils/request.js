// 请求基础URL
// 使用电脑在局域网中的实际IP地址，以便在手机真机调试时能够连接
const BASE_URL = 'http://192.168.1.108:5000';

// 如果在电脑上调试使用：const BASE_URL = 'http://localhost:5000';
// 如果在手机真机调试使用：const BASE_URL = 'http://localhost:5000';

// 统一请求方法
const request = (url, method = 'GET', data = {}) => {
  return new Promise((resolve, reject) => {
    // 获取存储的token
    const token = wx.getStorageSync('token');

    // 显示加载中
    wx.showLoading({
      title: '加载中...',
      mask: true
    });

    console.log(`开始请求API: ${method} ${url}`, data);
    console.log('请求头:', token ? `Bearer ${token}` : '无token');

    wx.request({
      url: `${BASE_URL}${url}`,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        // 如果有token则添加到请求头
        'Authorization': token ? `Bearer ${token}` : ''
      },
      success: (res) => {
        // 隐藏加载提示
        wx.hideLoading();

        console.log(`API响应: ${method} ${url}`, {
          statusCode: res.statusCode,
          dataType: typeof res.data,
          dataKeys: res.data && typeof res.data === 'object' ? Object.keys(res.data) : null,
          data: res.data  // 输出完整响应以便调试
        });

        try {
          // 直接处理HTTP错误状态码
          if (res.statusCode === 404 && typeof res.data === 'object') {
            console.error('API返回404状态码', res.data);

            // 创建标准化的错误对象
            const error = {
              code: 404,
              message: res.data.message || '请求的资源不存在',
              statusCode: 404,
              response: res
            };

            reject(error);
            return;
          }

          // 检查是否为非JSON响应（HTML页面等）
          if (typeof res.data === 'string') {
            // 检测HTML响应
            if (res.data.trim().startsWith('<!DOCTYPE') ||
              res.data.trim().startsWith('<html')) {
              console.error('API返回了HTML而非JSON格式，可能是404或500错误', res);
              wx.showToast({
                title: '服务器返回了错误格式的数据',
                icon: 'none',
                duration: 3000
              });

              // 检查状态码并给出更具体的提示
              if (res.statusCode === 404) {
                wx.showToast({
                  title: 'API接口不存在，请联系管理员',
                  icon: 'none',
                  duration: 3000
                });

                // 创建一个标准化的错误对象，以便业务层处理
                const error = {
                  code: 404,
                  message: 'API接口不存在',
                  statusCode: 404,
                  response: res
                };
                reject(error);
                return;
              } else if (res.statusCode >= 500) {
                wx.showToast({
                  title: '服务器内部错误，请稍后重试',
                  icon: 'none',
                  duration: 3000
                });
              }

              const error = new Error('非JSON格式响应');
              error.statusCode = res.statusCode;
              error.response = res;
              reject(error);
              return;
            }

            // 尝试解析JSON字符串
            try {
              res.data = JSON.parse(res.data);
            } catch (parseErr) {
              console.error('响应不是有效的JSON格式', parseErr);
              const error = new Error('响应解析失败');
              error.statusCode = res.statusCode;
              error.response = res;
              reject(error);
              return;
            }
          }

          // 请求成功但业务状态码不为200
          if (res.data.code !== 200) {
            // token过期或无效
            if (res.data.code === 401) {
              // 清除本地存储的token
              wx.removeStorageSync('token');
              // 跳转到登录页
              wx.navigateTo({
                url: '/pages/login/login'
              });
              reject(res.data);
            }
            // 特殊处理微信运动数据同步响应
            else if (url.includes('/health/sync/werun') &&
              ((res.data.message === "微信运动数据同步成功") ||
                (res.data.data && res.data.data.days_synced))) {
              console.log('微信运动数据同步成功处理(特殊格式):', res.data);
              // 不管返回格式如何，只要含有成功信息或days_synced，就当作成功处理
              resolve({
                code: 200,
                message: "微信运动数据同步成功",
                data: {
                  days_synced: res.data.data?.days_synced || 0
                }
              });
            }
            // 特殊处理404错误 - 尤其是计划不存在的情况
            else if (res.data.code === 404) {
              console.error('API返回404错误:', res.data.message);
              // 显示更友好的提示，让错误传递到业务层处理
              wx.showToast({
                title: res.data.message || '请求的资源不存在',
                icon: 'none'
              });
              // 将错误状态码和原始响应一起传递给业务层
              const error = res.data;
              error.statusCode = 404;
              error.response = res;
              reject(error);
            }
            else {
              // 其他业务错误
              console.error('API返回业务错误:', res.data.code, res.data.message);
              wx.showToast({
                title: res.data.message || '请求失败',
                icon: 'none'
              });
              reject(res.data);
            }
          } else {
            // 请求成功且业务状态码为200
            console.log('API请求成功:', res.data);
            resolve(res.data);
          }
        } catch (err) {
          console.error('处理响应数据时发生错误', err, res);
          wx.showToast({
            title: '处理响应数据时发生错误',
            icon: 'none'
          });

          const error = new Error('处理响应数据出错');
          error.originalError = err;
          error.response = res;
          reject(error);
        }
      },
      fail: (err) => {
        // 隐藏加载提示
        wx.hideLoading();

        // 特殊处理微信运动同步响应
        if (url.includes('/health/sync/werun')) {
          console.log('微信运动同步请求失败，检查错误对象:', err);

          // 检查特殊格式：{data: {...}, message: "微信运动数据同步成功"}
          if (err && typeof err === 'object') {
            if (err.message === "微信运动数据同步成功" ||
              (err.data && err.data.message === "微信运动数据同步成功") ||
              (err.message && err.message.indexOf("微信运动数据同步成功") !== -1)) {
              console.log('在fail回调中发现微信运动同步成功信息', err);
              return resolve({
                code: 200,
                message: "微信运动数据同步成功",
                data: {
                  days_synced: err.data?.days_synced || 0
                }
              });
            }
          }
        }

        // 检查具体的错误类型并给出更友好的提示
        let errorMessage = '网络错误，请稍后再试';

        if (err.errMsg) {
          if (err.errMsg.indexOf('timeout') !== -1) {
            errorMessage = '请求超时，请检查网络连接';
          } else if (err.errMsg.indexOf('fail url') !== -1) {
            errorMessage = 'API地址错误，请联系管理员';
          } else if (err.errMsg.indexOf('abort') !== -1) {
            errorMessage = '请求被中断';
          } else if (err.errMsg.indexOf('ssl') !== -1) {
            errorMessage = 'SSL证书错误，请联系管理员';
          }
        }

        wx.showToast({
          title: errorMessage,
          icon: 'none',
          duration: 3000
        });
        reject(err);
      }
    });
  });
};

// 处理图片URL，避免加载临时文件路径
const handleImageUrl = (url) => {
  // 默认头像路径
  const defaultAvatar = '/static/images/default-avatar.png';

  // 如果为空或未定义则返回默认头像
  if (!url) {
    return defaultAvatar;
  }

  // 检测是否为临时文件路径
  if (typeof url === 'string') {
    // 检查各种临时文件路径格式
    if (url.indexOf('__tmp__') > -1 ||
      url.indexOf('wxfile://') > -1 ||
      url.indexOf('http://127.0.0.1') > -1 ||
      url.indexOf('https://127.0.0.1') > -1 ||
      url.indexOf('tmp_') === 0 ||
      url.indexOf('/tmp/') > -1 ||
      url.startsWith('http://tmp/') ||
      (url.startsWith('https://wx.qlogo.cn/') && url.indexOf('0') === -1)) {
      console.warn('检测到临时文件路径，使用默认头像:', url);
      return defaultAvatar;
    }

    // 处理服务器头像URL - 如果是以http://localhost:5000/static/avatars/开头的URL，直接返回
    if (url.startsWith('http://localhost:5000/static/avatars/')) {
      // 将localhost地址替换为当前实际使用的BASE_URL
      const updatedUrl = url.replace('http://localhost:5000', BASE_URL);
      console.log('检测到本地头像URL，已更新为实际地址:', updatedUrl);
      return updatedUrl;
    }

    // 处理后端静态资源的相对路径
    if (url.startsWith('/static/avatars/')) {
      const fullUrl = `${BASE_URL}${url}`;
      console.log('拼接完整头像URL:', fullUrl);
      return fullUrl;
    }
  }

  // 验证URL格式 - 仅对http/https开头且不是服务器上的头像的URL验证
  if (url.startsWith('http') && !url.includes('/static/avatars/')) {
    try {
      new URL(url); // 尝试创建URL对象验证格式
    } catch (e) {
      console.warn('无效的URL格式，使用默认头像', url);
      return defaultAvatar;
    }
  }

  // 如果已经是有效路径，直接返回
  return url;
};

// API封装
const api = {
  // 用户登录
  login: (code) => {
    return request('/api/auth/wechat_login', 'POST', { code });
  },

  // 检查token是否有效
  checkToken: () => {
    return request('/api/auth/check_token');
  },

  // 用于测试的登录接口
  testLogin: () => {
    return request('/api/auth/test_login', 'POST');
  },

  // GET请求封装
  get: (url, params) => {
    // 确保URL以/api开头
    if (!url.startsWith('/api/')) {
      url = '/api' + url;
    }

    // 处理查询参数
    if (params && Object.keys(params).length > 0) {
      const queryString = Object.keys(params)
        .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
        .join('&');
      url = `${url}${url.includes('?') ? '&' : '?'}${queryString}`;
    }

    return request(url, 'GET');
  },

  // POST请求封装
  post: (url, data) => {
    // 确保URL以/api开头
    if (!url.startsWith('/api/')) {
      url = '/api' + url;
    }
    return request(url, 'POST', data);
  },

  // PUT请求封装
  put: (url, data) => {
    // 确保URL以/api开头
    if (!url.startsWith('/api/')) {
      url = '/api' + url;
    }
    return request(url, 'PUT', data);
  },

  // DELETE请求封装
  delete: (url) => {
    // 确保URL以/api开头
    if (!url.startsWith('/api/')) {
      url = '/api' + url;
    }
    return request(url, 'DELETE');
  },

  // 更新用户资料
  updateUserProfile: (userInfo) => {
    return request('/api/user/profile', 'POST', userInfo);
  },

  // 获取用户资料
  getUserProfile: () => {
    return new Promise((resolve, reject) => {
      request('/api/user/profile')
        .then(res => {
          // 处理头像URL
          if (res.code === 200 && res.data && res.data.user && res.data.user.avatar) {
            res.data.user.avatar = handleImageUrl(res.data.user.avatar);
          }
          resolve(res);
        })
        .catch(reject);
    });
  },

  // 获取用户运动目标
  getGoals: () => {
    return request('/api/goals/setup');
  },

  // 设置用户运动目标
  setupGoals: (goals) => {
    return request('/api/goals/setup', 'POST', goals);
  },

  // 获取用户运动类型目标
  getExerciseTypeGoals: () => {
    return request('/api/goals/exercise_type_goals');
  },

  // 更新用户运动类型目标
  updateExerciseTypeGoals: (typeGoals) => {
    return request('/api/goals/exercise_type_goals', 'POST', typeGoals);
  },

  // 获取运动记录列表
  getExerciseRecords: (params) => {
    return request('/api/exercise/history', 'GET', params);
  },

  // 获取运动记录详情
  getExerciseRecordDetail: (recordId) => {
    return request(`/api/exercise/record/${recordId}`);
  },

  // 删除运动记录
  deleteExerciseRecord: (recordId) => {
    return request(`/api/exercise/record/${recordId}`, 'DELETE');
  },

  // 获取所有计划
  getPlans: (params) => {
    return request('/api/plans', 'GET', params);
  },

  // 添加计划
  addPlan: (plan) => {
    return request('/api/plans', 'POST', plan);
  },

  // 更新计划
  updatePlan: (planId, plan) => {
    return request(`/api/plans/${planId}`, 'PUT', plan);
  },

  // 删除计划
  deletePlan: (planId) => {
    return request(`/api/plans/${planId}`, 'DELETE');
  },

  // 生成AI计划
  generatePlans: (data) => {
    return request('/api/plans/generate', 'POST', data);
  },

  // 打卡或取消打卡
  checkInExercise: (data) => {
    const { planId, completed, completedAt } = data;

    // 检查参数
    if (!planId) {
      console.error('打卡API错误：缺少planId参数');
      return Promise.reject({
        code: 400,
        message: '缺少必要参数'
      });
    }

    // 打印日志以便调试
    console.log(`准备更新计划打卡状态，ID: ${planId}，状态: ${completed ? '已完成' : '未完成'}`);

    // 添加超时处理
    return new Promise((resolve, reject) => {
      // 设置10秒超时
      const timeout = setTimeout(() => {
        console.error(`打卡请求超时，ID: ${planId}`);
        reject({
          code: 408,
          message: '请求超时，请稍后重试'
        });
      }, 10000);

      // 使用已有的更新计划API来更新打卡状态
      // 修改字段名称为is_completed以匹配数据库字段
      request(`/api/plans/${planId}`, 'PUT', {
        is_completed: completed,  // 匹配数据库字段名
        completed_at: completedAt,  // 修改为数据库中的字段名
        // 下面添加额外可能的字段名称，兼容不同的后端实现
        completed: completed,     // 原始字段名，以防后端API映射
        completedAt: completedAt, // 原始字段名，以防后端API映射
        // 添加ID字段，某些后端框架可能需要
        id: planId,
        // 给plan对象添加打卡信息，兼容后端期望整个计划对象的情况
        plan: {
          id: planId,
          is_completed: completed,
          completed_at: completedAt
        }
      })
        .then(res => {
          clearTimeout(timeout);
          resolve(res);
        })
        .catch(err => {
          clearTimeout(timeout);
          // 特殊处理404错误，确保它能正确传递给调用者
          if (err && err.statusCode === 404) {
            console.error(`计划ID ${planId} 不存在`, err);
            reject({
              code: 404,
              message: '计划不存在'
            });
          } else {
            reject(err);
          }
        });
    });
  }
};

module.exports = {
  request,
  api,
  handleImageUrl  // 导出函数以便其他文件使用
}; 