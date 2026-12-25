# DFD Process 2.0 – Làm sạch dữ liệu và D5 (v1.2)

Phạm vi: delivery CSV/XLSX 15 trường của dataset hiện tại. Đây là đối chiếu phần đã sửa với DFD/Activity/Use Case; không thay thế toàn bộ sơ đồ gốc, không xác nhận GPS thực.

## DFD cấp chi tiết (phần delivery)

```mermaid
flowchart LR
    U[Admin / Manager] -->|CSV or XLSX| P21[2.1 Read and check columns]
    P21 --> P22[2.2 Validate and normalize rows]
    P22 --> P23[2.3 Find duplicate and conflicting IDs]
    P23 --> P24[2.4 Return validation report]
    P24 -->|Preview report| U
    U -->|Submit and choose exclusion policy| P25[2.5 Apply import policy and write transaction]
    P23 -->|Validated delivery rows and issues| P25
    P25 -->|Accepted only| D[(Accepted deliveries and metadata)]
    P25 -->|Errors and import result| D5[(D5 import batches and row issues)]
    D5 -->|Batch details and errors| U
    D -->|Accepted data| A[Existing analytics]
```

D5 ghi mỗi lần thực hiện import (kể cả từ chối). Preview không thay đổi database. Dữ liệu lỗi không đi vào bảng deliveries. D5 không chứa giá trị gốc của dòng lỗi; lưu số record logic (header là 1), trường, mã lỗi và mô tả. CSV có ô nhiều dòng vẫn tính theo record, không phải dòng vật lý.

## Activity – Import & cleaning

```mermaid
flowchart TD
    A[Choose file] --> B[Validate header and format]
    B --> C{File readable and schema valid?}
    C -->|No| X[Reject; log D5 on submit]
    C -->|Yes| D[Normalize and validate every record]
    D --> E[Remove exact duplicates; quarantine conflicting valid IDs]
    E --> F[Produce preview counts and issue list]
    F --> G{Submit import?}
    G -->|No| H[Preview only; database unchanged]
    G -->|Yes| I{At least one valid record?}
    I -->|No| X
    I -->|Yes| J{Excluded rows?}
    J -->|Yes| K{Allow exclusions explicitly?}
    K -->|No| X
    K -->|Yes| L[Atomic replacement with D5 and audit]
    J -->|No| L
    L --> M{Commit successful?}
    M -->|No| X
    M -->|Yes| N[Refresh summaries and demonstration trips]
    X --> O[Retain previously accepted dataset]
```

## Use case – Import / Review Data Quality

- Actor: Admin, Manager. Viewer không được import, preview hoặc đọc D5; giữ quyền xem/xuất phân tích hiện có.
- Tiền điều kiện: đăng nhập và có quyền import.
- Luồng chính: chọn CSV/XLSX → preview (tùy chọn, không ghi DB) → xác nhận thay thế → kiểm tra toàn file → nếu có dòng bị loại, cần cho phép rõ ràng → cập nhật deliveries, metadata, simulation demo, D5, audit trong cùng giao dịch → xem batch và lỗi.
- Luồng thay thế: thiếu cột, file không đọc được, tất cả dòng lỗi hoặc chưa cho phép loại dòng → từ chối, ghi D5, giữ bộ dữ liệu cũ. Lỗi ghi DB → rollback và ghi nhận thất bại nếu DB còn ghi được.
- Hậu điều kiện: không có dòng lỗi/trùng ID trong dataset đã nhận; D5 ghi kết quả và số bản ghi đã nhập.

## Quy tắc làm sạch

1. UTF-8 CSV hoặc XLSX (sheet đang active), tối đa 50 MB và 250.000 record đầu vào kể cả dòng rỗng; không tự sửa header bị thiếu/trùng.
2. Bỏ khoảng trắng đầu/cuối và bỏ qua dòng trống. Ngày giờ hỗ trợ ISO 8601, YYYY/MM/DD hoặc DD/MM/YYYY (quy ước ngày trước tháng, không hỗ trợ MM/DD/YYYY); yêu cầu Z, +07:00 hoặc offset rõ ràng. Chuẩn hóa về UTC Z. Không tự đoán múi giờ hoặc ngày.
3. Kiểm tra đủ giá trị, đúng kiểu số hữu hạn, phạm vi, số nguyên cho trường đếm và UTC weekday/dispatch_hour khớp thời gian. Quarantine dòng lỗi. Không tự chỉnh timestamp, thời lượng, số đo sai hoặc điền dữ liệu thiếu.
4. Nếu tất cả bản ghi hợp lệ có cùng delivery_id và cùng nội dung sau chuẩn hóa, giữ bản đầu và ghi lỗi duplicate_exact cho bản sau. Nếu các bản ghi hợp lệ cùng ID mâu thuẫn, loại tất cả các bản hợp lệ của ID đó; mỗi record có một mã lỗi chính. Dòng không hợp lệ đã bị loại riêng.
5. Mặc định chặn lô có dòng bị loại; chỉ khi gửi allow_partial=true mới nhập phần hợp lệ. Không nhập khi không có dòng hợp lệ dù đã cho phép. Blank rows không phải lỗi.
6. Preview hiển thị tối đa 5 dòng hợp lệ và 20 lỗi đầu; mọi lỗi của lô thực sự submit được lưu D5 và phân trang. Lỗi cấu trúc file là fatal, không cam kết đếm toàn bộ dòng khi không thể đọc tiếp.

## D5 – data stores and API

| Table | Purpose |
|---|---|
| import_batches | id, time UTC, actor, filename, status, input/blank/valid/normalized/duplicate/invalid/issue/imported counts, result detail |
| import_errors | id, batch_id, row_number, field, code, message |

Trạng thái: accepted, accepted_with_exclusions, rejected. Các bảng cũ vẫn giữ nguyên; migration tự chạy khi startup.

| API | Method |
|---|---|
| /api/import/preview | POST, non-mutating |
| /api/import | POST, allow_partial defaults false |
| /api/import/batches | GET, paginated |
| /api/import/batches/{batch_id}/issues | GET, paginated |

Kiểm thử ở tests/test_ingest.py. File samples/D5_validation_demo.csv chỉ để preview/demo, không phải dữ liệu giao hàng thực. GPS/tọa độ/tốc độ/start-end thực chờ dataset có schema phù hợp.
