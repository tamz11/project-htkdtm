# Thu thập và tiền xử lý dữ liệu – Trịnh Thị Vân

Thư mục phục vụ nhiệm vụ: thu thập dữ liệu khách sạn, khảo sát nguồn dữ liệu và tiền xử lý dữ liệu (Đề cương mục 4, 5.1).

## Cấu trúc

- `data_sources.md`: khảo sát và danh mục nguồn dữ liệu.
- `data_dictionary.md`: từ điển dữ liệu cho bảng giá phòng thu thập.
- `raw/price_collection.xlsx`: mẫu ghi nhận giá phòng quan sát thực tế (20 khách sạn × 3 loại phòng × 2 ngày lưu trú).
- `raw/price_collection_simulated.xlsx`: **dữ liệu mô phỏng** (isSimulated = 1), dùng tạm để kiểm thử quy trình khi chưa có giá thực tế.
- `scripts/generate_simulated.py`: sinh dữ liệu mô phỏng, giả định ghi trong sheet `gia_dinh_mo_phong`.
- `scripts/preprocess.py`: làm sạch, chuẩn hóa, loại trùng, gắn cờ giá bất thường.
- `processed/`: kết quả sau tiền xử lý (`price_records.csv`, `import_prices.csv`, `hotels.csv`, `cleaning_log.md`).

## Trạng thái dữ liệu

Dữ liệu trong `processed/` hiện là **dữ liệu mô phỏng**, chưa phải giá thu thập thực tế. Không trình bày các số liệu này như giá thực của khách sạn (Đề cương mục 3.3). Khi đã điền giá thực tế vào `raw/price_collection.xlsx`, chạy lại `preprocess.py` để thay thế.

## Chạy

```bash
pip install pandas openpyxl
python scripts/generate_simulated.py   # sinh dữ liệu mô phỏng
python scripts/preprocess.py           # tiền xử lý
```

## Quy trình

1. Khảo sát nguồn, ghi nhận điều khoản sử dụng.
2. Ghi nhận giá quan sát theo mẫu, mỗi dòng một lần xem giá.
3. Kiểm tra chất lượng: thiếu dữ liệu, trùng lặp, giá bất thường.
4. Chuẩn hóa và xuất dữ liệu sạch theo cấu trúc bảng `fact_price` / `dim_hotel`.

Danh sách khách sạn theo dõi lấy theo danh mục hiện có trong `src/frontend/src/data.js`.
