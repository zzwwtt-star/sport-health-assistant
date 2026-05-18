/**
 * 简易Markdown转HTML工具
 * 支持基本的Markdown语法：标题、列表、加粗、斜体、段落等
 */

function markdownToHtml(markdown) {
  if (!markdown) return '';

  // 预处理：标准化换行符
  markdown = markdown.replace(/\r\n/g, '\n');

  // 处理标题（# 到 ######）
  markdown = markdown.replace(/^######\s+(.*?)$/gm, '<h6>$1</h6>');
  markdown = markdown.replace(/^#####\s+(.*?)$/gm, '<h5>$1</h5>');
  markdown = markdown.replace(/^####\s+(.*?)$/gm, '<h4>$1</h4>');
  markdown = markdown.replace(/^###\s+(.*?)$/gm, '<h3>$1</h3>');
  markdown = markdown.replace(/^##\s+(.*?)$/gm, '<h2>$1</h2>');
  markdown = markdown.replace(/^#\s+(.*?)$/gm, '<h1>$1</h1>');

  // 处理加粗
  markdown = markdown.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  // 处理斜体
  markdown = markdown.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // 处理行内代码
  markdown = markdown.replace(/`(.*?)`/g, '<code>$1</code>');

  // 处理无序列表项，确保每个列表项单独成行
  markdown = markdown.replace(/^-\s+(.*?)$/gm, '<li>$1</li>');

  // 将连续的<li>包裹在<ul>中
  let hasReplacedList = false;
  while (markdown.match(/<li>.*?<\/li>(\s*<li>.*?<\/li>)+/s) && !hasReplacedList) {
    markdown = markdown.replace(/(<li>.*?<\/li>(\s*<li>.*?<\/li>)+)/s, '<ul>$1</ul>');
    hasReplacedList = true;
  }

  // 处理有序列表
  markdown = markdown.replace(/^\d+\.\s+(.*?)$/gm, '<li>$1</li>');

  // 处理分隔线
  markdown = markdown.replace(/^---+$/gm, '<hr />');

  // 处理段落（非标题、非列表的行）
  markdown = markdown.replace(/^(?!(#|<h|<ul|<li|<\/ul|<hr)).+$/gm, function (match) {
    if (match.trim().length === 0) return match;
    return '<p>' + match + '</p>';
  });

  // 处理换行 - 空行变成段落分隔
  markdown = markdown.replace(/\n\s*\n/g, '</p><p>');

  // 处理行内换行 - 单个换行保留
  markdown = markdown.replace(/([^>\n])\n([^<])/g, '$1<br/>$2');

  return markdown;
}

// 添加自定义样式到HTML
function applyCustomStyles(html) {
  // 标题样式
  html = html.replace(/<h1>/g, '<h1 style="font-size:40rpx;color:#1aad19;margin:30rpx 0 20rpx;font-weight:bold;text-align:center;padding-bottom:20rpx;border-bottom:1px solid #eee;">');
  html = html.replace(/<h2>/g, '<h2 style="font-size:34rpx;color:#1aad19;margin:40rpx 0 16rpx;font-weight:bold;padding-bottom:10rpx;border-bottom:1px solid #f0f0f0;">');
  html = html.replace(/<h3>/g, '<h3 style="font-size:30rpx;color:#333;margin:24rpx 0 12rpx;font-weight:bold;">');
  html = html.replace(/<h4>/g, '<h4 style="font-size:28rpx;color:#333;margin:20rpx 0 10rpx;font-weight:bold;">');

  // 段落样式
  html = html.replace(/<p>/g, '<p style="font-size:28rpx;color:#333;line-height:1.8;margin:16rpx 0;word-wrap:break-word;">');

  // 列表样式
  html = html.replace(/<ul>/g, '<ul style="padding-left:30rpx;margin:20rpx 0;">');
  html = html.replace(/<li>/g, '<li style="font-size:28rpx;color:#333;margin:12rpx 0;line-height:1.6;position:relative;padding-left:10rpx;">');

  // 水平线
  html = html.replace(/<hr \/>/g, '<hr style="border:none;border-top:1px solid #eee;margin:30rpx 0;" />');

  // 换行
  html = html.replace(/<br\/>/g, '<br style="line-height:1.8;" />');

  // 其他元素样式
  html = html.replace(/<code>/g, '<code style="background:#f5f5f5;padding:4rpx 8rpx;border-radius:4rpx;font-family:monospace;font-size:24rpx;">');
  html = html.replace(/<strong>/g, '<strong style="font-weight:bold;">');
  html = html.replace(/<em>/g, '<em style="font-style:italic;">');

  return html;
}

module.exports = {
  markdownToHtml,
  applyCustomStyles
}; 