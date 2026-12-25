# Logistics Intelligence System (LIS) — v1.2

Nguyên mẫu đồ án System Analysis and Design: phân tích hiệu quả giao hàng dựa trên dataset `Dataset_LIS.xlsx` và trình diễn cơ chế GPS. Giao diện nghiệp vụ tiếng Anh, màn hình chào và đăng nhập tiếng Việt, giữ nguyên phong cách của v1.0. Bản v1.2 bổ sung pipeline làm sạch delivery CSV/XLSX và bảng lỗi D5 trên nền v1.1.1; không sửa dataset nguồn hoặc thêm GPS thực.

## Cập nhật: import đầy đủ 30 cột

15 cột bắt buộc như cũ, thêm 15 cột GPS/vận hành (có đủ cả nhóm hoặc không có cột nào). Màn GPS và Driver dùng dữ liệu từ file import; phần 180 chuyến giả lập đã được bỏ. Các đoạn bên dưới còn mô tả mô phỏng hoặc 30.000 dòng là của bản cũ.
DB kèm theo đã nạp sẵn 10.000 đơn. Xóa `data/logistics.sqlite3` sẽ quay về dataset 30.000 dòng không có GPS.

## Chạy trên Windows (đề xuất)

1. Giải nén toàn bộ thư mục ZIP.
2. Cài Python 3.11 trở lên từ python.org nếu chưa có. Chọn Add Python to PATH.
3. Nhấp đúp **START_WINDOWS.bat**. Lần đầu hệ thống cần Internet để cài các thư viện.
4. Khi cửa sổ lệnh hiện "Uvicorn running", mở **http://127.0.0.1:8000** trong Chrome hoặc Edge. Nếu trang được mở sớm và báo lỗi, tải lại.
5. Chọn Đăng nhập, dùng tài khoản demo **admin / LISdemo123!** trong lần chạy đầu; đổi mật khẩu trong Settings & accounts nếu sử dụng với dữ liệu riêng.
   Nếu chuyển DB đã sử dụng từ v1.1 sang, tài khoản và mật khẩu cũ được giữ nguyên; không tự đặt lại. Hãy đổi mật khẩu nếu còn dùng mật khẩu demo cũ.
6. Giữ cửa sổ lệnh mở trong lúc sử dụng. Ctrl+C để tắt máy chủ.

