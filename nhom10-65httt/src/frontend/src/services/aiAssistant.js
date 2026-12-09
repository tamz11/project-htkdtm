/**
 * Service kết nối Google Gemini API phục vụ phân tích dữ liệu Hotel BI
 * Đọc khóa API từ biến môi trường VITE_GEMINI_API_KEY (tệp .env)
 */

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export function isAiConfigured() {
  return Boolean(GEMINI_API_KEY && GEMINI_API_KEY.trim().length > 0);
}

export async function analyzeHotelPerformance(metrics = [], question = '') {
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

  const userPrompt = question.trim()
    ? `Yêu cầu cụ thể của quản trị viên: ${question}`
    : 'Hãy tóm tắt tình hình kinh doanh nổi bật, chỉ ra khách sạn/giai đoạn có RevPAR tốt nhất và đề xuất 3 hành động điều chỉnh giá phòng hoặc tối ưu công suất.';

  const prompt = [
    'Bạn là chuyên gia phân tích dữ liệu kinh doanh khách sạn (Hotel Revenue & BI Analyst).',
    'Dưới đây là dữ liệu hiệu quả kinh doanh trích xuất từ hệ thống Hotel BI (đơn vị tiền tệ VNĐ):',
    JSON.stringify(summaryPayload),
    userPrompt,
    'Trình bày bằng tiếng Việt ngắn gọn, rõ ràng theo từng gạch đầu dòng với số liệu cụ thể.',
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