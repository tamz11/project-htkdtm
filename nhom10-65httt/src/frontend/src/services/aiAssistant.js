/**
 * Service kết nối Google Gemini API phục vụ phân tích dữ liệu Hotel BI
 * Đọc khóa API từ biến môi trường VITE_GEMINI_API_KEY (tệp .env)
 */

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export function isAiConfigured() {
  return Boolean(GEMINI_API_KEY && GEMINI_API_KEY.trim().length > 0);
}

export async function analyzeHotelPerformance(metrics = [], question = '', role = 'user') {
  if (!isAiConfigured()) {
    throw new Error('Chưa cấu hình VITE_GEMINI_API_KEY trong tệp .env của frontend.');
  }

  const summaryPayload = metrics.slice(0, 15).map((item) => ({
    name: item.hotel || item.month || 'N/A',
    city: item.city || '',
    adr: item.adr || item.avgPrice || 0,
    occupancy: item.occupancy || 0,
    revpar: item.revpar || 0,
    revenue: item.revenue || 0,
  }));

  const isAdmin = role === 'admin';
  const userPrompt = question.trim()
    ? `Yêu cầu cụ thể của ${isAdmin ? 'quản trị viên' : 'người xem phân tích'}: ${question}`
    : isAdmin
      ? 'Tập trung vào kiểm soát dữ liệu, phát hiện ngoại lệ snapshot giá, khách sạn có công suất/RevPAR bất thường và đề xuất 3 ưu tiên vận hành.'
      : 'Tập trung vào quyết định tham khảo: khách sạn đáng quan tâm, cơ hội định giá, rủi ro công suất và 3 bước hành động ngắn hạn.';

  const prompt = [
    isAdmin
      ? 'Bạn là giám sát dữ liệu và vận hành doanh thu khách sạn cho cấp quản trị.'
      : 'Bạn là trợ lý tư vấn kinh doanh khách sạn cho người dùng xem báo cáo.',
    'Dữ liệu dưới đây được trích xuất từ hệ thống Hotel BI (đơn vị tiền tệ VNĐ). Chỉ kết luận trên dữ liệu cung cấp; không suy đoán dữ liệu thiếu.',
    JSON.stringify(summaryPayload),
    userPrompt,
    isAdmin
      ? 'Trả lời theo 4 mục ngắn: "Tín hiệu dữ liệu", "Khách sạn cần ưu tiên", "Rủi ro/vấn đề", "Hành động quản trị". Mỗi mục có tối đa 3 gạch đầu dòng.'
      : 'Trả lời theo 4 mục ngắn: "Điểm đáng chú ý", "Cơ hội", "Rủi ro", "Bước tiếp theo". Mỗi mục có tối đa 3 gạch đầu dòng; ưu tiên nội dung dễ hành động.',
  ].join('\n\n');

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(GEMINI_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
      },
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `Lỗi kết nối Gemini API (HTTP ${response.status})`);
  }

  const data = await response.json();
  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!reply) {
    throw new Error('AI không trả về nội dung phân tích.');
  }

  return reply.trim();
}