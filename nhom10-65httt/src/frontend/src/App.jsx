import React, { useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Activity, Bell, Building2, CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  ChevronsLeft, CircleHelp, Download, FileBarChart2, Filter, LayoutDashboard, LogOut,
  Menu, Pencil, Plus, Search, Settings, Shield, Star, TableProperties, Target, Trash2,
  TrendingUp, Upload, Users,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { months } from './data';
import AuthPage from './auth/AuthPage';
import { useAuth } from './auth/AuthContext';
import { useHotelData } from './data/HotelDataProvider';
import { supabase } from './services/supabase';
import PriceImportDialog from './components/PriceImportDialog';

const money = (value) => new Intl.NumberFormat('vi-VN').format(value || 0);
const compactMoney = (value) => `${(value / 1000000).toFixed(1)} tr`;
const compactRevenue = (value) => `${(value / 1000000000).toFixed(1)} tỷ`;
const ESTIMATED_FIELD_LABELS = {
  area: 'khu vực',
  stars: 'hạng sao',
  rating: 'điểm đánh giá',
  room_types: 'loại phòng',
};
const showEstimateLabels = import.meta.env.PROD;
const displaySource = (source) =>
  showEstimateLabels || !source?.startsWith('ƯỚC TÍNH') ? source : '—';
const NAV = [
  { label: 'Tổng quan', path: '/', icon: LayoutDashboard },
  { label: 'Phân tích giá phòng', path: '/prices', icon: TrendingUp },
  { label: 'Phân tích doanh thu', path: '/revenue', icon: FileBarChart2 },
  { label: 'Hiệu quả kinh doanh', path: '/performance', icon: Target },
  { label: 'Phân tích khách sạn', path: '/hotels', icon: Building2 },
  { label: 'So sánh cạnh tranh', path: '/competitors', icon: Activity },
  { label: 'Báo cáo thống kê', path: '/reports', icon: TableProperties },
  { label: 'Quản lý dữ liệu', path: '/data', icon: TableProperties },
];

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [period, setPeriod] = useState('12 tháng qua');
  const [toast, setToast] = useState(null);
  const { user, role, loading: authLoading, error: authError, signOut } = useAuth();
  const { source, loading, error, refresh, hotels, priceRecords, performanceRecords } = useHotelData();
  const location = useLocation();
  const currentTitle = [...NAV, { label: 'Quản lý người dùng', path: '/users' }]
    .find((item) => item.path === location.pathname)?.label || 'Chi tiết khách sạn';
  const notify = (message, type = 'success') => { setToast({ message, type }); window.setTimeout(() => setToast(null), 2800); };
  const visibleNav = role === 'admin'
    ? [...NAV, { label: 'Quản lý người dùng', path: '/users', icon: Users }]
    : NAV;
  const hasEstimates = showEstimateLabels && (
    hotels.some((hotel) => hotel.estimatedFields?.length)
    || priceRecords.some((record) => record.source?.startsWith('ƯỚC TÍNH'))
    || performanceRecords.some((record) => record.source?.startsWith('ƯỚC TÍNH'))
  );

  if (authLoading) return <div className="auth-loading">Đang khởi tạo phiên làm việc...</div>;
  if (location.pathname === '/login') return <AuthPage mode="login" />;
  if (location.pathname === '/register') return <AuthPage mode="register" />;

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className={`sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>
        <Link className="brand" to="/" aria-label="Hotel BI trang chủ">
          <span className="brand-mark"><Building2 size={20} /></span>
          <span className="brand-copy"><b>HOTEL<span>BI</span></b><small>INTELLIGENCE SUITE</small></span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Điều hướng chính">
          {visibleNav.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{path === '/' && <span className="nav-dot" />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} to="/settings"><Settings size={18} /><span>Cài đặt</span></NavLink>
          <div className="sidebar-help"><div className="help-icon"><CircleHelp size={17} /></div><div><b>Cần trợ giúp?</b><small>Khám phá hướng dẫn sử dụng</small></div><ChevronRight size={16} /></div>
          <button className="collapse-button" onClick={() => setCollapsed(!collapsed)}><ChevronsLeft size={17} /><span>Thu gọn menu</span></button>
        </div>
      </aside>
      {sidebarOpen && <button className="mobile-backdrop" aria-label="Đóng menu" onClick={() => setSidebarOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Mở menu"><Menu size={19} /></button>
          <div className="breadcrumb"><span>Hotel BI</span><ChevronRight size={14} /><b>{currentTitle}</b></div>
          <div className="topbar-actions">
            <label className="search-box"><Search size={16} /><input placeholder="Tìm khách sạn, báo cáo..." aria-label="Tìm kiếm" onKeyDown={(event) => { if (event.key === 'Enter' && event.currentTarget.value.trim()) notify(`Đã tìm kiếm: ${event.currentTarget.value}`); }} /></label>
            <label className="period-select"><CalendarDays size={15} /><select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Khoảng thời gian"><option>12 tháng qua</option><option>6 tháng qua</option><option>3 tháng qua</option><option>Năm 2025</option></select><ChevronDown size={14} /></label>
            <button className="icon-button notification-button" aria-label="Thông báo" onClick={() => notify('Bạn đang xem dữ liệu mới nhất')}><Bell size={18} /><i /></button>
            {user ? (
              <div className="user-profile">
                <div className="avatar">{(user.email || 'U').slice(0, 1).toUpperCase()}</div>
                <div className="user-copy"><b>{user.email}</b><small>{role === 'admin' ? 'Quản trị viên' : 'Người dùng'}</small></div>
                <button className="icon-button auth-logout" aria-label="Đăng xuất" onClick={() => signOut().then(() => notify('Đã đăng xuất')).catch((signOutError) => notify(signOutError.message, 'error'))}><LogOut size={15} /></button>
              </div>
            ) : (
              <div className="auth-header-actions">
                <Link className="button button-outline" to="/login">Đăng nhập</Link>
                <Link className="button button-primary" to="/register">Đăng ký</Link>
              </div>
            )}
          </div>
        </header>
        <div className="page-wrap">
          <div className="demo-banner"><Building2 size={14} /><span>{source === 'unconfigured' ? <><b>Chưa cấu hình Supabase</b> — Chưa có nguồn dữ liệu. Cấu hình biến môi trường để xem dữ liệu đã nhập.</> : <><b>Đang dùng dữ liệu Supabase</b> — Các chỉ số chỉ hiển thị khi có bản ghi nguồn tương ứng.</>}</span>{source === 'supabase' && <button className="banner-refresh" onClick={refresh}>Làm mới dữ liệu</button>}</div>
          {hasEstimates && <div className="estimate-notice">Dữ liệu được gắn nhãn ƯỚC TÍNH chỉ mang tính tham khảo, chưa được xác minh và không phải giá niêm yết.</div>}
          {authError && <div className="auth-error app-auth-error" role="alert">{authError}</div>}
          {loading ? <div className="panel data-state"><span className="loading-spinner" />Đang tải dữ liệu từ Supabase...</div>
            : error ? <div className="panel data-state error-state"><b>Không thể tải dữ liệu từ Supabase</b><span>{error}</span><button className="button button-outline" onClick={refresh}>Thử lại</button></div>
              : <Routes>
                <Route path="/" element={<Dashboard period={period} />} />
                <Route path="/prices" element={<PriceAnalysis />} />
                <Route path="/revenue" element={<RevenueAnalysis />} />
                <Route path="/performance" element={<Performance />} />
                <Route path="/hotels" element={<HotelAnalysis notify={notify} />} />
                <Route path="/hotels/:hotelId" element={<HotelDetail />} />
                <Route path="/competitors" element={<CompetitorAnalysis notify={notify} />} />
                <Route path="/reports" element={<Reports notify={notify} />} />
                <Route path="/data" element={<DataManagement notify={notify} />} />
                <Route path="/users" element={role === 'admin' ? <UserManagement notify={notify} /> : <AccessDenied />} />
                <Route path="/settings" element={<SettingsPage notify={notify} />} />
                <Route path="*" element={<Dashboard period={period} />} />
              </Routes>}
          <footer className="footer"><span>Hotel Business Intelligence <b>·</b> Hệ thống hỗ trợ quyết định kinh doanh</span><span>© 2025 Hotel BI <i />{source === 'unconfigured' ? 'Chưa cấu hình nguồn dữ liệu' : 'Nguồn dữ liệu Supabase'}</span></footer>
        </div>
      </main>
      {toast && <div className={`toast ${toast.type === 'error' ? 'toast-error' : ''}`}><span className="toast-check">{toast.type === 'error' ? '!' : '✓'}</span>{toast.message}</div>}
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
function SelectFilter({ label, value, options, onChange }) {
  return <label className="filter-field"><span>{label}</span><div className="filter-select"><select value={value} onChange={(event) => onChange(event.target.value)}><option value="Tất cả">Tất cả</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select><ChevronDown size={14} /></div></label>;
}
function Panel({ title, subtitle, action, className = '', children }) {
  return <section className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}
function ChartTooltip({ active, payload, label, currency = true }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><b>{label}</b>{payload.map((item) => <div key={item.dataKey}><i style={{ background: item.color }} />{item.name}: <strong>{currency ? money(item.value) : `${item.value}${item.unit || ''}`}</strong></div>)}</div>;
}
function ChartLegend({ entries }) { return <div className="chart-legend">{entries.map(([color, label]) => <span key={label}><i style={{ background: color }} />{label}</span>)}</div>; }

function EmptyData({ children = 'Chưa có dữ liệu nguồn để hiển thị.' }) {
  return <div className="empty-state">{children}</div>;
}

function averagePrice(records) {
  return records.length
    ? Math.round(records.reduce((sum, record) => sum + record.price, 0) / records.length)
    : null;
}

function summarizePerformance(records) {
  const total = { revenue: 0, roomsSold: 0, roomsAvailable: 0 };
  const monthly = new Map();
  const hotels = new Map();

  records.forEach((record) => {
    const month = String(record.month).slice(0, 7);
    const monthSummary = monthly.get(month) || { month, revenue: 0, roomsSold: 0, roomsAvailable: 0 };
    const hotelSummary = hotels.get(record.hotelId) || {
      hotel: record.hotel,
      city: record.city,
      revenue: 0,
      roomsSold: 0,
      roomsAvailable: 0,
    };

    [total, monthSummary, hotelSummary].forEach((summary) => {
      summary.revenue += record.roomRevenue;
      summary.roomsSold += record.roomsSold;
      summary.roomsAvailable += record.roomsAvailable;
    });

    monthly.set(month, monthSummary);
    hotels.set(record.hotelId, hotelSummary);
  });

  const withRates = (summary) => ({
    ...summary,
    adr: summary.roomsSold ? summary.revenue / summary.roomsSold : 0,
    occupancy: summary.roomsAvailable ? summary.roomsSold / summary.roomsAvailable * 100 : 0,
    revpar: summary.roomsAvailable ? summary.revenue / summary.roomsAvailable : 0,
  });

  return {
    total: withRates(total),
    monthly: [...monthly.values()].sort((first, second) => first.month.localeCompare(second.month)).map(withRates),
    hotels: [...hotels.values()].map(withRates),
  };
}

function Dashboard({ period }) {
  const { hotels, priceRecords, performanceRecords } = useHotelData();
  const monthsToShow = period === '3 tháng qua' ? 3 : period === '6 tháng qua' ? 6 : 12;
  const cutoff = new Date();
  if (period === 'Năm 2025') {
    cutoff.setFullYear(2025, 0, 1);
  } else {
    cutoff.setMonth(cutoff.getMonth() - monthsToShow);
  }
  const pricesForPeriod = priceRecords.filter((record) => {
    const capturedAt = new Date(record.capturedAt || record.date);
    return period === 'Năm 2025'
      ? capturedAt.getFullYear() === 2025
      : capturedAt >= cutoff;
  });
  const performanceForPeriod = performanceRecords.filter((record) => {
    const reportMonth = new Date(record.month);
    return period === 'Năm 2025'
      ? reportMonth.getFullYear() === 2025
      : reportMonth >= cutoff;
  });
  const performanceSummary = summarizePerformance(performanceForPeriod);
  const performanceChartData = performanceSummary.monthly.slice(-monthsToShow);
  const performancePeriodLabel = period;
  const pricesByMonth = new Map();
  pricesForPeriod.forEach((record) => {
    const month = record.date?.slice(0, 7);
    if (!month) return;
    const records = pricesByMonth.get(month) || [];
    records.push(record);
    pricesByMonth.set(month, records);
  });
  const chartData = [...pricesByMonth.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .slice(-monthsToShow)
    .map(([month, records]) => ({
      month,
      avgPrice: averagePrice(records),
    }));
  const avgPrice = averagePrice(pricesForPeriod);
  const knownStars = hotels.filter((hotel) => hotel.stars > 0);
  const segmentData = [5, 4, 3, 2, 1].map((stars, index) => ({
    name: `${stars} sao`,
    value: knownStars.length
      ? Math.round(knownStars.filter((hotel) => hotel.stars === stars).length / knownStars.length * 100)
      : 0,
    color: ['#3569e8', '#6ca6f5', '#b7d3fa', '#dce7fa', '#e9eef7'][index],
  })).filter((segment) => segment.value > 0);
  const pricesByHotel = new Map();
  priceRecords.forEach((record) => {
    const records = pricesByHotel.get(record.hotelId) || [];
    records.push(record);
    pricesByHotel.set(record.hotelId, records);
  });
  const topHotels = hotels
    .map((hotel) => ({ hotel: hotel.name, price: averagePrice(pricesByHotel.get(hotel.id) || []) }))
    .filter((hotel) => hotel.price !== null)
    .sort((first, second) => second.price - first.price)
    .slice(0, 10)
    .map((hotel) => ({ ...hotel, price: hotel.price / 1000000 }));
  const kpis = [
    { label: 'Tổng khách sạn', value: String(hotels.length), unit: 'cơ sở trong Supabase', note: 'Danh mục', icon: Building2, color: 'blue' },
    { label: 'Bản ghi giá phòng', value: String(priceRecords.length), unit: 'snapshot', note: 'Nguồn dữ liệu', icon: TableProperties, color: 'violet' },
    { label: 'Giá phòng trung bình', value: avgPrice === null ? '—' : compactMoney(avgPrice), unit: avgPrice === null ? 'Chưa có snapshot' : 'triệu VNĐ / snapshot', note: 'Đã ghi nhận', icon: TrendingUp, color: 'cyan' },
    { label: 'Doanh thu phòng', value: performanceForPeriod.length ? compactRevenue(performanceSummary.total.revenue) : '—', unit: performanceForPeriod.length ? performancePeriodLabel : 'Chưa có dữ liệu vận hành', note: 'Vận hành', icon: FileBarChart2, color: 'green' },
    { label: 'Công suất phòng', value: performanceForPeriod.length ? `${performanceSummary.total.occupancy.toFixed(1)}%` : '—', unit: 'Đêm phòng đã bán / khả dụng', note: 'Vận hành', icon: Users, color: 'orange' },
    { label: 'RevPAR', value: performanceForPeriod.length ? compactMoney(performanceSummary.total.revpar) : '—', unit: performanceForPeriod.length ? 'triệu VNĐ / đêm khả dụng' : 'Chưa có dữ liệu vận hành', note: 'Vận hành', icon: Target, color: 'pink' },
  ];
  return <>
    <PageHeading eyebrow="TỔNG QUAN KINH DOANH" title="Chào buổi sáng, Admin" description="Đây là những gì đang diễn ra với danh mục khách sạn của bạn." action={<button className="button button-outline" onClick={() => window.print()}><Download size={15} />Xuất tổng quan</button>} />
    <div className="kpi-grid">{kpis.map(({ label, value, unit, note, icon: Icon, color }) => <div className="kpi-card" key={label}><div className="kpi-top"><span>{label}</span><span className={`kpi-icon ${color}`}><Icon size={17} /></span></div><div className="kpi-value">{value}</div><div className="kpi-bottom"><span>{unit}</span><span className="trend neutral">{note}</span></div></div>)}</div>
    <div className="dashboard-grid">
      <Panel title="Xu hướng giá phòng ghi nhận" subtitle="Giá trung bình theo tháng ghi nhận · VNĐ"><ChartLegend entries={[['#3268e9', 'Giá snapshot']]} />{chartData.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#929bac', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#929bac', fontSize: 11 }} tickFormatter={(value) => `${(value / 1000000).toFixed(0)}tr`} width={38} /><Tooltip content={<ChartTooltip />} /><Line type="monotone" dataKey="avgPrice" name="Giá snapshot" stroke="#3268e9" strokeWidth={2.5} dot={{ r: 3, fill: '#fff', strokeWidth: 2 }} activeDot={{ r: 5 }} /></LineChart></ResponsiveContainer></div> : <EmptyData />}</Panel>
      <Panel title="Phân khúc khách sạn" subtitle="Chỉ các khách sạn có hạng sao được ghi nhận">{segmentData.length ? <><div className="segment-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={segmentData} dataKey="value" nameKey="name" innerRadius={57} outerRadius={80} paddingAngle={4} stroke="none">{segmentData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip formatter={(value) => `${value}%`} /></PieChart></ResponsiveContainer><div className="donut-label"><b>{knownStars.length}</b><span>có hạng sao</span></div></div><div className="segment-legend">{segmentData.map((item) => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><b>{item.value}%</b></div>)}</div></> : <EmptyData />}</Panel>
      <Panel title="Doanh thu phòng" subtitle="Tổng hợp theo tháng · VNĐ">{performanceChartData.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={performanceChartData}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={compactRevenue} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={44} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="revenue" name="Doanh thu phòng" fill="#27a77a" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu doanh thu được cung cấp.</EmptyData>}</Panel>
      <Panel title="Top khách sạn theo giá ghi nhận" subtitle="Trung bình giá snapshot · triệu VNĐ">{topHotels.length ? <div className="top-hotel-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={topHotels} layout="vertical" margin={{ left: 5, right: 12, top: 0, bottom: 0 }}><CartesianGrid stroke="#edf0f5" horizontal={false} /><XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#929bac', fontSize: 10 }} tickFormatter={(value) => `${value}tr`} /><YAxis type="category" dataKey="hotel" axisLine={false} tickLine={false} tick={{ fill: '#626d80', fontSize: 10 }} width={96} /><Tooltip formatter={(value) => [`${value} triệu VNĐ`, 'Giá snapshot']} /><Bar dataKey="price" fill="#4d7cf3" radius={[0, 4, 4, 0]} barSize={12} /></BarChart></ResponsiveContainer></div> : <EmptyData />}</Panel>
      <Panel title="Công suất phòng" subtitle="Đêm phòng đã bán / khả dụng" className="panel-full">{performanceChartData.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><LineChart data={performanceChartData}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={38} /><Tooltip formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Công suất']} /><Line dataKey="occupancy" name="Công suất phòng" stroke="#7298f5" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu công suất phòng.</EmptyData>}</Panel>
    </div>
  </>;
}

function PriceAnalysis() {
  const { priceRecords, cities, roomTypes } = useHotelData();
  const [city, setCity] = useState('Tất cả');
  const [stars, setStars] = useState('Tất cả');
  const [room, setRoom] = useState('Tất cả');
  const [month, setMonth] = useState('Tất cả');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => priceRecords.filter((row) =>
    (city === 'Tất cả' || row.city === city) &&
    (stars === 'Tất cả' || `${row.stars} sao` === stars) &&
    (room === 'Tất cả' || row.roomType === room) &&
    (month === 'Tất cả' || row.month === month) &&
    (minPrice === '' || row.price >= Number(minPrice)) &&
    (maxPrice === '' || row.price <= Number(maxPrice)) &&
    row.hotel.toLowerCase().includes(search.toLowerCase())), [city, stars, room, month, minPrice, maxPrice, search]);
  const byMonth = [...new Set(filtered.map((row) => row.date.slice(0, 7)))].sort().map((month) => ({
    month,
    price: averagePrice(filtered.filter((row) => row.date.startsWith(month))),
  }));
  const byCity = cities.map((name) => ({
    city: name.replace('TP. Hồ Chí Minh', 'TP.HCM'),
    price: averagePrice(filtered.filter((row) => row.city === name)),
  })).filter((row) => row.price !== null);
  const rows = filtered.slice((page - 1) * 10, page * 10);
  return <>
    <PageHeading eyebrow="PHÂN TÍCH GIÁ PHÒNG" title="Biến động giá phòng" description={showEstimateLabels ? 'Bản ghi có nguồn và giá ước tính đều được gắn nhãn; giá ước tính không phải giá niêm yết.' : 'Theo dõi biến động giá phòng theo thời gian.'} action={<button className="button button-outline" disabled={!filtered.length} onClick={() => exportCsv(filtered, 'hotel-bi-gia-phong.csv')}><Download size={15} />Xuất dữ liệu</button>} />
    <div className="filter-bar"><div className="filter-title"><Filter size={15} />Bộ lọc</div><SelectFilter label="Khu vực" value={city} options={cities} onChange={(value) => { setCity(value); setPage(1); }} /><SelectFilter label="Hạng sao" value={stars} options={['2 sao', '3 sao', '4 sao', '5 sao']} onChange={(value) => { setStars(value); setPage(1); }} /><SelectFilter label="Loại phòng" value={room} options={roomTypes} onChange={(value) => { setRoom(value); setPage(1); }} /><SelectFilter label="Tháng" value={month} options={months} onChange={(value) => { setMonth(value); setPage(1); }} /><label className="filter-field"><span>Giá từ (₫)</span><input className="filter-input" type="number" min="0" value={minPrice} onChange={(event) => { setMinPrice(event.target.value); setPage(1); }} placeholder="Tối thiểu" /></label><label className="filter-field"><span>Giá đến (₫)</span><input className="filter-input" type="number" min="0" value={maxPrice} onChange={(event) => { setMaxPrice(event.target.value); setPage(1); }} placeholder="Tối đa" /></label><div className="filter-count">{filtered.length} bản ghi</div></div>
    <div className="price-chart-grid">
      <Panel title="Giá phòng trung bình theo tháng" subtitle="VNĐ / snapshot">{byMonth.length ? <div className="chart-area medium-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={byMonth} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(0)}tr`} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={34} /><Tooltip content={<ChartTooltip />} /><Line dataKey="price" name="Giá snapshot" stroke="#3268e9" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div> : <EmptyData />}</Panel>
      <Panel title="Giá phòng theo khu vực" subtitle="VNĐ / snapshot">{byCity.length ? <div className="chart-area medium-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={byCity} margin={{ top: 10, right: 5, left: 0, bottom: 0 }}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="city" tick={{ fontSize: 9, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(0)}tr`} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={34} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="price" name="Giá snapshot" fill="#7298f5" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyData />}</Panel>
    </div>
    <Panel title="Dữ liệu giá phòng chi tiết" subtitle="Snapshot lấy từ Supabase; giá trị/đêm cần được xác nhận theo cách thu thập" action={<label className="table-search"><Search size={14} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Tìm khách sạn..." /></label>}>
      <div className="table-wrap"><table><thead><tr><th>KHÁCH SẠN</th><th>ĐỊA ĐIỂM</th><th>HẠNG</th><th>LOẠI PHÒNG</th><th>GIÁ SNAPSHOT</th><th>NGÀY LƯU TRÚ</th><th>NGÀY GHI NHẬN</th><th>NGUỒN</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><b>{row.hotel}</b></td><td>{row.city}</td><td>{row.stars ? <span className="stars">{'★'.repeat(row.stars)}</span> : '—'}</td><td>{row.roomType}</td><td className="money-cell">{money(row.price)} ₫</td><td>{row.stayDate || '—'}</td><td>{row.date}</td><td><span className="source-tag">{displaySource(row.source)}</span></td></tr>)}</tbody></table>{rows.length === 0 && <div className="empty-state">Không tìm thấy dữ liệu phù hợp với bộ lọc.</div>}</div><Pagination page={page} total={filtered.length} onChange={setPage} />
    </Panel>
  </>;
}

