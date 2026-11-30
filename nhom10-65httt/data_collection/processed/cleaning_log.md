# Nhật ký tiền xử lý dữ liệu

- Tệp nguồn: `raw/price_collection_simulated.xlsx`
- Số dòng ban đầu: 120
- Số dòng sạch: 120
- Số dòng mô phỏng (isSimulated = 1): 120 / 120
- **Lưu ý:** dữ liệu mô phỏng, không phải giá thu thập thực tế (Đề cương mục 3.3).
- Số khách sạn có dữ liệu: 20
- Số dòng gắn cờ giá bất thường (IQR): 1

| Bước | Trước | Sau | Loại bỏ |
| :--- | :-: | :-: | :-: |
| Bỏ dòng thiếu hotel/roomType/price/stayDate | 120 | 120 | 0 |
| Bỏ dòng giá hoặc ngày lưu trú không hợp lệ | 120 | 120 | 0 |
| Loại bản ghi trùng | 120 | 120 | 0 |
