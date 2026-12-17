import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Download, Info, SlidersHorizontal } from 'lucide-react';
import { useHotelData } from '../data/HotelDataProvider';
import {
  buildCorrelationMatrix,
  buildHotelMetricRows,
  buildHotelMonthRows,
  calculatePearson,
  clusterHotels,
  DECISION_CRITERIA,
  getPerformanceMonthKeys,
  rankHotelsTopsis,
} from '../services/decisionAnalytics';
import './decisionAnalytics.css';

const METRICS = {
  adr: { label: 'ADR', short: 'ADR (triệu ₫)', format: (value) => `${formatNumber(value / 1e6, 2)} tr ₫` },
  occupancy: { label: 'Công suất', short: 'Công suất (%)', format: (value) => `${formatNumber(value, 1)}%` },
  revpar: { label: 'RevPAR', short: 'RevPAR (triệu ₫)', format: (value) => `${formatNumber(value / 1e6, 2)} tr ₫` },
  revenue: { label: 'Doanh thu', short: 'Doanh thu (tỷ ₫)', format: (value) => `${formatNumber(value / 1e9, 2)} tỷ ₫` },
};
const CLUSTER_COLORS = ['#2878d0', '#0d9b84', '#df8b22', '#9c62c7', '#dd5b67', '#5d718d'];
const DEFAULT_FEATURES = ['adr', 'occupancy', 'revpar'];
const DEFAULT_WEIGHTS = { adr: 25, occupancy: 25, revpar: 25, revenue: 25 };