function RevenueAnalysis() {
  const { performanceRecords } = useHotelData();
  const { total, monthly, hotels } = summarizePerformance(performanceRecords);
  const topHotels = [...hotels].sort((first, second) => second.revenue - first.revenue).slice(0, 10);
  const averageMonthlyRevenue = monthly.length ? total.revenue / monthly.length : 0;

  return <>
    <PageHeading eyebrow="PHÂN TÍCH DOANH THU" title="Tổng quan doanh thu" description={showEstimateLabels ? 'Dữ liệu doanh thu ước tính để minh họa, không phải số liệu vận hành thực.' : 'Tổng hợp doanh thu phòng theo tháng và khách sạn.'} />
    <div className="metric-strip">
      <Metric label="Tổng doanh thu" value={performanceRecords.length ? compactRevenue(total.revenue) : '—'} note="12 tháng gần nhất" />
      <Metric label="Doanh thu trung bình / tháng" value={monthly.length ? compactRevenue(averageMonthlyRevenue) : '—'} note="Theo tháng có dữ liệu" />
      <Metric label="Đêm phòng đã bán" value={performanceRecords.length ? money(total.roomsSold) : '—'} note="Room-night" />
      <Metric label="Khách sạn có dữ liệu" value={String(hotels.length)} note="Cơ sở trong báo cáo" />
    </div>
    <div className="dashboard-grid">
      <Panel title="Doanh thu theo tháng" subtitle="Tổng doanh thu phòng · VNĐ" className="panel-large">
        {monthly.length ? <div className="chart-area tall-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthly}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={compactRevenue} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={44} /><Tooltip content={<ChartTooltip />} /><Line dataKey="revenue" name="Doanh thu phòng" stroke="#3268e9" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu doanh thu phòng.</EmptyData>}
      </Panel>
      <Panel title="Top khách sạn theo doanh thu" subtitle="Tổng doanh thu trong kỳ">
        {topHotels.length ? <div className="top-hotel-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={topHotels} layout="vertical" margin={{ left: 5, right: 12, top: 0, bottom: 0 }}><CartesianGrid stroke="#edf0f5" horizontal={false} /><XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#929bac', fontSize: 10 }} tickFormatter={compactRevenue} /><YAxis type="category" dataKey="hotel" axisLine={false} tickLine={false} tick={{ fill: '#626d80', fontSize: 10 }} width={108} /><Tooltip formatter={(value) => [`${money(value)} ₫`, 'Doanh thu phòng']} /><Bar dataKey="revenue" fill="#4d7cf3" radius={[0, 4, 4, 0]} barSize={12} /></BarChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu khách sạn.</EmptyData>}
      </Panel>
    </div>
  </>;
}
function Metric({ label, value, note }) { return <div className="metric-card"><span>{label}</span><b>{value}</b><small>{note}</small></div>; }

function Performance() {
  const { performanceRecords } = useHotelData();
  const { total, monthly, hotels } = summarizePerformance(performanceRecords);
  const topHotels = [...hotels].sort((first, second) => second.revpar - first.revpar).slice(0, 10);

  return <>
    <PageHeading eyebrow="HIỆU QUẢ KINH DOANH" title="Hiệu quả vận hành" description={showEstimateLabels ? 'Các chỉ số ước tính để minh họa; cần dữ liệu vận hành thực để xác minh.' : 'Theo dõi ADR, công suất phòng và RevPAR theo tháng.'} />
    <div className="metric-strip">
      <Metric label="ADR bình quân" value={performanceRecords.length ? `${money(Math.round(total.adr))} ₫` : '—'} note="Doanh thu / đêm phòng đã bán" />
      <Metric label="Công suất phòng" value={performanceRecords.length ? `${total.occupancy.toFixed(1)}%` : '—'} note="Đêm phòng đã bán / khả dụng" />
      <Metric label="RevPAR bình quân" value={performanceRecords.length ? `${money(Math.round(total.revpar))} ₫` : '—'} note="Doanh thu / đêm phòng khả dụng" />
      <Metric label="Tổng doanh thu" value={performanceRecords.length ? compactRevenue(total.revenue) : '—'} note="12 tháng gần nhất" />
    </div>
    <div className="formula-note"><span className="formula-icon"><Target size={17} /></span><div><b>Cách tính các chỉ số</b><span>ADR = Doanh thu phòng / Số phòng đã bán · Occupancy = Phòng đã bán / Phòng sẵn có × 100% · RevPAR = Doanh thu phòng / Phòng sẵn có</span></div></div>
    <div className="dashboard-grid">
      <Panel title="Xu hướng ADR & RevPAR" subtitle="Theo tháng · VNĐ">
        {monthly.length ? <div className="chart-area medium-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthly}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => `${(value / 1000000).toFixed(0)}tr`} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={38} /><Tooltip content={<ChartTooltip />} /><Legend /><Line dataKey="adr" name="ADR" stroke="#3268e8" strokeWidth={2.5} dot={false} /><Line dataKey="revpar" name="RevPAR" stroke="#27a77a" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu hiệu quả kinh doanh.</EmptyData>}
      </Panel>
      <Panel title="Công suất phòng" subtitle="Đêm phòng đã bán / khả dụng">
        {monthly.length ? <div className="chart-area medium-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} width={38} /><Tooltip formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Công suất']} /><Bar dataKey="occupancy" name="Công suất phòng" fill="#7298f5" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu công suất phòng.</EmptyData>}
      </Panel>
      <Panel title="Top khách sạn theo RevPAR" subtitle="Doanh thu trên đêm phòng khả dụng" className="panel-full">
        {topHotels.length ? <div className="top-hotel-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={topHotels} layout="vertical" margin={{ left: 5, right: 12, top: 0, bottom: 0 }}><CartesianGrid stroke="#edf0f5" horizontal={false} /><XAxis type="number" tickFormatter={(value) => `${(value / 1000000).toFixed(0)}tr`} axisLine={false} tickLine={false} tick={{ fill: '#929bac', fontSize: 10 }} /><YAxis type="category" dataKey="hotel" axisLine={false} tickLine={false} tick={{ fill: '#626d80', fontSize: 10 }} width={108} /><Tooltip formatter={(value) => [`${money(Math.round(value))} ₫`, 'RevPAR']} /><Bar dataKey="revpar" fill="#27a77a" radius={[0, 4, 4, 0]} barSize={12} /></BarChart></ResponsiveContainer></div> : <EmptyData>Chưa có dữ liệu để xếp hạng.</EmptyData>}
      </Panel>
    </div>
  </>;
}

function HotelAnalysis({ notify }) {
  const { hotels, cities, refresh } = useHotelData();
  const { role } = useAuth();
  const [city, setCity] = useState('Tất cả');
  const [star, setStar] = useState('Tất cả');
  const [query, setQuery] = useState('');
  const [editingHotel, setEditingHotel] = useState(null);
  const [showHotelEditor, setShowHotelEditor] = useState(false);
  const filtered = hotels.filter((hotel) =>
    (city === 'Tất cả' || hotel.city === city) &&
    (star === 'Tất cả' || `${hotel.stars} sao` === star) &&
    hotel.name.toLowerCase().includes(query.toLowerCase()));
  const removeHotel = async (hotel) => {
    if (!window.confirm(`Xóa ${hotel.name}? Các snapshot giá liên quan cũng sẽ bị xóa.`)) return;
    try {
      const { error: deleteError } = await supabase.from('hotels').delete().eq('id', hotel.id).select('id').single();
      if (deleteError) throw deleteError;
      refresh();
      notify('Đã xóa khách sạn và snapshot giá liên quan.');
    } catch (deleteError) {
      notify(deleteError.message || 'Không thể xóa khách sạn.', 'error');
    }
  };
  return <>
    <PageHeading eyebrow="DANH MỤC KHÁCH SẠN" title="Phân tích khách sạn" description={showEstimateLabels ? 'Các trường ước tính được gắn nhãn riêng; không phải thông tin đã xác minh.' : 'Phân tích danh mục khách sạn và các trường dữ liệu đã nhập.'} action={<div className="heading-actions"><span className="result-count">{filtered.length} khách sạn</span>{role === 'admin' && <button className="button button-primary" onClick={() => { setEditingHotel(null); setShowHotelEditor(true); }}><Plus size={15} />Thêm khách sạn</button>}</div>} />
    <div className="filter-bar"><div className="filter-title"><Filter size={15} />Lọc danh mục</div><SelectFilter label="Thành phố" value={city} options={cities} onChange={setCity} /><SelectFilter label="Hạng sao" value={star} options={['2 sao', '3 sao', '4 sao', '5 sao']} onChange={setStar} /><label className="table-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên khách sạn..." /></label></div>
    <div className="hotel-grid">{filtered.map((hotel) => {
      const cover = hotel.imageUrl
        ? `linear-gradient(180deg,transparent 35%,rgba(13,25,45,.62)),url("${hotel.imageUrl}")`
        : 'linear-gradient(135deg,#dce7f7,#a9bdd8)';
      return <article className="hotel-card" key={hotel.id}>
        <Link to={`/hotels/${hotel.id}`} className="hotel-card-link">
          <div className="hotel-cover" style={{ backgroundImage: cover }}><span className="hotel-city">{hotel.city}</span><span className="hotel-stars">{hotel.stars ? '★'.repeat(hotel.stars) : 'Chưa xếp hạng'}</span></div>
          <div className="hotel-card-body">
            <div className="hotel-title"><h3>{hotel.name}</h3>{hotel.rating !== null && hotel.rating !== undefined && <span><Star size={13} fill="currentColor" />{hotel.rating}</span>}</div>
            <p>{hotel.area ? `${hotel.area}, ` : ''}{hotel.city}</p>
            {showEstimateLabels && hotel.estimatedFields?.length > 0 && <span className="estimate-badge">ƯỚC TÍNH: {hotel.estimatedFields.map((field) => ESTIMATED_FIELD_LABELS[field] || field).join(', ')}</span>}
            <div className="hotel-data"><div><small>GIÁ TRUNG BÌNH TỪ SNAPSHOT</small><b>{hotel.base ? `${compactMoney(hotel.base)} ₫` : 'Chưa có dữ liệu'} <em>{hotel.base ? '/ snapshot' : ''}</em></b></div></div>
            <div className="room-chips">{hotel.roomTypes.slice(0, 3).map((type) => <span key={type}>{type}</span>)}</div>
          </div>
        </Link>
        {role === 'admin' && <div className="hotel-admin-actions">
          <button className="button button-outline" onClick={() => { setEditingHotel(hotel); setShowHotelEditor(true); }}><Pencil size={13} />Sửa</button>
          <button className="button button-outline delete-action" onClick={() => removeHotel(hotel)}><Trash2 size={13} />Xóa</button>
        </div>}
      </article>;
    })}{filtered.length === 0 && <EmptyData />}</div>
    {showHotelEditor && <HotelEditor hotel={editingHotel} onClose={() => setShowHotelEditor(false)} onSaved={refresh} notify={notify} />}
  </>;
}

function HotelEditor({ hotel, onClose, onSaved, notify }) {
  const [form, setForm] = useState(() => ({
    name: hotel?.name || '',
    city: hotel?.city || '',
    area: hotel?.area || '',
    stars: hotel?.stars ? String(hotel.stars) : '',
    rating: hotel?.rating === null || hotel?.rating === undefined ? '' : String(hotel.rating),
    ratingSourceUrl: hotel?.ratingSourceUrl || '',
    imageUrl: hotel?.imageUrl || '',
    roomTypes: hotel?.roomTypes?.join(', ') || '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      name: form.name.trim(),
      city: form.city.trim(),
      area: form.area.trim() || null,
      stars: form.stars ? Number(form.stars) : null,
      rating: form.rating ? Number(form.rating) : null,
      rating_source_url: form.ratingSourceUrl.trim() || null,
      image_url: form.imageUrl.trim() || null,
      room_types: [...new Set(form.roomTypes.split(',').map((item) => item.trim()).filter(Boolean))],
    };

    try {
      const result = hotel
        ? await supabase.from('hotels').update(payload).eq('id', hotel.id).select('id').single()
        : await supabase.from('hotels').insert(payload).select('id').single();
      if (result.error) throw result.error;
      onSaved();
      notify(hotel ? 'Đã cập nhật khách sạn.' : 'Đã thêm khách sạn.');
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Không thể lưu khách sạn.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" role="presentation">
    <form className="modal-card hotel-editor" onSubmit={handleSubmit} role="dialog" aria-modal="true" aria-labelledby="hotel-editor-title">
      <div className="modal-title"><div><small>QUẢN TRỊ DANH MỤC</small><h2 id="hotel-editor-title">{hotel ? 'Sửa khách sạn' : 'Thêm khách sạn'}</h2></div><button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}>×</button></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <label>Tên khách sạn<input required maxLength={200} value={form.name} onChange={update('name')} /></label>
      <div className="form-two">
        <label>Thành phố<input required maxLength={100} value={form.city} onChange={update('city')} /></label>
        <label>Khu vực<input maxLength={150} value={form.area} onChange={update('area')} /></label>
      </div>
      <div className="form-two">
        <label>Hạng sao<select value={form.stars} onChange={update('stars')}><option value="">Chưa có dữ liệu</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} sao</option>)}</select></label>
        <label>Điểm đánh giá (0–5)<input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={update('rating')} /></label>
      </div>
      <label>URL nguồn đánh giá<input type="url" value={form.ratingSourceUrl} onChange={update('ratingSourceUrl')} /></label>
      <label>URL hình ảnh<input type="url" value={form.imageUrl} onChange={update('imageUrl')} /></label>
      <label>Loại phòng (phân cách bằng dấu phẩy)<input value={form.roomTypes} onChange={update('roomTypes')} placeholder="Deluxe, Suite" /></label>
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Hủy</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu'}</button></div>
    </form>
  </div>;
}

function HotelDetail() {
  const { hotels, priceRecords } = useHotelData();
  const { hotelId } = useParams();
  const hotel = hotels.find((item) => item.id === Number(hotelId));
  const navigate = useNavigate();
  if (!hotel) return <div className="empty-state detail-empty">Không tìm thấy khách sạn. <button className="text-button" onClick={() => navigate('/hotels')}>Quay lại danh sách</button></div>;
  const hotelPrices = priceRecords.filter((record) => record.hotelId === hotel.id);
  const prices = [...new Set(hotelPrices.map((record) => record.date.slice(0, 7)))].sort().map((month) => ({
    month,
    price: averagePrice(hotelPrices.filter((record) => record.date.startsWith(month))),
  }));
  const cover = hotel.imageUrl
    ? `linear-gradient(90deg,rgba(13,25,45,.76),rgba(13,25,45,.06)),url("${hotel.imageUrl}")`
    : 'linear-gradient(135deg,#15243c,#36679c)';
  const location = `${hotel.area ? `${hotel.area}, ` : ''}${hotel.city}`;
  return <>
    <button className="back-link" onClick={() => navigate('/hotels')}><ChevronLeft size={16} />Danh sách khách sạn</button>
    <PageHeading eyebrow={`${hotel.city.toUpperCase()} · ${hotel.stars ? `${hotel.stars} SAO` : 'CHƯA XẾP HẠNG'}`} title={hotel.name} description={`${location}${hotel.rating === null ? '' : ` · Đánh giá ${hotel.rating}/5`}`} />
    {showEstimateLabels && hotel.estimatedFields?.length > 0 && <div className="estimate-notice">Các trường sau là ước tính tham khảo, chưa được xác minh: {hotel.estimatedFields.map((field) => ESTIMATED_FIELD_LABELS[field] || field).join(', ')}.</div>}
    <div className="detail-hero" style={{ backgroundImage: cover }}><div><span>{hotel.stars ? `KHÁCH SẠN ${hotel.stars} SAO` : 'THÔNG TIN CƠ SỞ'}</span><h2>{hotel.name}</h2><p>{location}</p></div></div>
    <div className="metric-strip detail-metrics"><Metric label="Giá trung bình từ snapshot" value={hotel.base ? `${compactMoney(hotel.base)} ₫` : '—'} note={hotelPrices.length ? `${hotelPrices.length} bản ghi giá` : 'Chưa có snapshot giá'} /></div>
    <div className="dashboard-grid"><Panel title="Giá phòng đã ghi nhận" subtitle="Trung bình theo tháng ghi nhận · VNĐ" className="panel-large">{prices.length ? <div className="chart-area tall-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={prices}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={(value) => `${(value / 1000000).toFixed(0)}tr`} tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><Tooltip content={<ChartTooltip />} /><Line dataKey="price" name="Giá snapshot" stroke="#3268e9" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div> : <EmptyData />}</Panel><Panel title="Loại phòng" subtitle="Chỉ hiển thị loại phòng có trong nguồn dữ liệu">{hotel.roomTypes.length ? <div className="room-list">{hotel.roomTypes.map((type, index) => <div key={type}><span className="room-number">{String(index + 1).padStart(2, '0')}</span><b>{type}</b></div>)}</div> : <EmptyData />}</Panel></div>
  </>;
}

function CompetitorAnalysis({ notify }) {
  const { hotels, priceRecords } = useHotelData();
  const [selectedIds, setSelectedIds] = useState(null);
  const selected = selectedIds || hotels.slice(0, 3).map((hotel) => hotel.id);
  const candidates = selected.map((id) => hotels.find((hotel) => hotel.id === id)).filter(Boolean);
  const toggle = (id) => setSelectedIds((current) => {
    const value = current || selected;
    return value.includes(id) ? value.filter((item) => item !== id) : value.length < 5 ? [...value, id] : value;
  });
  const monthsWithPrices = [...new Set(priceRecords
    .filter((record) => candidates.some((hotel) => hotel.id === record.hotelId))
    .map((record) => record.date.slice(0, 7)))].sort();
  const comparisonData = monthsWithPrices.map((month) => {
    const row = { month };
    candidates.forEach((hotel) => {
      const observations = priceRecords.filter((record) => record.hotelId === hotel.id && record.date.startsWith(month));
      row[hotel.name] = observations.length
        ? observations.reduce((sum, record) => sum + record.price, 0) / observations.length / 1000000
        : null;
    });
    return row;
  });
  const getPriceSummary = (hotel) => {
    const observations = priceRecords.filter((record) => record.hotelId === hotel.id);
    if (!observations.length) return null;
    return {
      average: Math.round(observations.reduce((sum, record) => sum + record.price, 0) / observations.length),
      min: Math.min(...observations.map((record) => record.price)),
      max: Math.max(...observations.map((record) => record.price)),
    };
  };
  const exportComparison = () => {
    const rows = candidates.flatMap((hotel) => {
      const summary = getPriceSummary(hotel);
      return summary ? [{
        hotel: hotel.name,
        city: hotel.city,
        stars: hotel.stars || '',
        ...summary,
      }] : [];
    });
    if (!rows.length) {
      notify('Chưa có snapshot giá để xuất.', 'error');
      return;
    }
    exportCsv(rows, 'hotel-bi-so-sanh.csv');
    notify('Đã xuất dữ liệu so sánh');
  };
  return <>
    <PageHeading eyebrow="BENCHMARK THỊ TRƯỜNG" title="So sánh cạnh tranh" description="So sánh giá từ snapshot đã ghi nhận; không tính KPI vận hành nếu thiếu dữ liệu." />
    <Panel title="Chọn khách sạn để so sánh" subtitle={`Đã chọn ${selected.length}/5 khách sạn`}><div className="competitor-select">{hotels.map((hotel) => <button key={hotel.id} className={`competitor-chip ${selected.includes(hotel.id) ? 'selected' : ''}`} onClick={() => toggle(hotel.id)}><span className="competitor-check">{selected.includes(hotel.id) ? '✓' : '+'}</span>{hotel.name}</button>)}{hotels.length === 0 && <EmptyData />}</div>{hotels.length > 0 && selected.length < 2 && <div className="inline-warning">Chọn ít nhất 2 khách sạn để bắt đầu so sánh.</div>}</Panel>
    {selected.length >= 2 && <>
      <div className="dashboard-grid comparison-grid"><Panel title="So sánh giá phòng" subtitle="Triệu VNĐ / snapshot theo tháng ghi nhận" className="panel-large">{comparisonData.length ? <div className="chart-area tall-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={comparisonData}><CartesianGrid stroke="#edf0f5" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 10, fill: '#929bac' }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [`${Number(value).toFixed(2)} triệu ₫`, '']} /><Legend />{candidates.map((hotel, index) => <Line key={hotel.id} dataKey={hotel.name} connectNulls={false} stroke={['#3268e9', '#44b899', '#efaa54', '#956be4', '#ec7187'][index]} strokeWidth={2} dot={false} />)}</LineChart></ResponsiveContainer></div> : <EmptyData />}</Panel></div>
      <Panel title="Bảng so sánh giá" subtitle="Giá được tổng hợp từ snapshot đã ghi nhận"><div className="table-wrap"><table><thead><tr><th>KHÁCH SẠN</th><th>KHU VỰC</th><th>HẠNG SAO</th><th>GIÁ TB</th><th>GIÁ THẤP NHẤT</th><th>GIÁ CAO NHẤT</th></tr></thead><tbody>{candidates.map((hotel) => { const summary = getPriceSummary(hotel); return <tr key={hotel.id}><td><b>{hotel.name}</b></td><td>{hotel.city}</td><td>{hotel.stars ? <span className="stars">{'★'.repeat(hotel.stars)}</span> : '—'}</td><td>{summary ? `${money(summary.average)} ₫` : '—'}</td><td>{summary ? `${money(summary.min)} ₫` : '—'}</td><td>{summary ? `${money(summary.max)} ₫` : '—'}</td></tr>; })}</tbody></table></div></Panel>
    </>}
    <div className="page-actions"><button className="button button-primary" onClick={exportComparison} disabled={!candidates.some((hotel) => getPriceSummary(hotel))}><Download size={15} />Xuất bảng so sánh</button></div>
  </>;
}

function Reports({ notify }) {
  const { hotels, priceRecords } = useHotelData();
  const [report, setReport] = useState('Giá phòng');
  const [hotel, setHotel] = useState('Tất cả');
  const [period, setPeriod] = useState('12 tháng qua');
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - (period === '3 tháng qua' ? 3 : period === '6 tháng qua' ? 6 : 12));
  const data = report === 'Giá phòng'
    ? priceRecords.filter((item) => (hotel === 'Tất cả' || item.hotel === hotel) && new Date(item.date) >= cutoff)
    : hotels.filter((item) => hotel === 'Tất cả' || item.name === hotel);
  const handleExport = () => {
    if (!data.length) {
      notify('Không có dữ liệu để xuất.', 'error');
      return;
    }
    exportCsv(data, `hotel-bi-${report.toLowerCase().replaceAll(' ', '-')}.csv`);
    notify('Báo cáo CSV đã được tải xuống');
  };
  return <>
    <PageHeading eyebrow="TRUNG TÂM BÁO CÁO" title="Báo cáo thống kê" description="Tùy chỉnh, xem trước và xuất báo cáo theo nhu cầu phân tích." />
    <Panel title="Thiết lập báo cáo" subtitle="Chọn báo cáo từ dữ liệu thực đã có"><div className="report-filters"><SelectFilter label="Loại báo cáo" value={report} options={['Giá phòng', 'Danh mục khách sạn']} onChange={setReport} /><SelectFilter label="Khách sạn" value={hotel} options={hotels.map((item) => item.name)} onChange={setHotel} /><SelectFilter label="Khoảng thời gian" value={period} options={['12 tháng qua', '6 tháng qua', '3 tháng qua']} onChange={setPeriod} /><button className="button button-primary" onClick={() => notify(data.length ? `Đã tạo báo cáo ${report}` : 'Không có dữ liệu trong phạm vi đã chọn.', data.length ? 'success' : 'error')}><FileBarChart2 size={15} />Tạo báo cáo</button></div></Panel>
    <div className="report-summary"><div className="report-summary-icon"><FileBarChart2 size={21} /></div><div><b>{report}</b><span>Nguồn Supabase · {data.length} bản ghi</span></div><div className="report-buttons"><button className="button button-outline" onClick={handleExport} disabled={!data.length}><Download size={15} />Xuất CSV</button><button className="button button-outline" onClick={() => window.print()}><Download size={15} />Xuất PDF</button></div></div>
    <Panel title="Xem trước báo cáo" subtitle={`Tổng hợp ${data.length} bản ghi`}><ReportPreview report={report} data={data} /></Panel>
    <div className="report-note">Lưu ý: Xuất PDF sử dụng hộp thoại in của trình duyệt. Chọn “Save as PDF” để lưu báo cáo.</div>
  </>;
}
function ReportPreview({ report, data }) {
  if (!data.length) return <EmptyData />;
  if (report === 'Giá phòng') return <div className="table-wrap"><table><thead><tr><th>KHÁCH SẠN</th><th>THÀNH PHỐ</th><th>HẠNG</th><th>LOẠI PHÒNG</th><th>GIÁ SNAPSHOT</th><th>NGÀY LƯU TRÚ</th><th>NGÀY GHI NHẬN</th><th>NGUỒN</th></tr></thead><tbody>{data.slice(0, 12).map((row) => <tr key={row.id}><td><b>{row.hotel}</b></td><td>{row.city}</td><td>{row.stars ? `${row.stars} sao` : '—'}</td><td>{row.roomType}</td><td>{money(row.price)} ₫</td><td>{row.stayDate || '—'}</td><td>{row.date}</td><td>{displaySource(row.source)}</td></tr>)}</tbody></table></div>;
  return <div className="table-wrap"><table><thead><tr><th>KHÁCH SẠN</th><th>THÀNH PHỐ</th><th>KHU VỰC</th><th>HẠNG SAO</th><th>LOẠI PHÒNG ĐÃ GHI NHẬN</th></tr></thead><tbody>{data.map((row) => <tr key={row.id}><td><b>{row.name}</b></td><td>{row.city}</td><td>{row.area || '—'}</td><td>{row.stars ? `${row.stars} sao` : '—'}</td><td>{row.roomTypes.join(', ') || '—'}</td></tr>)}</tbody></table></div>;
}

function DataManagement({ notify }) {
  const { hotels, priceRecords, source, refresh } = useHotelData();
  const { role } = useAuth();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editingPrice, setEditingPrice] = useState(null);
  const [showPriceEditor, setShowPriceEditor] = useState(false);
  const [showPriceImport, setShowPriceImport] = useState(false);
  const filtered = priceRecords.filter((row) =>
    row.hotel.toLowerCase().includes(query.toLowerCase()) ||
    row.city.toLowerCase().includes(query.toLowerCase()) ||
    row.roomType.toLowerCase().includes(query.toLowerCase()));
  const pageRows = filtered.slice((page - 1) * 10, page * 10);
  const duplicates = priceRecords.length - new Set(priceRecords.map((row) => `${row.hotelId}|${row.roomType}|${row.date}`)).size;
  const incomplete = priceRecords.filter((row) => !row.hotel || !row.roomType || !row.price || !row.date || !row.source).length;
  const exportData = () => {
    if (!filtered.length) {
      notify('Không có dữ liệu để xuất.', 'error');
      return;
    }
    exportCsv(filtered, 'hotel-bi-du-lieu-gia-phong.csv');
  };
  const removePrice = async (row) => {
    if (!window.confirm(`Xóa snapshot giá của ${row.hotel} (${row.date})?`)) return;
    try {
      const { error: deleteError } = await supabase.from('room_price_snapshots').delete().eq('id', row.id).select('id').single();
      if (deleteError) throw deleteError;
      refresh();
      notify('Đã xóa snapshot giá.');
    } catch (deleteError) {
      notify(deleteError.message || 'Không thể xóa snapshot giá.', 'error');
    }
  };
  return <>
    <PageHeading eyebrow="QUẢN TRỊ DỮ LIỆU" title="Quản lý dữ liệu" description="Tra cứu snapshot giá đã ghi nhận trong Supabase." action={<div className="heading-actions">{role === 'admin' && <button className="button button-primary" onClick={() => { setEditingPrice(null); setShowPriceEditor(true); }} disabled={!hotels.length}><Plus size={15} />Thêm giá phòng</button>}{role === 'admin' && <button className="button button-outline" onClick={() => setShowPriceImport(true)} disabled={!hotels.length}><Upload size={15} />Nhập từ file</button>}<button className="button button-outline" onClick={refresh} disabled={source !== 'supabase'}>Làm mới Supabase</button></div>} />
    <div className="data-stats"><Metric label="Bản ghi giá" value={money(priceRecords.length)} note="Snapshot trong Supabase" /><Metric label="Khách sạn" value={money(hotels.length)} note="Danh mục Supabase" /><Metric label="Bản ghi trùng lặp" value={money(duplicates)} note="Theo khách sạn, loại phòng, ngày" /><Metric label="Thiếu trường bắt buộc" value={money(incomplete)} note="Trong các snapshot hiện có" /></div>
    <Panel title="Kho dữ liệu giá phòng" subtitle={`${filtered.length} bản ghi phù hợp`} action={<div className="data-actions"><label className="table-search"><Search size={14} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Tìm kiếm dữ liệu..." /></label><button className="button button-outline" onClick={exportData} disabled={!filtered.length}><Download size={15} />Export CSV</button></div>}>
      {source === 'unconfigured'
        ? <div className="read-only-note">Chưa kết nối Supabase. Cấu hình VITE_SUPABASE_URL và publishable/anon key để đọc dữ liệu.</div>
        : <div className="read-only-note">{role === 'admin' ? 'Bạn đang quản lý dữ liệu với quyền admin.' : 'Tài khoản user chỉ xem; chỉ admin được thêm, sửa hoặc xóa dữ liệu.'}</div>}
      <div className="table-wrap"><table><thead><tr><th>KHÁCH SẠN</th><th>THÀNH PHỐ</th><th>HẠNG</th><th>LOẠI PHÒNG</th><th>GIÁ SNAPSHOT</th><th>NGÀY LƯU TRÚ</th><th>NGÀY GHI NHẬN</th><th>NGUỒN</th>{role === 'admin' && <th>THAO TÁC</th>}</tr></thead><tbody>{pageRows.map((row) => <tr key={row.id}><td><b>{row.hotel}</b></td><td>{row.city}</td><td>{row.stars ? `${row.stars} sao` : '—'}</td><td>{row.roomType}</td><td className="money-cell">{money(row.price)} ₫</td><td>{row.stayDate || '—'}</td><td>{row.date}</td><td><span className="source-tag">{displaySource(row.source)}</span></td>{role === 'admin' && <td><div className="row-actions"><button aria-label={`Sửa giá ${row.hotel}`} onClick={() => { setEditingPrice(row); setShowPriceEditor(true); }}><Pencil size={13} /></button><button className="delete-action" aria-label={`Xóa giá ${row.hotel}`} onClick={() => removePrice(row)}><Trash2 size={13} /></button></div></td>}</tr>)}</tbody></table>{pageRows.length === 0 && <EmptyData>Không có snapshot giá phù hợp.</EmptyData>}</div>
      <Pagination page={page} total={filtered.length} onChange={setPage} />
    </Panel>
    {showPriceEditor && <PriceEditor price={editingPrice} hotels={hotels} onClose={() => setShowPriceEditor(false)} onSaved={refresh} notify={notify} />}
    {showPriceImport && <PriceImportDialog hotels={hotels} existing={priceRecords} onClose={() => setShowPriceImport(false)} onImported={refresh} notify={notify} />}
  </>;
}

function PriceEditor({ price, hotels, onClose, onSaved, notify }) {
  const [form, setForm] = useState(() => ({
    hotelId: String(price?.hotelId || hotels[0]?.id || ''),
    roomType: price?.roomType || '',
    price: price?.price ? String(price.price) : '',
    currency: price?.currency || 'VND',
    stayDate: price?.stayDate || '',
    source: price?.source || '',
    sourceUrl: price?.sourceUrl || '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      hotel_id: Number(form.hotelId),
      room_type: form.roomType.trim(),
      price: Number(form.price),
      currency: form.currency.trim().toUpperCase(),
      stay_date: form.stayDate || null,
      source_name: form.source.trim(),
      source_url: form.sourceUrl.trim() || null,
    };

    try {
      const result = price
        ? await supabase.from('room_price_snapshots').update(payload).eq('id', price.id).select('id').single()
        : await supabase.from('room_price_snapshots').insert(payload).select('id').single();
      if (result.error) throw result.error;
      onSaved();
      notify(price ? 'Đã cập nhật snapshot giá.' : 'Đã thêm snapshot giá.');
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Không thể lưu snapshot giá.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-backdrop" role="presentation">
    <form className="modal-card" onSubmit={handleSubmit} role="dialog" aria-modal="true" aria-labelledby="price-editor-title">
      <div className="modal-title"><div><small>QUẢN TRỊ DỮ LIỆU</small><h2 id="price-editor-title">{price ? 'Sửa snapshot giá' : 'Thêm snapshot giá'}</h2></div><button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}>×</button></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <label>Khách sạn<select required value={form.hotelId} onChange={update('hotelId')}>{hotels.map((hotel) => <option key={hotel.id} value={hotel.id}>{hotel.name} — {hotel.city}</option>)}</select></label>
      <div className="form-two">
        <label>Loại phòng<input required maxLength={120} value={form.roomType} onChange={update('roomType')} /></label>
        <label>Giá/đêm<input required type="number" min="0.01" step="0.01" value={form.price} onChange={update('price')} /></label>
      </div>
      <div className="form-two">
        <label>Tiền tệ<input required maxLength={3} minLength={3} value={form.currency} onChange={update('currency')} /></label>
        <label>Ngày lưu trú (nếu có)<input type="date" value={form.stayDate} onChange={update('stayDate')} /></label>
      </div>
      <label>Nguồn giá<input required maxLength={200} value={displaySource(form.source)} onChange={update('source')} /></label>
      <label>URL nguồn<input type="url" value={form.sourceUrl} onChange={update('sourceUrl')} /></label>
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Hủy</button><button type="submit" className="button button-primary" disabled={busy || !hotels.length}>{busy ? 'Đang lưu...' : 'Lưu'}</button></div>
    </form>
  </div>;
}

function UserManagement({ notify }) {
  const { user, refreshRole } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const { data, error: loadError } = await supabase.rpc('admin_list_users');
      if (loadError) throw loadError;
      setUsers(data || []);
    } catch (loadError) {
      setError(loadError.message || 'Không thể tải danh sách tài khoản.');
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { loadUsers(); }, []);

  async function changeRole(account, requestedRole) {
    try {
      const { error: updateError } = await supabase.rpc('admin_set_user_role', {
        target_user_id: account.user_id,
        requested_role: requestedRole,
      });
      if (updateError) throw updateError;
      notify(`Đã đổi quyền ${account.email} thành ${requestedRole}.`);
      if (account.user_id === user?.id) await refreshRole();
      await loadUsers();
    } catch (updateError) {
      notify(updateError.message || 'Không thể thay đổi quyền.', 'error');
    }
  }

  return <>
    <PageHeading eyebrow="QUẢN TRỊ HỆ THỐNG" title="Quản lý người dùng" description="Chỉ admin được xem tài khoản và thay đổi role." action={<button className="button button-outline" onClick={loadUsers}>Làm mới</button>} />
    {error && <div className="auth-error" role="alert">{error}</div>}
    <Panel title="Tài khoản" subtitle={`${users.length} tài khoản`}>
      {loading ? <div className="empty-state">Đang tải tài khoản...</div> : <div className="table-wrap"><table><thead><tr><th>EMAIL</th><th>ROLE</th><th>NGÀY TẠO</th><th>THAY ĐỔI QUYỀN</th></tr></thead><tbody>{users.map((account) => <tr key={account.user_id}><td><b>{account.email || 'Email chưa xác nhận'}</b></td><td>{account.user_role === 'admin' ? 'Quản trị viên' : 'Người dùng'}</td><td>{new Date(account.created_at).toLocaleDateString('vi-VN')}</td><td><select value={account.user_role} onChange={(event) => changeRole(account, event.target.value)} aria-label={`Quyền của ${account.email}`}><option value="user">Người dùng</option><option value="admin">Quản trị viên</option></select></td></tr>)}</tbody></table>{users.length === 0 && <EmptyData>Chưa có tài khoản.</EmptyData>}</div>}
    </Panel>
  </>;
}

function AccessDenied() {
  return <div className="panel access-denied"><Shield size={22} /><h2>Chỉ quản trị viên được truy cập</h2><p>Quyền được xác thực lại ở Supabase, không chỉ ẩn giao diện.</p><Link className="button button-outline" to="/">Quay lại dashboard</Link></div>;
}

function SettingsPage({ notify }) {
  const { source } = useHotelData();
  const [compact, setCompact] = useState(false);
  const [notifications, setNotifications] = useState(true);
  return <>
    <PageHeading eyebrow="TÙY CHỈNH HỆ THỐNG" title="Cài đặt" description="Quản lý tùy chọn giao diện và trải nghiệm Hotel BI." />
    <Panel title="Tùy chọn giao diện" subtitle="Các thiết lập được áp dụng trong phiên hiện tại"><div className="settings-list"><div><span><b>Giao diện thu gọn</b><small>Hiển thị thêm nội dung trên màn hình</small></span><button className={`toggle ${compact ? 'on' : ''}`} onClick={() => setCompact(!compact)} aria-label="Bật giao diện thu gọn"><i /></button></div><div><span><b>Thông báo trong ứng dụng</b><small>Nhận thông tin khi thao tác hoàn tất</small></span><button className={`toggle ${notifications ? 'on' : ''}`} onClick={() => setNotifications(!notifications)} aria-label="Bật thông báo"><i /></button></div><div><span><b>Đơn vị tiền tệ</b><small>Đơn vị hiển thị giá phòng và doanh thu</small></span><span className="setting-value">Việt Nam đồng (₫)</span></div><div><span><b>Nguồn dữ liệu</b><small>Nguồn đang được sử dụng</small></span><span className="setting-value">{source === 'supabase' ? 'Supabase' : 'Chưa cấu hình'}</span></div></div><div className="settings-save"><button className="button button-primary" onClick={() => notify('Đã lưu tùy chọn trong phiên hiện tại')}>Lưu tùy chọn</button></div></Panel>
  </>;
}

function Pagination({ page, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / 10));
  return <div className="pagination"><span>Hiển thị <b>{total ? (page - 1) * 10 + 1 : 0}–{Math.min(page * 10, total)}</b> trên <b>{total}</b> bản ghi</span><div><button disabled={page <= 1} onClick={() => onChange(Math.max(1, page - 1))} aria-label="Trang trước"><ChevronLeft size={16} /></button><span>Trang {page} / {pages}</span><button disabled={page >= pages} onClick={() => onChange(Math.min(pages, page + 1))} aria-label="Trang sau"><ChevronRight size={16} /></button></div></div>;
}
function exportCsv(rows, filename) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const csv = [keys.join(','), ...rows.map((row) => keys.map((key) => `"${String(row[key] ?? '').replaceAll('"', '""')}"`).join(','))].join('\r\n');
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  URL.revokeObjectURL(url);
}

export default App;
