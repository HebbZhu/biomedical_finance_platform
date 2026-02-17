import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * 将指定的 DOM 元素导出为 PDF
 * @param elementId 要导出的 DOM 元素 ID
 * @param fileName 导出的文件名
 */
export const exportToPdf = async (elementId: string, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found`);
    return;
  }

  try {
    // 1. 捕获 DOM 为 Canvas
    const canvas = await html2canvas(element, {
      scale: 2, // 提高清晰度
      useCORS: true, // 允许跨域图片
      logging: false,
      backgroundColor: '#ffffff', // 确保背景为白色
    });

    // 2. 计算 PDF 尺寸
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;

    // 3. 分页处理 (如果内容超过一页)
    let heightLeft = imgHeight;
    let position = 0;

    // 第一页
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight;

    // 后续页
    while (heightLeft > 0) {
      position = heightLeft - imgHeight; // 向上移动图片位置
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;
    }

    // 4. 保存文件
    pdf.save(`${fileName}.pdf`);
  } catch (error) {
    console.error('PDF export failed:', error);
    throw error;
  }
};