function formatNumber(value, digits = 0) {
  return Number(value || 0).toLocaleString('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function exportCsv(filename, rows) {
  const content = `\uFEFF${rows.map((row) => row.map((cell) =>
    `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PageTitle({ eyebrow, title, description }) {
  return <div className="decision-title">
    <div><span>{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
  </div>;
}

function SharedFilters({ cities, stars, selectedCity, setSelectedCity, selectedStars, setSelectedStars, period, setPeriod, includeEstimated, setIncludeEstimated, monthCount }) {
  return <section className="decision-filters" aria-label="Bộ lọc phân tích">
    <label><span>Thành phố</span><select value={selectedCity} onChange={(event) => setSelectedCity(event.target.value)}>
      <option value="Tất cả">Tất cả thành phố</option>{cities.map((city) => <option key={city}>{city}</option>)}
    </select></label>
    <label><span>Hạng sao</span><select value={selectedStars} onChange={(event) => setSelectedStars(event.target.value)}>
      <option value="Tất cả">Tất cả hạng sao</option>{stars.map((value) => <option key={value} value={value}>{value} sao</option>)}
    </select></label>
    <label><span>Khoảng thời gian</span><select value={period} onChange={(event) => setPeriod(event.target.value)}>
      <option value="3">3 tháng gần nhất</option><option value="6">6 tháng gần nhất</option>
      <option value="12">12 tháng gần nhất</option><option value="all">Toàn bộ ({monthCount} tháng)</option>
    </select></label>
    <label className="decision-estimates"><input type="checkbox" checked={includeEstimated} onChange={(event) => setIncludeEstimated(event.target.checked)} />
      Bao gồm dữ liệu ước tính</label>
  </section>;
}

function MetricTable({ rows, columns, emptyMessage }) {
  if (!rows.length) return <div className="decision-empty">{emptyMessage}</div>;
  return <div className="decision-table-wrap"><table className="decision-table">
    <thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={`${row.hotelId}-${row.month || ''}-${row.rank || row.cluster || ''}`}>
      {columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}
    </tr>)}</tbody>
  </table></div>;
}

function ScatterTooltip({ active, payload, metricX, metricY }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return <div className="decision-tooltip"><b>{row.hotel}</b>
    <span>{metricX}: {formatNumber(row.x, 2)}</span><span>{metricY}: {formatNumber(row.y, 1)}</span>
  </div>;
}

function ClusterAnalysis({ rows, hotels, clusterCount, setClusterCount, features, setFeatures }) {
  const result = useMemo(() => clusterHotels(rows, clusterCount, features), [rows, clusterCount, features]);
  const toggleFeature = (key) => setFeatures((current) => current.includes(key)
    ? current.filter((item) => item !== key)
    : [...current, key]);
  const tableRows = result.items.map((row) => ({
    ...row,
    hotelName: hotels.find((hotel) => hotel.id === row.hotelId)?.name || row.hotel,
  }));
  const columns = [
    { key: 'cluster', label: 'Cụm' },
    { key: 'hotel', label: 'Khách sạn', render: (row) => <Link to={`/hotels/${row.hotelId}`}>{row.hotelName}</Link> },
    { key: 'city', label: 'Thành phố' },
    { key: 'adr', label: 'ADR', render: (row) => METRICS.adr.format(row.adr) },
    { key: 'occupancy', label: 'Công suất', render: (row) => METRICS.occupancy.format(row.occupancy) },
    { key: 'revpar', label: 'RevPAR', render: (row) => METRICS.revpar.format(row.revpar) },
  ];

  return <>
    <section className="decision-controls">
      <label><span>Số cụm K</span><select value={clusterCount} onChange={(event) => setClusterCount(Number(event.target.value))}>
        {[2, 3, 4, 5, 6].map((value) => <option key={value} value={value}>{value} cụm</option>)}
      </select></label>
      <fieldset><legend>Chỉ số phân cụm (Min–Max)</legend>{Object.entries(METRICS).filter(([key]) => key !== 'revenue').map(([key, metric]) =>
        <label className="decision-check" key={key}><input type="checkbox" checked={features.includes(key)} onChange={() => toggleFeature(key)} />{metric.label}</label>)}
      </fieldset>
      <span className="decision-count">{rows.length} khách sạn đủ dữ liệu</span>
    </section>
    {result.ready ? <>
      <div className="decision-kpis">
        <div><span>Số khách sạn</span><b>{result.items.length}</b></div>
        <div><span>Số cụm</span><b>{result.clusters.filter((cluster) => cluster.count).length}</b></div>
        <div><span>SSE (đã chuẩn hóa)</span><b>{formatNumber(result.sse, 3)}</b></div>
        <div><span>Silhouette trung bình</span><b>{result.silhouette === null ? '—' : formatNumber(result.silhouette, 3)}</b></div>
      </div>
      <div className="decision-grid">
        <section className="decision-panel"><div className="decision-panel-title"><h2>Phân bố cụm</h2><p>ADR và công suất được dùng làm hai trục trực quan; K-Means tính theo toàn bộ chỉ số đã chọn.</p></div>
          <div className="decision-chart"><ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 16, right: 20, bottom: 20, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" dataKey="x" name="ADR" unit=" triệu ₫" tickFormatter={(value) => formatNumber(value, 1)} label={{ value: 'ADR (triệu ₫)', position: 'insideBottom', offset: -12 }} />
              <YAxis type="number" dataKey="y" name="Công suất" unit="%" domain={[0, 100]} label={{ value: 'Công suất (%)', angle: -90, position: 'insideLeft' }} />
              <Tooltip content={<ScatterTooltip metricX="ADR (triệu ₫)" metricY="Công suất (%)" />} />
              {result.clusters.map((cluster, index) => <Scatter key={cluster.id} name={`Cụm ${cluster.id}`} data={cluster.members.map((row) => ({
                ...row, x: row.adr / 1e6, y: row.occupancy,
              }))} fill={CLUSTER_COLORS[index % CLUSTER_COLORS.length]} />)}
            </ScatterChart>
          </ResponsiveContainer></div>
          <div className="decision-cluster-legend">{result.clusters.filter((cluster) => cluster.count).map((cluster, index) =>
            <span key={cluster.id}><i style={{ background: CLUSTER_COLORS[index % CLUSTER_COLORS.length] }} />Cụm {cluster.id}: {cluster.count} khách sạn · RevPAR TB {METRICS.revpar.format(cluster.revpar)}</span>)}</div>
        </section>
        <section className="decision-panel"><div className="decision-panel-title"><h2>Đặc trưng cụm</h2><p>Giá trị trung bình theo từng cụm trong kỳ lọc.</p></div>
          <MetricTable rows={result.clusters.filter((cluster) => cluster.count)} columns={[
            { key: 'id', label: 'Cụm' }, { key: 'count', label: 'Số KS' },
            { key: 'adr', label: 'ADR TB', render: (row) => METRICS.adr.format(row.adr) },
            { key: 'occupancy', label: 'Công suất TB', render: (row) => METRICS.occupancy.format(row.occupancy) },
            { key: 'revpar', label: 'RevPAR TB', render: (row) => METRICS.revpar.format(row.revpar) },
          ]} emptyMessage="Không có cụm phù hợp." />
        </section>
      </div>
      <section className="decision-panel"><div className="decision-panel-title"><h2>Danh sách thành viên cụm</h2><button className="decision-export" onClick={() => exportCsv('phan-cum-khach-san.csv', [
        ['Cụm', 'Khách sạn', 'Thành phố', 'ADR', 'Công suất (%)', 'RevPAR', 'Doanh thu'],
        ...tableRows.map((row) => [row.cluster, row.hotelName, row.city, row.adr, row.occupancy, row.revpar, row.revenue]),
      ])}><Download size={15} />Xuất CSV</button></div>
        <MetricTable rows={tableRows} columns={columns} emptyMessage={result.reason || 'Chưa có khách sạn đủ dữ liệu.'} />
      </section>
    </> : <div className="decision-empty">{result.reason}</div>}
    <div className="decision-note"><Info size={16} />K-Means là thuật toán phân nhóm không giám sát, không dự báo kết quả kinh doanh. Chỉ khách sạn có đủ dữ liệu cho toàn bộ các tháng đã chọn mới được so sánh. SSE giảm khi tăng K; Silhouette gần 1 thường cho thấy cụm tách biệt hơn. Kết quả phụ thuộc vào kỳ và chỉ số được chọn.</div>
  </>;
}

function RankingAnalysis({ rows, hotels, weights, setWeights, sensitivity, setSensitivity }) {
  const result = useMemo(() => rankHotelsTopsis(rows, weights, sensitivity), [rows, weights, sensitivity]);
  const adjustedRanks = new Map(result.sensitivityItems.map((item) => [item.hotelId, item.rank]));
  const tableRows = result.items.map((row) => ({
    ...row,
    hotelName: hotels.find((hotel) => hotel.id === row.hotelId)?.name || row.hotel,
    adjustedRank: adjustedRanks.get(row.hotelId) ?? null,
  }));
  const columns = [
    { key: 'rank', label: 'Hạng' },
    { key: 'hotel', label: 'Khách sạn', render: (row) => <Link to={`/hotels/${row.hotelId}`}>{row.hotelName}</Link> },
    { key: 'city', label: 'Thành phố' },
    { key: 'score', label: 'Điểm TOPSIS', render: (row) => formatNumber(row.score, 4) },
    { key: 'adr', label: 'ADR', render: (row) => METRICS.adr.format(row.adr) },
    { key: 'occupancy', label: 'Công suất', render: (row) => METRICS.occupancy.format(row.occupancy) },
    { key: 'revpar', label: 'RevPAR', render: (row) => METRICS.revpar.format(row.revpar) },
    { key: 'adjustedRank', label: 'Hạng khi đổi trọng số', render: (row) => row.adjustedRank ? `${row.adjustedRank} (${row.adjustedRank - row.rank > 0 ? '+' : ''}${row.adjustedRank - row.rank})` : '—' },
  ];

  return <>
    <section className="decision-panel decision-weight-panel"><div className="decision-panel-title"><div><h2>Trọng số tiêu chí</h2><p>TOPSIS tự chuẩn hóa các trọng số về tổng 100% trước khi tính điểm.</p></div></div>
      <div className="decision-weight-grid">{DECISION_CRITERIA.map(({ key, label }) => <label key={key}>
        <span>{label}<b>{formatNumber(result.weights[key] * 100, 0)}%</b></span>
        <input type="range" min="0" max="100" step="1" value={weights[key]} onChange={(event) => setWeights((current) => ({ ...current, [key]: Number(event.target.value) }))} aria-label={`Trọng số ${label}`} />
      </label>)}</div>
      <label className="decision-sensitivity"><span><SlidersHorizontal size={15} />Tăng trọng số tiêu chí để kiểm tra độ nhạy (+10 điểm %)</span>
        <select value={sensitivity} onChange={(event) => setSensitivity(event.target.value)}>
          <option value="">Không kiểm tra</option>{DECISION_CRITERIA.map((criterion) => <option key={criterion.key} value={criterion.key}>{criterion.label}</option>)}
        </select>
      </label>
    </section>
    <div className="decision-kpis">
      <div><span>Khách sạn xếp hạng</span><b>{result.items.length}</b></div>
      <div><span>Tiêu chí</span><b>{DECISION_CRITERIA.length}</b></div>
      <div><span>Khách sạn dẫn đầu</span><b>{result.items[0]?.hotel || '—'}</b></div>
      <div><span>Điểm TOPSIS cao nhất</span><b>{result.items.length ? formatNumber(result.items[0].score, 4) : '—'}</b></div>
    </div>
    <section className="decision-panel"><div className="decision-panel-title"><div><h2>Bảng xếp hạng TOPSIS</h2><p>Điểm gần 1 hơn thể hiện phương án gần nghiệm lý tưởng tốt và xa nghiệm lý tưởng xấu hơn.</p></div>
      <button className="decision-export" onClick={() => exportCsv('xep-hang-topsis.csv', [
        ['Hạng', 'Khách sạn', 'Thành phố', 'Điểm TOPSIS', 'ADR', 'Công suất (%)', 'RevPAR', 'Doanh thu', 'Hạng độ nhạy'],
        ...tableRows.map((row) => [row.rank, row.hotelName, row.city, row.score, row.adr, row.occupancy, row.revpar, row.revenue, row.adjustedRank]),
      ])}><Download size={15} />Xuất CSV</button></div>
      <MetricTable rows={tableRows} columns={columns} emptyMessage="Chưa có khách sạn đủ dữ liệu để xếp hạng." />
    </section>
    <div className="decision-note"><Info size={16} />Chỉ khách sạn có đủ dữ liệu trong toàn bộ kỳ lọc và đủ cả bốn tiêu chí mới được xếp hạng. Các chỉ số doanh thu, ADR, công suất và RevPAR có quan hệ công thức với nhau. Trọng số nên được chọn theo mục tiêu quản trị; TOPSIS chỉ hỗ trợ so sánh, không thay thế quyết định đầu tư.</div>
  </>;
}

function CorrelationAnalysis({ rows, hotels, observations, setObservations, xKey, setXKey, yKey, setYKey }) {
  const selectedRows = observations === 'hotel-month' ? rows.months : rows.hotels;
  const matrix = useMemo(() => buildCorrelationMatrix(selectedRows), [selectedRows]);
  const correlation = useMemo(() => calculatePearson(selectedRows, xKey, yKey), [selectedRows, xKey, yKey]);
  const scatterRows = selectedRows.filter((row) => Number.isFinite(Number(row[xKey])) && Number.isFinite(Number(row[yKey])))
    .map((row) => ({
      ...row,
      x: xKey === 'occupancy' ? Number(row[xKey]) : Number(row[xKey]) / 1e6,
      y: yKey === 'occupancy' ? Number(row[yKey]) : Number(row[yKey]) / 1e6,
    }));
  const chartX = METRICS[xKey].short;
  const chartY = METRICS[yKey].short;
  const hotelName = (row) => hotels.find((hotel) => hotel.id === row.hotelId)?.name || row.hotel;
  const csvRows = [
    ['Chỉ số', ...Object.keys(METRICS).map((key) => METRICS[key].label)],
    ...matrix.map((row) => [METRICS[row.key].label, ...row.values.map((cell) => cell.r ?? 'Không xác định')]),
  ];

  return <>
    <section className="decision-controls">
      <label><span>Đơn vị quan sát</span><select value={observations} onChange={(event) => setObservations(event.target.value)}>
        <option value="hotel">Một dòng / khách sạn (tổng hợp kỳ)</option>
        <option value="hotel-month">Một dòng / khách sạn-tháng</option>
      </select></label>
      <label><span>Trục X</span><select value={xKey} onChange={(event) => setXKey(event.target.value)}>
        {Object.keys(METRICS).map((key) => <option key={key} value={key}>{METRICS[key].label}</option>)}
      </select></label>
      <label><span>Trục Y</span><select value={yKey} onChange={(event) => setYKey(event.target.value)}>
        {Object.keys(METRICS).map((key) => <option key={key} value={key}>{METRICS[key].label}</option>)}
      </select></label>
      <span className="decision-count">{selectedRows.length} quan sát</span>
    </section>
    <div className="decision-kpis">
      <div><span>Hệ số Pearson (r)</span><b>{correlation.r === null ? 'Không xác định' : formatNumber(correlation.r, 4)}</b></div>
      <div><span>Số cặp hợp lệ (n)</span><b>{correlation.n}</b></div>
      <div><span>Hai biến đang so sánh</span><b>{METRICS[xKey].label} × {METRICS[yKey].label}</b></div>
      <div><span>Mức độ tuyến tính</span><b>{correlation.r === null ? 'Chưa đủ dữ liệu' : Math.abs(correlation.r) >= 0.7 ? 'Mạnh' : Math.abs(correlation.r) >= 0.4 ? 'Trung bình' : 'Yếu'}</b></div>
    </div>
    <div className="decision-grid">
      <section className="decision-panel"><div className="decision-panel-title"><div><h2>Ma trận tương quan Pearson</h2><p>Ô màu đậm thể hiện |r| lớn; n tối thiểu là 3 cặp hợp lệ.</p></div>
        <button className="decision-export" onClick={() => exportCsv('ma-tran-tuong-quan.csv', csvRows)}><Download size={15} />Xuất CSV</button></div>
        <div className="decision-matrix-wrap"><table className="decision-matrix"><thead><tr><th></th>{Object.keys(METRICS).map((key) => <th key={key}>{METRICS[key].label}</th>)}</tr></thead>
          <tbody>{matrix.map((row) => <tr key={row.key}><th>{METRICS[row.key].label}</th>{row.values.map((cell) =>
            <td key={cell.key} title={`n = ${cell.n}`} style={cell.r === null ? undefined : { backgroundColor: `rgba(40, 120, 208, ${Math.abs(cell.r) * 0.24})` }}>
              {cell.r === null ? '—' : formatNumber(cell.r, 2)}<small>n={cell.n}</small>
            </td>)}</tr>)}</tbody></table></div>
      </section>
      <section className="decision-panel"><div className="decision-panel-title"><h2>Biểu đồ phân tán</h2><p>{chartX} so với {chartY}</p></div>
        <div className="decision-chart"><ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 16, right: 18, bottom: 24, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" dataKey="x" name={chartX} label={{ value: chartX, position: 'insideBottom', offset: -14 }} />
            <YAxis type="number" dataKey="y" name={chartY} label={{ value: chartY, angle: -90, position: 'insideLeft' }} />
            <Tooltip content={<ScatterTooltip metricX={chartX} metricY={chartY} />} />
            <Scatter name="Quan sát" data={scatterRows} fill="#2878d0" />
          </ScatterChart>
        </ResponsiveContainer></div>
      </section>
    </div>
    <section className="decision-panel"><div className="decision-panel-title"><div><h2>Các điểm dữ liệu</h2><p>Chọn chế độ khách sạn-tháng để quan sát độ phân tán theo thời gian.</p></div></div>
      <MetricTable rows={selectedRows} columns={[
        { key: 'month', label: 'Tháng', render: (row) => row.month || 'Toàn kỳ' },
        { key: 'hotel', label: 'Khách sạn', render: (row) => <Link to={`/hotels/${row.hotelId}`}>{hotelName(row)}</Link> },
        { key: 'city', label: 'Thành phố' },
        { key: xKey, label: METRICS[xKey].label, render: (row) => row[xKey] === null ? '—' : METRICS[xKey].format(row[xKey]) },
        { key: yKey, label: METRICS[yKey].label, render: (row) => row[yKey] === null ? '—' : METRICS[yKey].format(row[yKey]) },
      ]} emptyMessage="Chưa có đủ dữ liệu vận hành." />
    </section>
    <div className="decision-note"><Info size={16} />Tương quan không chứng minh quan hệ nhân quả. ADR, công suất, RevPAR và doanh thu có thể phụ thuộc lẫn nhau; kết quả thay đổi theo kỳ, bộ lọc và cách chọn đơn vị quan sát.</div>
  </>;
}

export default function DecisionAnalyticsPage({ mode }) {
  const { hotels, performanceRecords } = useHotelData();
  const [selectedCity, setSelectedCity] = useState('Tất cả');
  const [selectedStars, setSelectedStars] = useState('Tất cả');
  const [period, setPeriod] = useState('12');
  const [includeEstimated, setIncludeEstimated] = useState(true);
  const [clusterCount, setClusterCount] = useState(3);
  const [features, setFeatures] = useState(DEFAULT_FEATURES);
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [sensitivity, setSensitivity] = useState('occupancy');
  const [observations, setObservations] = useState('hotel');
  const [xKey, setXKey] = useState('adr');
  const [yKey, setYKey] = useState('occupancy');

  const monthKeys = useMemo(() => getPerformanceMonthKeys(performanceRecords), [performanceRecords]);
  const selectedMonths = period === 'all' ? monthKeys : monthKeys.slice(-Number(period));
  const cities = useMemo(() => [...new Set(hotels.map((hotel) => hotel.city).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'vi')), [hotels]);
  const stars = useMemo(() => [...new Set(hotels.map((hotel) => Number(hotel.stars)).filter((value) => value > 0))]
    .sort((a, b) => a - b), [hotels]);
  const filterOptions = useMemo(() => ({
    city: selectedCity,
    stars: selectedStars,
    months: selectedMonths,
    includeEstimated,
  }), [selectedCity, selectedStars, selectedMonths, includeEstimated]);
  const hotelRows = useMemo(
    () => buildHotelMetricRows(hotels, performanceRecords, filterOptions),
    [hotels, performanceRecords, filterOptions],
  );
  const monthlyRows = useMemo(
    () => buildHotelMonthRows(hotels, performanceRecords, filterOptions),
    [hotels, performanceRecords, filterOptions],
  );

  const titleConfig = {
    segmentation: {
      eyebrow: 'DIAGNOSTIC BI',
      title: 'Phân cụm khách sạn K-Means',
      description: 'Nhóm các khách sạn có hồ sơ ADR, công suất và RevPAR tương đồng để hỗ trợ phân tích phân khúc.',
    },
    ranking: {
      eyebrow: 'PRESCRIPTIVE BI',
      title: 'Xếp hạng khách sạn TOPSIS',
      description: 'Xếp hạng phương án theo nhiều tiêu chí, điều chỉnh trọng số và kiểm tra mức thay đổi thứ hạng.',
    },
    correlation: {
      eyebrow: 'DIAGNOSTIC BI',
      title: 'Phân tích tương quan Pearson',
      description: 'Đo lường mức độ liên hệ tuyến tính giữa các KPI vận hành và quan sát chúng bằng ma trận, biểu đồ.',
    },
  }[mode];

  return <div className="decision-page">
    <PageTitle {...titleConfig} />
    <SharedFilters
      cities={cities}
      stars={stars}
      selectedCity={selectedCity}
      setSelectedCity={setSelectedCity}
      selectedStars={selectedStars}
      setSelectedStars={setSelectedStars}
      period={period}
      setPeriod={setPeriod}
      includeEstimated={includeEstimated}
      setIncludeEstimated={setIncludeEstimated}
      monthCount={monthKeys.length}
    />
    {mode === 'segmentation' && <ClusterAnalysis rows={hotelRows} hotels={hotels} clusterCount={clusterCount} setClusterCount={setClusterCount} features={features} setFeatures={setFeatures} />}
    {mode === 'ranking' && <RankingAnalysis rows={hotelRows} hotels={hotels} weights={weights} setWeights={setWeights} sensitivity={sensitivity} setSensitivity={setSensitivity} />}
    {mode === 'correlation' && <CorrelationAnalysis rows={{ hotels: hotelRows, months: monthlyRows }} hotels={hotels} observations={observations} setObservations={setObservations} xKey={xKey} setXKey={setXKey} yKey={yKey} setYKey={setYKey} />}
  </div>;
}
