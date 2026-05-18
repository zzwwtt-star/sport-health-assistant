import * as echarts from './echarts';

let ctx;

// 为小程序环境添加ECharts兼容层
if (echarts && !echarts._isCompatibleMode) {
  echarts._isCompatibleMode = true;

  // 模拟DOM对象
  class MockDOMElement {
    constructor() {
      this.style = {};
    }

    getBoundingClientRect() {
      return { top: 0, right: 100, bottom: 100, left: 0, width: 100, height: 100 };
    }

    addEventListener() { }
    removeEventListener() { }
    dispatchEvent() { return true; }

    // 其他可能需要的DOM方法
    setAttribute() { }
    getAttribute() { return null; }
    getElementsByTagName() { return []; }
    parentNode() { return null; }
  }

  // 如果缺少全局方法，在此处添加
  if (typeof window === 'undefined') {
    // 使用新API获取设备像素比
    let devicePixelRatio = 1;
    try {
      // 优先使用wx.getWindowInfo获取设备像素比
      devicePixelRatio = wx.getWindowInfo().pixelRatio;
    } catch (e) {
      console.error('获取设备像素比失败', e);
    }

    global.window = {
      devicePixelRatio: devicePixelRatio,
      addEventListener: function () { },
      removeEventListener: function () { }
    };
    global.navigator = {
      userAgent: 'wx-miniprogram',
    };
    global.document = {
      createElement: function () {
        return new MockDOMElement();
      },
      getElementById: function () {
        return new MockDOMElement();
      },
      getElementsByTagName: function () {
        return [new MockDOMElement()];
      }
    };
    // 添加Worker和WeixinWorker全局定义，修复引用错误
    global.Worker = function () { };
    global.WeixinWorker = function () { };
  }
}

