const app = getApp();
const { markdownToHtml, applyCustomStyles } = require('../../utils/markdown.js');

Page({
  data: {
    reportContent: '', // 报告内容
    loading: true,    // 加载状态
    error: null,      // 错误信息
    errorDetail: null, // 错误详情
    currentDate: '',   // 当前日期
    streamContent: '', // 流式内容
    isStreaming: false, // 是否正在流式接收中
    generationStatus: '', // 生成状态文本
    reportId: null,    // 报告ID
    generationProgress: 0, // 生成进度（0-100）
    lastContentId: 'previewContent' // 添加用于自动滚动的ID
  },

  onLoad(options) {
    // 设置当前日期
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    this.setData({
      currentDate: `${year}年${month}月${day}日`
    });

    // 如果传入了report_id参数，则加载指定报告
    if (options.report_id) {
      this.loadReportById(options.report_id);
    } else {
      // 否则加载或生成新报告
      this.generateReportStream(); // 使用流式生成
    }
  },

  // 通过ID加载报告内容
  loadReportById(reportId) {
    const token = wx.getStorageSync('token');
    if (!token) {
      this.setData({
        loading: false,
        error: '请先登录'
      });
      return;
    }

    wx.request({
      url: `${app.globalData.baseUrl}/api/reports/${reportId}`,
      method: 'GET',
      header: {
        'Authorization': 'Bearer ' + token
      },
      success: (res) => {
        if (res.statusCode === 200 && res.data.success) {
          const reportData = res.data.data;

          // 将Markdown转换为HTML
          const htmlContent = applyCustomStyles(markdownToHtml(reportData.content));

          this.setData({
            reportContent: htmlContent,
            loading: false,
            error: null,
            errorDetail: null
          });
        } else {
          this.setData({
            loading: false,
            error: res.data.message || '加载报告失败',
            errorDetail: res.data.error || '请稍后重试'
          });
        }
      },
      fail: (err) => {
        console.error('加载报告失败', err);
        this.setData({
          loading: false,
          error: '网络错误，请重试',
          errorDetail: JSON.stringify(err)
        });
      }
    });
  },

  // 生成新的运动报告（原方法，非流式）
  generateReport() {
    const token = wx.getStorageSync('token');
    if (!token) {
      this.setData({
        loading: false,
        error: '请先登录'
      });
      return;
    }

    // 显示加载中
    this.setData({
      loading: true,
      error: null,
      errorDetail: null,
      isStreaming: true,
      generationProgress: 0,
      streamContent: '',
      reportContent: ''
    });

    // 请求参数
    const data = {
      days: 7, // 默认生成最近7天的报告
      stream: true // 启用流式输出
    };

    console.log('开始生成报告，请求地址:', `${app.globalData.baseUrl}/api/reports/generate`);

    // 调用后端API生成报告
    wx.request({
      url: `${app.globalData.baseUrl}/api/reports/generate`,
      method: 'POST',
      header: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      data: data,
      success: (res) => {
        console.log('报告生成API响应:', res);
        if (res.statusCode === 200 && res.data.success) {
          // 处理流式响应
          const reader = res.data.getReader();
          const decoder = new TextDecoder();
          let content = '';

          const readChunk = () => {
            reader.read().then(({ done, value }) => {
              if (done) {
                this.setData({
                  loading: false,
                  isStreaming: false,
                  generationProgress: 100
                });
                return;
              }

              const chunk = decoder.decode(value);
              content += chunk;
              this.handleStreamContent(content);

              // 继续读取下一个块
              readChunk();
            });
          };

          readChunk();
        } else {
          // 处理错误情况
          let errorMsg = res.data && res.data.message ? res.data.message : '生成报告失败';
          let errorDetail = res.data && res.data.error ? res.data.error : '请检查是否有足够的运动记录';

          // 记录详细错误信息到控制台
          console.error('生成报告API返回错误:', errorMsg, errorDetail);

          this.setData({
            loading: false,
            error: errorMsg,
            errorDetail: errorDetail
          });
        }
      },
      fail: (err) => {
        console.error('生成报告请求失败:', err);
        this.setData({
          loading: false,
          error: 'API服务请求失败',
          errorDetail: '无法连接到服务器或API服务。请检查网络连接或联系管理员。'
        });
      }
    });
  },

  // 新方法：使用流式响应生成报告
  generateReportStream() {
    const token = wx.getStorageSync('token');
    if (!token) {
      this.setData({
        loading: false,
        error: '请先登录'
      });
      return;
    }

    // 显示加载中状态
    this.setData({
      loading: true,
      error: null,
      errorDetail: null,
      streamContent: '',
      isStreaming: true,
      generationStatus: '准备中...',
      generationProgress: 5
    });

    // 创建WebSocket连接（微信小程序不支持原生EventSource，需要使用WebSocket或自行实现）
    // 这里使用wx.request实现一个简单的EventSource功能
    this.streamSSE(`${app.globalData.baseUrl}/api/reports/generate-stream`, {
      days: 7 // 默认生成最近7天的报告
    }, token);
  },

  // 实现SSE（Server-Sent Events）接收
  streamSSE(url, data, token) {
    console.log('开始使用SSE流式接收报告，请求地址:', url);

    // 将对象转为查询字符串
    const queryString = Object.keys(data)
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
      .join('&');

    // 构建完整URL（POST请求使用wx.request，不用查询参数）
    const fullUrl = url;

    // 使用POST请求
    const requestTask = wx.request({
      url: fullUrl,
      method: 'POST',
      data: data,
      header: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream'
      },
      responseType: 'text', // 关键：设置为文本响应
      enableChunked: true,  // 启用分块接收（部分版本支持）
      success: () => {
        // 成功建立连接，但内容在dataStream中接收
        console.log('SSE连接成功建立');
      },
      fail: (err) => {
        console.error('SSE连接失败:', err);
        this.setData({
          loading: false,
          isStreaming: false,
          error: '无法建立流式连接',
          errorDetail: JSON.stringify(err)
        });
      },
      complete: () => {
        console.log('SSE连接已关闭');
        // 如果依然显示loading且没有错误，可能是意外断开
        if (this.data.loading && !this.data.error) {
          // 转换已接收的内容
          if (this.data.streamContent) {
            const htmlContent = applyCustomStyles(markdownToHtml(this.data.streamContent));
            this.setData({
              reportContent: htmlContent,
              loading: false,
              isStreaming: false,
              generationStatus: '生成完成',
              generationProgress: 100
            });
          } else {
            this.setData({
              loading: false,
              isStreaming: false,
              error: '接收报告内容时意外断开',
              generationStatus: '生成失败'
            });
          }
        }
      }
    });

    // 接收数据流
    if (requestTask && requestTask.onChunkReceived) {
      // 部分平台支持onChunkReceived
      requestTask.onChunkReceived((res) => {
        this.processStreamChunk(res.data);
      });
    } else {
      // 备用方案：使用onHeadersReceived + 字符串分割
      let buffer = '';
      requestTask.onHeadersReceived((res) => {
        console.log('收到响应头:', res.header);
      });
    }
  },

  // 处理接收到的SSE数据块
  processStreamChunk(chunk) {
    // 将ArrayBuffer转为字符串
    let text;
    if (chunk instanceof ArrayBuffer) {
      text = String.fromCharCode.apply(null, new Uint8Array(chunk));
    } else {
      text = chunk;
    }

    console.log('收到数据块:', text);

    // 处理SSE格式数据
    const lines = text.split('\n\n');
    for (const line of lines) {
      if (line.startsWith('data:')) {
        try {
          const eventData = JSON.parse(line.substring(5).trim());
          this.handleStreamEvent(eventData);
        } catch (e) {
          console.error('解析SSE数据失败:', line, e);
        }
      }
    }
  },

  // 处理流事件
  handleStreamEvent(event) {
    console.log('处理流事件:', event);

    switch (event.event) {
      case 'start':
        this.setData({
          generationStatus: '开始生成报告...',
          generationProgress: 10
        });
        break;

      case 'api_call':
        this.setData({
          generationStatus: '正在调用AI模型...',
          generationProgress: 20
        });
        break;

      case 'report_created':
        this.setData({
          reportId: event.report_id,
          generationStatus: '报告创建成功，生成内容中...',
          generationProgress: 30
        });
        break;

      case 'content':
        // 增量添加内容
        let content = this.data.streamContent + event.content;
        let progress = Math.min(30 + Math.floor(content.length / 20), 95); // 根据内容长度设置进度

        this.setData({
          streamContent: content,
          generationProgress: progress
        });

        // 实时渲染，但为了性能考虑，不要每次都渲染
        if (content.length % 50 === 0 || content.includes('\n\n')) {
          const htmlContent = applyCustomStyles(markdownToHtml(content));
          this.setData({
            reportContent: htmlContent
          });
        }
        break;

      case 'complete':
        // 完成生成，最终渲染
        const htmlContent = applyCustomStyles(markdownToHtml(this.data.streamContent));
        this.setData({
          reportContent: htmlContent,
          loading: false,
          isStreaming: false,
          generationStatus: '生成完成',
          generationProgress: 100
        });
        break;

      case 'error':
        this.setData({
          loading: false,
          isStreaming: false,
          error: event.message,
          generationStatus: '生成失败'
        });
        break;

      default:
        console.log('未处理的事件类型:', event);
    }
  },

  // 重试生成报告
  retryGenerate() {
    this.generateReportStream();
  },

  // 返回上一页
  goBack() {
    wx.navigateBack();
  },

  // 处理流式内容更新
  handleStreamContent(content) {
    this.setData({
      streamContent: content,
      reportContent: content
    }, () => {
      // 确保内容更新后自动滚动到底部
      this.setData({
        lastContentId: 'previewContent'
      });
    });
  }
}) 