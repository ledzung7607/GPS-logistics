# Data Quality Upgrade — v1.2

Đối chiếu ID theo RTM v1.1 (nguồn Gps Log (2).pdf, 17/12/2026):

| Phạm vi | Trạng thái v1.2 | Bằng chứng |
|---|---|---|
| DFD Process 2.0 / D5 | Đã triển khai phần delivery | data.clean_input, ingest.import_data, import_batches / import_errors, Data management |
| FR-01 / FR-16 | Đã có | CSV/XLSX; xác minh đủ cột, xem trước, nhập có xác nhận |
| FR-17 | Một phần | Giờ UTC và thời lượng được xác minh; chưa có start/end GPS thực |
| NFR-03 | Đã chuẩn hóa | Nhiều định dạng đầu vào có múi giờ rõ ràng → UTC ISO 8601 Z |
| NFR-07/08/09 | Cải thiện | CleaningReport, clean_row, clean_input dùng chung giữa preview và import; module ingest riêng |
| NFR-11 | Có quy trình tái lập | README, 21 test, 2 script benchmark |
| NFR-13 | Git cục bộ | 4 commit thực tế (baseline nhập lại + phiên bản nâng cấp) |
| NFR-16/17 | Đạt benchmark Linux | 1.000 dòng; đo pipeline và ASGI TestClient; cần xác nhận PC Windows |
| NFR-18 | Đã triển khai | Từ chối mặc định khi có dòng loại; không ghi đè dữ liệu nếu lỗi hệ thống; test rollback |
| NFR-19 | Đã triển khai | Lỗi theo lô, số record, tên trường, mã lỗi, mô tả; D5 phân trang |
| NFR-20/21 | Chưa nghiệm thu | Chrome/Edge Windows và khả năng đọc giao diện |
| GPS thực / FR-23,27,45 | Chờ dữ liệu thực | Không gán dữ liệu giả thành dữ liệu thật |

Không đánh dấu DFD 2.0 hoàn tất đối với GPS thực. Bảng bên dưới là lịch sử trạng thái các phiên bản cũ, không phải trạng thái hiện tại riêng cho D5.

# Stability patch — v1.1.1

- NFR-03: chuẩn hóa datetime UTC hậu tố Z trong API, cả metadata cũ khi trả về.
- NFR-06 / D6: ngưỡng dừng GPS demo lưu trong Settings; API dùng cấu hình trừ khi yêu cầu có giá trị ghi đè hợp lệ.
- NFR-07: cải thiện tên biến trong chuẩn hóa dữ liệu/KPI; chưa refactor toàn bộ chương trình.
- NFR-11: hướng dẫn tái lập kết quả. NFR-16/17: benchmark pipeline 1.000 dòng đạt mục tiêu trên Linux; kiểm thử trên PC Windows chưa nghiệm thu.
- NFR-13: Git cục bộ được đóng gói với lịch sử nhập các phiên bản nguồn thực tế, không dựng lại các commit lịch sử giả.
- FR-23: risk_rate và risk_sample điều khiển Risk Insights theo nhóm dữ liệu, không đồng nghĩa repeated_late theo tài xế. FR-23 chưa hoàn tất với tài xế thực.
- Viewer vẫn được đọc/xuất theo ma trận quyền hiện tại; không được nhập hoặc sửa cấu hình.
- DFD Process 2.0/D5: cơ chế reject toàn bộ lô khi lỗi vẫn giữ nguyên. Chưa có pipeline làm sạch GPS tự động và bảng lỗi chi tiết.
- Các yêu cầu phụ thuộc dữ liệu GPS/tài xế thực và kiểm thử trực quan Chrome/Edge vẫn chưa nghiệm thu.

# Traceability — v1.1 upgrade

Các dòng bên dưới kế thừa bảng FR v1.0. Cập nhật: FR-09/10 đã có ngưỡng số phút phân loại thời lượng và lọc; FR-31/35/36 có phân nhóm ngày/tuần/tháng và so sánh kỳ độc lập, completion status vẫn thiếu; FR-49/50 có workbook Excel và in/lưu PDF qua trình duyệt. Xác thực backend, role-based access, nhật ký, preview và cấu hình cũng được bổ sung. Cần đối chiếu với tài liệu FR/NFR gốc trước nghiệm thu; các yêu cầu GPS thực chưa thực hiện.

# Traceability — slide requirements vs v1.0

The system is a working academic prototype, not a verified production release. This status is based on the slide requirements and the 15-column dataset; fields absent from the data are not fabricated as real facts.

| Original FR | v1.0 status | Evidence/limitation |
|---|---|---|
| FR-01, 02, 04, 05, 06 | Implemented | CSV/XLSX import, ID search, dates, sorting and count |
| FR-03, 08, 11–14 | Simulation only | driver IDs and trip groups are generated, not observed |
| FR-07 | Adapted | source delivery duration available; trip start/end simulated |
| FR-09, 10 | Implemented v1.1 at delivery grain | Configurable short/normal/long duration thresholds and filter |
| FR-15, 16 | Implemented | filtered export; required column checks |
| FR-17 | Partial | input UTC and duration validation; real start/end fields absent |
| FR-18–20 | Simulation only | linked demo routes, point sequence, Haversine |
| FR-21 | Implemented | duration <= promised time |
| FR-22, 23, 25 | Partial / simulation | demo driver KPIs shown; repeated late flag threshold pending |
| FR-24 | Implemented | rule-based review of historical groups |
| FR-26, 27 | Partial / simulation | list and select one driver, compare two; multi-driver filtering pending |
| FR-28 | Not implemented | source delivery completion status absent |
| FR-29, 30 | Implemented | punctuality and date range filters |
| FR-31, 35, 36 | Partial / upgraded v1.1 | Daily/weekly/monthly aggregates and independent date-period comparisons implemented; delivery completion status absent |
| FR-32, 33, 34 | Simulation only | linked demo history, trip detail and driver comparison |
| FR-37 | Implemented (derived) | late records with calculated deadline/arrival in record detail |
| FR-38 | Partial | source distance summary; simulated GPS distance per selected trip |
| FR-39–42 | Simulation only | trip selection, schematic plot/reset, start/end, point count |
| FR-43, 44, 45 | Pending | list missing GPS, distance and rate filters not yet implemented |
| FR-46 | Implemented (delivery grain) | month summary of source deliveries |
| FR-47, 48 | Simulation only | demo driver summary and CSV |
| FR-49, 50 | Implemented | export KPI summary and print-friendly reports page |

NFR notes: UTF-8 import/export, standard fields, UTC and metric units, modular code, shared calculations, sample source records, setup and backup steps, transactional import recovery, empty-result handling, no personal addresses/phone fields in reports, and offline core analysis are addressed. Configurable duration thresholds now implemented; See the v1.1.1 update above for local Git/benchmark evidence. Chrome/Edge target-browser testing and accessibility review remain to be confirmed before formal acceptance.
