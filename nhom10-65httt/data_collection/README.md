# Thu thập và tiền xử lý dữ liệu – Trịnh Thị Vân

Thư mục phục vụ nhiệm vụ: thu thập dữ liệu khách sạn, khảo sát nguồn dữ liệu và tiền xử lý dữ liệu (Đề cương mục 4, 5.1).

## Cấu trúc

- `data_sources.md`: khảo sát và danh mục nguồn dữ liệu.
- `data_dictionary.md`: từ điển dữ liệu cho bảng giá phòng thu thập.
- `raw/price_collection_template.csv`: mẫu ghi nhận giá phòng quan sát.
- `raw/`: dữ liệu thô, giữ nguyên bản gốc.
- `processed/`: dữ liệu đã làm sạch (bổ sung sau).

## Quy trình

1. Khảo sát nguồn, ghi nhận điều khoản sử dụng.
2. Ghi nhận giá quan sát theo mẫu, mỗi dòng một lần xem giá.
3. Kiểm tra chất lượng: thiếu dữ liệu, trùng lặp, giá bất thường.
4. Chuẩn hóa và xuất dữ liệu sạch theo cấu trúc bảng `fact_price` / `dim_hotel`.

Danh sách khách sạn theo dõi lấy theo danh mục hiện có trong `src/frontend/src/data.js`.