Hoặc từ PowerShell trong thư mục dự án:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
```

Trên macOS/Linux: chạy `bash START_MAC_LINUX.sh`. Sau khi cài xong, tính năng chính chạy ngoại tuyến, không có dịch vụ bản đồ hoặc tài khoản bên ngoài.

## Các màn hình

- Overview: KPI từ bộ lọc, tỷ lệ đúng hạn, biểu đồ tháng, phân tích lưu lượng và cảnh báo.
- Deliveries: tìm mã đơn, lọc theo ngày, phương tiện, giao thông, thời tiết, khu vực, đúng/trễ; sắp xếp, phân trang, chi tiết, xuất CSV.
- Performance analysis: nhóm giao thông/thời tiết/phương tiện/khu vực/giờ; min, max, trung bình, tổng quãng đường; nhóm ngày, tuần (bắt đầu thứ Hai) và tháng; so sánh hai khoảng ngày độc lập; phân nhóm Short/Normal/Long và lọc theo thời lượng.
- Risk insights: phân tích mô tả nhóm có tỷ lệ đúng hạn dưới ngưỡng cấu hình và đủ số mẫu tối thiểu, gợi ý điều tra theo quy tắc, không khẳng định nguyên nhân.
- GPS routes: 180 chuyến mô phỏng (hoặc ít hơn nếu số bản ghi nhỏ), điểm đầu/cuối, tọa độ, dấu thời gian, tổng khoảng cách Haversine, ngưỡng dừng cấu hình, xem điểm GPS. Bản đồ là sơ đồ tọa độ ngoại tuyến, không phải bản đồ đường phố.
- Driver & trip review: tài xế/phương tiện mô phỏng; tổng số chuyến, thời gian, tỷ lệ đúng hạn, lịch sử và so sánh hai nhóm.
- Data management: preview và làm sạch CSV/XLSX không ghi database; báo cáo bản ghi hợp lệ, dòng lỗi, trùng và chuẩn hóa; nhập thay thế có xác nhận (mặc định từ chối nếu có dòng loại), D5 chi tiết theo lô và dòng, sao lưu CSV. Chỉ Admin/Manager được nhập.
- Reports: tải CSV dữ liệu lọc/KPI/đơn trễ/phân hệ mô phỏng; Excel gồm 6 sheet (KPI, Monthly, Weekly, Daily, Duration groups, Delivery records); in tổng quan hoặc Save as PDF từ trình duyệt.
- Settings & accounts: ngưỡng phân nhóm, ngưỡng cảnh báo, tài khoản, vai trò, đổi mật khẩu và nhật ký hoạt động.

## Dữ liệu

`data/deliveries.csv` được chuyển nguyên 30.000 dòng và 15 trường từ dataset Excel đã cung cấp, không thêm hàng giả vào bộ dữ liệu nguồn. SQLite được tạo tự động khi chạy lần đầu ở `data/logistics.sqlite3`. Không cần tạo cơ sở dữ liệu thủ công.

File mẫu D5 trong samples không được tự động nhập. Kiểm tra ban đầu: 30.000 bản ghi, 22.571 đúng hạn, 7.429 trễ, tỷ lệ đúng hạn 75,24%. Thời gian giao hàng trung bình 50,76 phút, khoảng cách trung bình 10,45 km. Khoảng thời gian dispatch theo UTC: 01/01–29/06/2025.

Định nghĩa:
- On time = delivery_duration_minutes <= promised_minutes. Tỷ lệ đúng hạn = số đơn đúng hạn / số bản ghi đủ điều kiện (tại đây, mọi dòng đã xác thực).
- Variance (phút) = delivery_duration_minutes - promised_minutes.
- Arrival và deadline được tính từ dispatch_datetime cộng thời gian tương ứng, không phải timestamp GPS quan sát độc lập.
- Quãng đường nguồn được lấy từ distance_km. Quãng đường GPS chỉ nằm trong phân hệ mô phỏng.
- Không có dữ liệu thực về driver_id, vehicle_id, trip_id, delivery_status, GPS points hoặc tuyến đường kế hoạch; không suy diễn danh tính tài xế từ kinh nghiệm.
- Trong phân hệ mô phỏng, mỗi trip tương ứng một bản ghi nguồn mẫu. ID, tuyến GPS, điểm dừng và planned_distance được sinh xác định bằng seed; đây không phải thực tế. Các tọa độ chỉ để minh họa. GPS giả lập hoàn toàn tách khỏi KPI chính.
- Điều kiện dừng demo: đoạn đôi GPS liên tiếp cách nhau dưới 0,03 km và khoảng thời gian >= ngưỡng do người dùng đặt. Phần demo không đánh giá nguyên nhân/dừng hợp lệ.

## Kiến trúc

- Frontend: HTML/CSS/JavaScript thuần, responsive và không cần NPM hay internet khi chạy.
- Backend: FastAPI, Python.
- Database: SQLite.
- API tài liệu tương tác: http://127.0.0.1:8000/docs
- Dữ liệu nguồn được kiểm tra và ghi transactional; dữ liệu lỗi không ghi đè bộ đã được chấp nhận.
- Chạy cục bộ trên 127.0.0.1. Backend xác thực mật khẩu bằng PBKDF2-SHA256 với salt riêng, dùng session token ngẫu nhiên (hash trong database), cookie HttpOnly/SameSite=Strict, thời hạn 8 giờ, kiểm tra vai trò và giới hạn thử mật khẩu cơ bản. Tài khoản demo có mật khẩu công khai; đổi mật khẩu trước khi sử dụng dữ liệu riêng. Đây vẫn là prototype local, chưa được kiểm toán bảo mật hoặc thiết kế chạy Internet/multi-user production.

```
app/data.py        validation, SQLite, simulation, Haversine
app/analytics.py   shared filters, KPI, CSV export
app/main.py        API and authentication middleware
app/admin.py       account, session, settings and audit persistence
app/upgrade.py     extended analytics, account and export API
app/ingest.py      DFD 2.0 import/preview, D5 batches and errors
static/           HTML, CSS, JS UI
data/deliveries.csv   30k records
tests/test_system.py   API and data checks
```

## Kiểm thử

Sau setup, cài thêm httpx để chạy FastAPI TestClient:
```
python -m pip install httpx
python -m unittest discover -s tests -v
```
Nếu dùng Windows venv, thay python bằng `.\.venv\Scripts\python.exe`.

21 kiểm thử tự động (15 kế thừa + 6 cho D5) đã chạy thành công trên Linux/Python 3.12. Test dùng DB tạm, không sửa DB làm việc. JavaScript qua kiểm tra cú pháp. Benchmark 1.000 dòng:

```
python tools/benchmark.py
python tools/benchmark_api.py
```

Cả hai benchmark dùng DB tạm; bản API dùng FastAPI TestClient (không có network hoặc trình duyệt). Kết quả và giới hạn nằm trong `BENCHMARK_V1.2.md`. Kiểm thử trên Windows và Chrome/Edge vẫn cần thực hiện.

Lịch sử Git cục bộ: chạy `git log --oneline` trong thư mục dự án. Bốn commit ghi nhận v1.0, v1.1, v1.1.1 và v1.2. Hai baseline được nhập từ mã nguồn đã cung cấp lúc đóng gói v1.1.1, không phải lịch sử làm việc giả từ ngày cũ. Không có remote, không đưa dữ liệu gốc/SQLite vào lịch sử.

## Thử D5 (không thay dataset)

1. Login Admin hoặc Manager; mở **Data management**.
2. Chọn file mẫu `samples/D5_validation_demo.csv` (dữ liệu kiểm thử cố ý có lỗi, không phải dữ liệu thực).
3. Bấm **Preview & validate**. Kết quả dự kiến: 8 dòng không rỗng, 2 hợp lệ, 1 trùng chính xác, 5 lỗi, 1 dòng trống, 1 dòng hợp lệ được chuẩn hóa; 6 vấn đề.
4. Để xem D5 mà vẫn giữ dữ liệu, chỉ đánh dấu xác nhận **Replace the accepted local dataset**, không bật **Allow excluding duplicate or invalid rows**, rồi bấm Import dataset. Yêu cầu bị từ chối, 30.000 dòng còn nguyên. Mở batch tương ứng ở **Data quality log (D5)** để xem từng lỗi.
5. Chỉ trên bản DB thử nghiệm đã sao lưu, bật cho phép loại dòng rồi Import: đúng 2 dòng hợp lệ thay thế dataset. Không làm bước này trên DB làm việc nếu chỉ muốn demo preview.

Chi tiết quy trình, bảng dữ liệu D5, hoạt động và use case tại `DFD_2_D5.md`.

## Quy ước v1.2

- Dấu thời gian datetime của API dùng UTC với hậu tố Z; ngày nhóm không có phần giờ. Bản ghi nguồn không bị ghi đè khi triển khai bản vá.
- KPI, tỷ lệ và các đại lượng liên tục hiển thị hai chữ số thập phân; Excel định dạng các trường KPI/variance theo 0.00; CSV giữ giá trị số, các trường nguồn giữ độ chính xác gốc, số đếm là số nguyên; tọa độ GPS demo tối đa 7 chữ số thập phân.
- Giới hạn 15 lần đăng nhập thất bại trong 60 giây theo địa chỉ client, lưu SQLite qua khởi động lại; không lưu mật khẩu thử. Đây là cơ chế cơ bản cho demo local, không phải bảo vệ toàn diện.

## Backup và reset

Tắt server trước khi sao lưu. Copy file `data/logistics.sqlite3` sang nơi backup. Có thể xuất CSV qua Data management. Để khôi phục dataset gốc, dừng server, sao lưu file DB đang dùng, rồi xóa bản DB cục bộ và chạy lại hệ thống. File CSV gốc không bị sửa.

## Phạm vi tiếp theo

Đây là phiên bản 1.2, không phải toàn bộ 50 FR và 25 NFR đã nghiệm thu. Cần dữ liệu GPS/tài xế/chuyến thực để bỏ mô phỏng. Tích hợp route planning, bản đồ đường phố, delivery status, phân tích chênh lệch thời gian theo kế hoạch và dự đoán ETA/ML là phần mở rộng; chưa được triển khai.

## Quyền truy cập

| Tính năng | Admin | Manager | Viewer |
|---|---|---|---|
| Xem dữ liệu, phân tích, GPS demo, xuất báo cáo | Có | Có | Có |
| Xem trước/nhập dữ liệu, xem lịch sử import | Có | Có | Không |
| Đổi mật khẩu bản thân | Có | Có | Có |
| Thay đổi cấu hình, tạo tài khoản, đổi vai trò người khác, toàn bộ audit log | Có | Không | Không |

**Phân loại thời lượng mặc định:** Short < 30 phút; Normal 30–60 phút (bao gồm hai mốc); Long > 60 phút. Admin có thể thay đổi. Mặc định rà soát nhóm có tỷ lệ đúng hạn dưới 80% và ít nhất 10 bản ghi. Ngưỡng dừng GPS demo mặc định 5 phút, lưu trong Settings; có thể chỉnh tạm khi xem từng chuyến. Chênh lệch tỷ lệ đúng hạn trong so sánh kỳ dùng điểm phần trăm (pp).

**Lộ trình dataset mới:** giữ nguyên bảng deliveries và phân hệ sim_trips; khi có dữ liệu thật mới bổ sung bảng warehouse/location/driver/vehicle/trip/GPS theo khóa định danh và thời gian thực. Không coi 180 chuyến giả lập là dữ liệu GPS thực. Machine Learning và trạng thái giao hàng thực tế chưa tích hợp.
