import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useHotelData } from '../data/HotelDataProvider';
import { analyzeHotelPerformance, isAiConfigured } from '../services/aiAssistant';
import { buildAiBenchmarkSummary } from '../services/kpiInsights';

export default function AiInsightsPanel() {
  const { hotels, priceRecords, performanceRecords } = useHotelData();
  const [question, setQuestion] = useState('');
  const [insight, setInsight] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const ready = isAiConfigured();
  const hasSourceData = hotels.length > 0 || priceRecords.length > 0 || performanceRecords.length > 0;

  async function handleAnalyze(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = buildAiBenchmarkSummary(hotels, priceRecords, performanceRecords);
      const result = await analyzeHotelPerformance(payload, question);
      setInsight(result);
    } catch (err) {
      setError(err.message || 'Không thể phân tích dữ liệu bằng AI.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel panel-full">
      <div className="panel-heading">
        <div>
          <h2>Trợ lý phân tích dữ liệu Gemini AI</h2>
          <p>Đánh giá biến động giá phòng, công suất và đề xuất tối ưu RevPAR từ dữ liệu Supabase</p>
        </div>
        <button
          type="button"
          className="button button-primary"
          disabled={!ready || !hasSourceData || loading}
          onClick={handleAnalyze}
        >
          <Sparkles size={15} />
          {loading ? 'Đang phân tích...' : 'Phân tích ngay'}
        </button>
      </div>

      {!ready && (
        <div className="read-only-note">
          Chưa cấu hình <code>VITE_GEMINI_API_KEY</code> trong tệp <code>.env</code> của frontend.
        </div>
      )}

      <form onSubmit={handleAnalyze} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
        <input
          className="filter-input"
          style={{ flex: 1 }}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Nhập câu hỏi phân tích (vd: Khách sạn nào cần điều chỉnh giá cuối tuần?)..."
          disabled={!ready || loading}
        />
      </form>

      {error && <div className="auth-error" role="alert">{error}</div>}

      {insight ? (
        <div style={{ whiteSpace: 'pre-line', lineHeight: 1.6, fontSize: '14px' }}>{insight}</div>
      ) : (
        <div className="empty-state">
          Nhấn &ldquo;Phân tích ngay&rdquo; để nhận báo cáo tóm tắt và khuyến nghị giá phòng từ AI.
        </div>
      )}
    </section>
  );
}