Component({
  properties: {
    canvasId: {
      type: String,
      value: 'ec-canvas'
    },

    ec: {
      type: Object
    }
  },

  data: {
    isUseNewCanvas: false,
    isCanvasReady: false
  },

  ready: function () {
    // 确保ec配置已提供
    if (!this.data.ec) {
      console.warn('组件需绑定 ec 变量，例：<ec-canvas id="mychart-dom-bar" canvas-id="mychart-bar" ec="{{ ec }}"></ec-canvas>');
      return;
    }

    // 检查系统版本
    try {
      // 使用新API获取系统信息
      let SDKVersion = '0.0.0';
      try {
        // 使用 wx.getAppBaseInfo 获取基础库版本
        const baseInfo = wx.getAppBaseInfo();
        SDKVersion = baseInfo.SDKVersion;
      } catch (e) {
        console.error('获取基础库版本失败，尝试使用备用方法', e);
        // 备用方法，如果新API不可用
        const systemInfo = wx.getSystemInfoSync();
        SDKVersion = systemInfo.SDKVersion;
      }

      this.setData({
        isUseNewCanvas: compareVersion(SDKVersion, '2.9.0') >= 0 && !this.data.ec.forceUseOldCanvas
      });

      console.log('当前系统: ', SDKVersion, '是否使用新Canvas:', this.data.isUseNewCanvas);
    } catch (e) {
      console.error('获取系统信息失败', e);
      // 默认使用新Canvas
      this.setData({
        isUseNewCanvas: true
      });
    }

    // 组件加载后延迟一点时间再初始化Canvas
    setTimeout(() => {
      if (!this.data.ec.lazyLoad) {
        this.init();
      }
    }, 100);
  },

  methods: {
    init: function (callback) {
      this.initPromise = new Promise((resolve) => {
        if (this.data.isUseNewCanvas) {
          // 2.9.0 以上版本
          this.initNewCanvas(resolve, callback);
        } else {
          // 旧版本
          this.initOldCanvas(resolve, callback);
        }
      });

      return this.initPromise;
    },

    initOldCanvas: function (resolve, callback) {
      // 1.9.91 <= version < 2.9.0
      ctx = wx.createCanvasContext(this.data.canvasId, this);

      // 创建一个基础对象而不是使用 echarts.Canvas 构造函数
      const canvas = {
        ctx: ctx,
        canvasId: this.data.canvasId,
        setChart: function (chart) {
          this.chart = chart;
        },
        getContext: function () {
          return ctx;
        },
        // 添加事件监听相关方法
        addEventListener: function () {
          // 小程序环境中不支持，仅提供空实现
        },
        removeEventListener: function () {
          // 小程序环境中不支持，仅提供空实现
        },
        // 鼠标事件处理
        dispatchEvent: function () {
          // 小程序环境中不支持，仅提供空实现
          return true;
        },
        attachEvent: function () { },
        detachEvent: function () { }
      };

      // 模拟DOM属性
      canvas.getBoundingClientRect = function () {
        return {
          top: 0,
          right: 100,
          bottom: 100,
          left: 0,
          width: 100,
          height: 100
        };
      };

      // DOM相关属性
      canvas.clientWidth = 100;
      canvas.clientHeight = 100;
      canvas.offsetWidth = 100;
      canvas.offsetHeight = 100;

      // 设置Canvas创建器
      if (typeof echarts.setCanvasCreator === 'function') {
        echarts.setCanvasCreator(() => {
          return canvas;
        });
      }

      const query = wx.createSelectorQuery().in(this);
      query.select('.ec-canvas')
        .boundingClientRect((res) => {
          if (!res) {
            setTimeout(() => this.initOldCanvas(resolve, callback), 100);
            console.warn('获取Canvas位置信息失败，将重试...');
            return;
          }

          const width = res.width;
          const height = res.height;

          if (!width || !height) {
            setTimeout(() => this.initOldCanvas(resolve, callback), 100);
            console.warn('Canvas尺寸异常:', width, height, '将重试...');
            return;
          }

          // 获取设备像素比
          let dpr = 1;
          try {
            // 优先使用wx.getWindowInfo获取设备像素比
            const windowInfo = wx.getWindowInfo();
            dpr = windowInfo.pixelRatio;
          } catch (e) {
            console.error('获取设备像素比失败，尝试使用备用方法', e);
            // 备用方法，如果新API不可用
            const systemInfo = wx.getSystemInfoSync();
            dpr = systemInfo.pixelRatio;
          }

          // 传入echarts实例
          if (typeof callback === 'function') {
            this.chart = callback(canvas, width, height, dpr);
          } else if (this.data.ec && typeof this.data.ec.onInit === 'function') {
            this.chart = this.data.ec.onInit(canvas, width, height, dpr);
          }

          this.setData({ isCanvasReady: true });
          resolve(this.chart);
        }).exec();
    },

    initNewCanvas: function (resolve, callback) {
      // >= 2.9.0 使用新的方式初始化
      // 使用setTimeout给容器一些时间来计算大小
      setTimeout(() => {
        const query = wx.createSelectorQuery().in(this);
        query
          .select('.ec-canvas')
          .fields({ node: true, size: true })
          .exec((res) => {
            if (!res || !res.length || !res[0] || !res[0].node) {
              console.warn('找不到Canvas节点，将在300ms后重试');
              setTimeout(() => {
                this.initNewCanvas(resolve, callback);
              }, 300);
              return;
            }

            const canvasNode = res[0].node;
            this.canvasNode = canvasNode;

            // 获取Canvas尺寸
            let width = res[0].width;
            let height = res[0].height;

            console.log('Canvas尺寸:', width, height);

            // 检查canvas尺寸是否有效
            if (!width || !height || width <= 0 || height <= 0) {
              console.warn('Canvas尺寸无效:', width, height, '尝试使用固定尺寸');

              // 使用父元素尺寸或固定尺寸
              const parentQuery = wx.createSelectorQuery().in(this);
              parentQuery.select('.ec-canvas').boundingClientRect().exec((parentRes) => {
                if (parentRes && parentRes[0]) {
                  width = parentRes[0].width || 300;
                  // 如果高度仍然为0，使用固定高度值
                  height = parentRes[0].height || 250;
                  console.log('使用父元素尺寸:', width, height);
                  this.initCanvasNode(canvasNode, width, height, resolve, callback);
                } else {
                  // 如果无法获取父元素尺寸，使用固定尺寸
                  width = 300;
                  height = 250;
                  console.log('使用固定尺寸:', width, height);
                  this.initCanvasNode(canvasNode, width, height, resolve, callback);
                }
              });
            } else {
              this.initCanvasNode(canvasNode, width, height, resolve, callback);
            }
          });
      }, 100);
    },

    // 抽取Canvas节点初始化逻辑为单独方法
    initCanvasNode: function (canvasNode, width, height, resolve, callback) {
      try {
        const ctx = canvasNode.getContext('2d');
        if (!ctx) {
          console.error('获取Canvas 2D上下文失败');
          return;
        }

        // 获取设备像素比
        let dpr = 1;
        try {
          // 优先使用wx.getWindowInfo获取设备像素比
          const windowInfo = wx.getWindowInfo();
          dpr = windowInfo.pixelRatio;
        } catch (e) {
          console.error('获取设备像素比失败，尝试使用备用方法', e);
          // 备用方法，如果新API不可用
          const systemInfo = wx.getSystemInfoSync();
          dpr = systemInfo.pixelRatio;
        }

        canvasNode.width = width * dpr;
        canvasNode.height = height * dpr;
        ctx.scale(dpr, dpr);

        // 创建一个自定义的canvas对象
        const canvas = {
          ctx: ctx,
          canvasId: this.data.canvasId,
          node: canvasNode,
          setChart: function (chart) {
            this.chart = chart;
          },
          getContext: function () {
            return ctx;
          },
          // 添加事件监听相关方法
          addEventListener: function () {
            // 小程序环境中不支持，仅提供空实现
          },
          removeEventListener: function () {
            // 小程序环境中不支持，仅提供空实现
          },
          // 鼠标事件处理
          dispatchEvent: function () {
            // 小程序环境中不支持，仅提供空实现
            return true;
          },
          attachEvent: function () { },
          detachEvent: function () { }
        };

        // 模拟一些DOM属性和方法
        canvas.getBoundingClientRect = function () {
          return {
            top: 0,
            right: width,
            bottom: height,
            left: 0,
            width: width,
            height: height
          };
        };

        // 继续添加DOM相关属性
        canvas.clientWidth = width;
        canvas.clientHeight = height;
        canvas.offsetWidth = width;
        canvas.offsetHeight = height;

        // 设置Canvas创建器
        if (typeof echarts.setCanvasCreator === 'function') {
          echarts.setCanvasCreator(() => {
            return canvas;
          });
        }

        // 传入echarts实例
        if (typeof callback === 'function') {
          this.chart = callback(canvas, width, height, dpr);
        } else if (this.data.ec && typeof this.data.ec.onInit === 'function') {
          this.chart = this.data.ec.onInit(canvas, width, height, dpr);
        }

        this.setData({ isCanvasReady: true });
        resolve(this.chart);

      } catch (e) {
        console.error('初始化Canvas失败:', e);
        // 重试机制已内置在上层调用中
      }
    },

    canvasToTempFilePath(opt) {
      if (this.data.isUseNewCanvas) {
        // 新版本
        const query = wx.createSelectorQuery().in(this);
        query
          .select('.ec-canvas')
          .fields({ node: true, size: true })
          .exec(res => {
            const canvasNode = res[0].node;
            opt.canvas = canvasNode;
            wx.canvasToTempFilePath(opt);
          });
      } else {
        // 旧版本
        if (!opt.canvasId) {
          opt.canvasId = this.data.canvasId;
        }
        ctx.draw(true, () => {
          wx.canvasToTempFilePath(opt, this);
        });
      }
    },

    touchStart(e) {
      if (this.chart && e.touches.length > 0) {
        var touch = e.touches[0];
        var handler = this.chart.getZr().handler;
        handler.dispatch('mousedown', {
          zrX: touch.x,
          zrY: touch.y
        });
        handler.dispatch('mousemove', {
          zrX: touch.x,
          zrY: touch.y
        });
        handler.processGesture(wrapTouch(e), 'start');
      }
    },

    touchMove(e) {
      if (this.chart && e.touches.length > 0) {
        var touch = e.touches[0];
        var handler = this.chart.getZr().handler;
        handler.dispatch('mousemove', {
          zrX: touch.x,
          zrY: touch.y
        });
        handler.processGesture(wrapTouch(e), 'change');
      }
    },

    touchEnd(e) {
      if (this.chart) {
        const touch = e.changedTouches ? e.changedTouches[0] : {};
        var handler = this.chart.getZr().handler;
        handler.dispatch('mouseup', {
          zrX: touch.x,
          zrY: touch.y
        });
        handler.dispatch('click', {
          zrX: touch.x,
          zrY: touch.y
        });
        handler.processGesture(wrapTouch(e), 'end');
      }
    }
  }
});

function wrapTouch(event) {
  for (let i = 0; i < event.touches.length; ++i) {
    const touch = event.touches[i];
    touch.offsetX = touch.x;
    touch.offsetY = touch.y;
  }
  return event;
}

function compareVersion(v1, v2) {
  v1 = v1.split('.');
  v2 = v2.split('.');
  const len = Math.max(v1.length, v2.length);

  while (v1.length < len) {
    v1.push('0');
  }
  while (v2.length < len) {
    v2.push('0');
  }

  for (let i = 0; i < len; i++) {
    const num1 = parseInt(v1[i]);
    const num2 = parseInt(v2[i]);

    if (num1 > num2) {
      return 1;
    } else if (num1 < num2) {
      return -1;
    }
  }
  return 0;
} 