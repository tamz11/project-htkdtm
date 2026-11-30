# Từ điển dữ liệu – Bảng giá phòng quan sát

| Cột | Ý nghĩa | Kiểu | Đơn vị / định dạng | Bắt buộc | Ánh xạ CSDL |
| :--- | :--- | :--- | :--- | :-: | :--- |
| hotel | Tên khách sạn | Text | Khớp danh mục khách sạn | Có | dim_hotel.hotel_name |
| city | Thành phố | Text | | Có | dim_hotel.city |
| area | Quận/khu vực | Text | | Có | dim_hotel.area |
| stars | Hạng sao | Số nguyên | 1–5 | Có | dim_hotel.star_rating |
| rating | Điểm đánh giá | Số thực | Thang 0–5 | Không | dim_hotel.guest_rating |
| roomType | Loại phòng | Text | | Có | dim_room.room_type_name |
| price | Giá quan sát | Số nguyên | VND / đêm | Có | fact_price.observed_price_vnd |
| taxFee | Thuế/phí chưa gồm trong giá | Số nguyên | VND, 0 nếu đã gồm | Có | fact_price.tax_fee_vnd |
| observedDate | Ngày xem giá | Ngày | YYYY-MM-DD | Có | fact_price.observed_date_id |
| stayDate | Ngày lưu trú (nhận phòng) | Ngày | YYYY-MM-DD | Có | fact_price.stay_date_id |
| guests | Số khách | Số nguyên | Người | Có | fact_price.guest_count |
| channel | Kênh ghi nhận giá | Text | Booking / Agoda / Website | Có | dim_channel.channel_name |
| cancellation | Điều kiện hủy | Text | | Có | fact_price.cancellation_policy |
| url | Đường dẫn trang đã xem | Text | | Không | |
| note | Ghi chú | Text | | Không | |
| isSimulated | 1 = dữ liệu mô phỏng, 0 = thu thập thực tế | Số nguyên | 0/1 | Có | fact_price.is_simulated |

## Quy tắc chất lượng dự kiến

- Bỏ dòng thiếu `hotel`, `roomType`, `price`, `stayDate`.
- Bản ghi trùng: cùng `hotel`, `roomType`, `stayDate`, `observedDate`, `channel` → giữ một dòng.
- Giá bất thường: ngoài khoảng Q1 − 1,5·IQR đến Q3 + 1,5·IQR theo từng khách sạn → kiểm tra lại, ghi vào nhật ký xử lý.
