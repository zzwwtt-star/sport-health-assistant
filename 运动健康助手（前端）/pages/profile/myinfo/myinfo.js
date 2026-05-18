// 引入请求工具
const { api, handleImageUrl } = require('../../../utils/request');

Page({
  data: {
    userInfo: {
      username: '',
      gender: '男',
      age: 25,
      height: 170,
      weight: 60,
      avatar: ''
    },
    genderOptions: ['男', '女'],
    genderIndex: 0,
    ageArray: Array.from({ length: 83 }, (_, i) => i + 18), // 18-100岁
    ageIndex: 7, // 默认25岁
    heightArray: Array.from({ length: 121 }, (_, i) => i + 130), // 130-250cm
    heightIndex: 40, // 默认170cm
    weightArray: Array.from({ length: 151 }, (_, i) => i + 30), // 30-180kg
    weightIndex: 30, // 默认60kg
    isSubmitting: false
  },

  onLoad() {
    this.fetchUserProfile();
  },

  // 图片加载错误处理
  onImageError(e) {
    // 设置默认头像
    this.setData({
      'userInfo.avatar': '/static/images/default-avatar.png'
    });
    
    // 更新全局数据
    const userInfo = getApp().globalData.userInfo || {};
    userInfo.avatar = '/static/images/default-avatar.png';
    getApp().globalData.userInfo = userInfo;
    wx.setStorageSync('userInfo', userInfo);
  },

  // 获取用户资料
  fetchUserProfile() {
    wx.showLoading({
      title: '加载中...',
    });

    api.get('/user/profile')
      .then(res => {
        if (res.code === 200) {
          const userInfo = res.data.user;
          
          // 处理头像路径
          if (userInfo.avatar) {
            userInfo.avatar = handleImageUrl(userInfo.avatar);
          }
          
          // 更新本地存储
          wx.setStorageSync('userInfo', userInfo);
          getApp().globalData.userInfo = userInfo;
          
          // 更新页面数据
          this.setData({
            'userInfo.username': userInfo.username || '',
            'userInfo.gender': userInfo.gender || '男',
            'userInfo.age': userInfo.age || 25,
            'userInfo.height': userInfo.height || 170,
            'userInfo.weight': userInfo.weight || 60,
            'userInfo.avatar': userInfo.avatar || '',
            genderIndex: userInfo.gender === '女' ? 1 : 0,
            ageIndex: this.findIndexInArray(this.data.ageArray, userInfo.age || 25),
            heightIndex: this.findIndexInArray(this.data.heightArray, userInfo.height || 170),
            weightIndex: this.findIndexInArray(this.data.weightArray, userInfo.weight || 60)
          });
        } else {
          wx.showToast({
            title: '获取用户信息失败',
            icon: 'none'
          });
        }
      })
      .catch(err => {
        console.error('获取用户信息失败', err);
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none'
        });
      })
      .finally(() => {
        wx.hideLoading();
      });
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

  // 选择头像
  chooseAvatar() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFilePaths[0];
        
        // 检查是否为临时文件路径
        if (tempFilePath.indexOf('tmp_') === 0 || 
            tempFilePath.indexOf('wxfile://') > -1 ||
            tempFilePath.indexOf('__tmp__') > -1) {
          console.log('选择了临时文件:', tempFilePath);
        }
        
        // 检查文件大小
        wx.getFileInfo({
          filePath: tempFilePath,
          success: (fileInfo) => {
            // 限制5MB大小
            const maxSize = 5 * 1024 * 1024; // 5MB
            if (fileInfo.size > maxSize) {
              wx.showToast({
                title: '图片过大，请选择5MB以内的图片',
                icon: 'none',
                duration: 3000
              });
              return;
            }
            
            console.log('文件大小 (KB):', (fileInfo.size/1024).toFixed(2));
            
            // 更新UI上的头像预览 - 不直接设置临时路径，避免渲染错误
            this.setData({
              'userInfo.avatar': '/static/images/default-avatar.png' // 先用默认头像
            });
            
            // 立即上传
            this.uploadAvatar(tempFilePath);
          },
          fail: (err) => {
            console.error('获取图片信息失败', err);
            wx.showToast({
              title: '获取图片信息失败，请重试',
              icon: 'none'
            });
          }
        });
      },
      fail: (err) => {
        console.error('选择图片失败', err);
        wx.showToast({
          title: '选择图片失败，请重试',
          icon: 'none'
        });
      }
    });
  },

  // 上传头像
  uploadAvatar(filePath) {
    wx.showLoading({
      title: '上传中...',
    });
    
    const app = getApp();
    
    // 构建上传URL
    const uploadUrl = `${app.globalData.baseUrl}/api/user/avatar`;
    console.log('上传URL:', uploadUrl);
    
    wx.uploadFile({
      url: uploadUrl,
      filePath: filePath,
      name: 'avatar',
      header: {
        'Authorization': 'Bearer ' + wx.getStorageSync('token')
      },
      formData: {
        // 可以添加额外表单数据
        'user_id': app.globalData.userInfo ? app.globalData.userInfo.id : 0,
        'timestamp': new Date().getTime()
      },
      success: (res) => {
        try {
          console.log('上传响应:', res);
          
          // 检查HTTP状态码是否表示错误
          if (res.statusCode !== 200) {
            throw new Error(`服务器返回错误状态码: ${res.statusCode}`);
          }
          
          // 尝试解析JSON前先检查响应内容
          const responseData = res.data;
          if (typeof responseData === 'string' && 
              (responseData.trim().startsWith('<!DOCTYPE') || 
               responseData.trim().startsWith('<html'))) {
            throw new Error('服务器返回了HTML页面而非JSON数据');
          }
          
          const data = JSON.parse(responseData);
          if (data.code === 200) {
            // 获取服务器返回的头像相对路径
            const avatarUrl = data.data.url;
            console.log('服务器返回的头像URL:', avatarUrl);
            
            // 构建完整URL - 确保正确添加BASE_URL前缀
            let fullUrl = avatarUrl;
            if (avatarUrl.startsWith('/')) {
              // 如果是相对路径，添加BASE_URL前缀
              fullUrl = `${app.globalData.baseUrl}${avatarUrl}`;
              console.log('拼接完整URL:', fullUrl);
            }
            
            // 更新头像URL - 保存到界面
            this.setData({
              'userInfo.avatar': fullUrl
            });
            
            // 更新本地存储的用户信息 - 保存原始的相对路径
            const userInfo = wx.getStorageSync('userInfo') || {};
            userInfo.avatar = avatarUrl; // 存储相对路径，方便后续处理
            wx.setStorageSync('userInfo', userInfo);
            getApp().globalData.userInfo = userInfo;
            
            wx.showToast({
              title: '头像上传成功',
              icon: 'success'
            });
          } else {
            wx.showToast({
              title: '上传失败: ' + (data.message || '请重试'),
              icon: 'none'
            });
          }
        } catch (error) {
          console.error('解析响应数据失败', error, res.data);
          
          // 提取错误信息
          let errorMessage = '服务器响应格式错误';
          
          // 检查是否为404错误
          if (res.statusCode === 404) {
            errorMessage = 'API接口不存在，请联系管理员';
          } 
          // 检查是否为服务器错误
          else if (res.statusCode >= 500) {
            errorMessage = '服务器处理出错，请稍后重试';
          }
          // 检查是否为HTML响应
          else if (typeof res.data === 'string' && 
                  (res.data.indexOf('<!DOCTYPE') !== -1 || 
                   res.data.indexOf('<html') !== -1)) {
            errorMessage = 'API返回了网页而非数据，请检查接口地址';
          }
          
          // 设置默认头像
          this.setData({
            'userInfo.avatar': '/static/images/default-avatar.png'
          });
          
          // 更新全局数据
          const userInfo = getApp().globalData.userInfo || {};
          userInfo.avatar = '/static/images/default-avatar.png';
          getApp().globalData.userInfo = userInfo;
          wx.setStorageSync('userInfo', userInfo);
          
          wx.showToast({
            title: '上传失败: ' + errorMessage,
            icon: 'none',
            duration: 3000
          });
        }
      },
      fail: (err) => {
        console.error('上传头像失败', err);
        // 检查是否为网络错误
        let errorMsg = '网络错误，请重试';
        if (err.errMsg && err.errMsg.indexOf('timeout') !== -1) {
          errorMsg = '连接超时，请检查网络';
        } else if (err.errMsg && err.errMsg.indexOf('fail url') !== -1) {
          errorMsg = 'API地址错误，请联系管理员';
        }
        
        wx.showToast({
          title: errorMsg,
          icon: 'none',
          duration: 3000
        });
      },
      complete: () => {
        wx.hideLoading();
      }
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
    wx.showLoading({
      title: '保存中...',
    });

    // 提交到服务器 - 使用POST而不是PUT
    api.post('/user/profile', this.data.userInfo)
      .then(res => {
        if (res.code === 200) {
          // 更新本地存储的用户信息
          const userInfo = res.data.user;
          wx.setStorageSync('userInfo', userInfo);
          getApp().globalData.userInfo = userInfo;
          
          wx.showToast({
            title: '信息保存成功',
            icon: 'success',
            duration: 2000,
            success: () => {
              // 延迟跳转，确保用户看到成功提示
              setTimeout(() => {
                wx.navigateBack();
              }, 1500);
            }
          });
        } else {
          wx.showToast({
            title: '保存失败: ' + (res.message || '请重试'),
            icon: 'none'
          });
        }
      })
      .catch(err => {
        console.error('保存用户信息失败', err);
        wx.showToast({
          title: '网络错误，请检查连接后重试',
          icon: 'none'
        });
      })
      .finally(() => {
        this.setData({ isSubmitting: false });
        wx.hideLoading();
      });
  }
}); 