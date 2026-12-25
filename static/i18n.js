/* EN <-> VI switcher. Translates text on screen only; data, values and exports are unchanged. */
(()=>{
const T=`Introduction page|Trang giới thiệu
LOGISTICS IQ portal and sign in|Cổng giới thiệu và đăng nhập LOGISTICS IQ
Introduction navigation|Điều hướng giới thiệu
Home|Trang chủ
Features|Tính năng
KPI analysis|Phân tích KPI
Sign in|Đăng nhập
GPS Operations & Journey Analysis System|Hệ thống Điều hành & Phân tích Hành trình GPS
Journey analysis|Phân tích hành trình
With GPS data|Bằng dữ liệu GPS
Import and analyse historical delivery & GPS data from CSV/XLSX files: distance (Haversine), trip time, unusual stops and operational KPIs.|Nền tảng nhập và phân tích dữ liệu lịch sử giao hàng & GPS từ tệp CSV/XLSX giúp tính quãng đường (Haversine), đo thời gian chuyến xe, phát hiện điểm dừng bất thường và đánh giá KPI vận hành.
Get started|Bắt đầu trải nghiệm
View system structure|Xem cấu trúc hệ thống
System metrics|Chỉ số hệ thống
DATASET READY|DATASET SẴN SÀNG
Historical records|Bản ghi lịch sử
On-time rate|Tỷ lệ đúng hạn
GPS routes|Tuyến GPS
Average length|Độ dài TB
Sign in to LOGISTICS IQ|Đăng nhập LOGISTICS IQ
Smart|Điều phối
dispatching.|Thông minh.
Turn historical GPS data into accurate operational insight.|Biến dữ liệu GPS lịch sử thành thông tin vận hành chính xác.
Back to home|Quay lại trang chủ
System sign in|Đăng nhập hệ thống
Sign in to continue to the data analysis workspace.|Đăng nhập để tiếp tục vào không gian phân tích dữ liệu.
Username|Tên đăng nhập
Enter username|Nhập tên đăng nhập
Password|Mật khẩu
Show password|Hiện mật khẩu
Hide password|Ẩn mật khẩu
SIGN IN|ĐĂNG NHẬP
Quick fill|Điền nhanh
Sign out to the login screen|Đăng xuất về màn hình đăng nhập
Sign out|Đăng xuất
Close|Đóng
Sign in now →|Đăng nhập ngay →
Please enter your username.|Vui lòng nhập tên đăng nhập.
Please enter your password.|Vui lòng nhập mật khẩu.
VERIFYING...|ĐANG XÁC THỰC...
Signed in to LOGISTICS IQ|Đăng nhập thành công vào LOGISTICS IQ
You have signed out|Đã đăng xuất khỏi phiên làm việc
LOGISTICS IQ structure|Cấu trúc LOGISTICS IQ
Offline transport data processing with FastAPI + SQLite:|Hệ thống xử lý dữ liệu vận tải ngoại tuyến bằng FastAPI + SQLite:
Track on-time rate, monthly trends and risk alerts.|Theo dõi tỷ lệ đúng hạn, xu hướng tháng và cảnh báo nhóm rủi ro.
Filter, search by ID, sort and export filtered CSV.|Lọc, tìm kiếm theo mã đơn, sắp xếp và xuất CSV theo bộ lọc.
10,000 GPS routes from the imported file, with a configurable stop threshold.|Hiển thị 10.000 tuyến GPS từ file import với ngưỡng dừng cấu hình được.
KPI & data analysis|Phân tích KPI & Dữ liệu
Overview|Tổng quan
Deliveries|Đơn giao hàng
Performance analysis|Phân tích hiệu suất
Risk insights|Phân tích rủi ro
GPS routes|Tuyến GPS
Driver & trip review|Tài xế & chuyến đi
Data management|Quản lý dữ liệu
Reports & exports|Báo cáo & xuất file
Settings & accounts|Cài đặt & tài khoản
Workspace|Không gian làm việc
Local workspace|Không gian cục bộ
Offline analysis available|Phân tích ngoại tuyến được
Historical data|Dữ liệu lịch sử
Refresh data|Làm mới dữ liệu
Data refreshed|Đã làm mới dữ liệu
Search Delivery ID (e.g. DLV-000001)|Tìm mã đơn (vd. DLV-000001)
OPERATIONS|VẬN HÀNH
GPS & DRIVERS|GPS & TÀI XẾ
DATA & REPORTS|DỮ LIỆU & BÁO CÁO
Loading dataset…|Đang tải dữ liệu…
Loading…|Đang tải…
Session expired. Please sign in again.|Phiên đã hết hạn. Vui lòng đăng nhập lại.
Request failed|Yêu cầu thất bại
On time|Đúng hạn
Late|Trễ
All|Tất cả
Delivery ID|Mã đơn
From (UTC)|Từ ngày (UTC)
To (UTC)|Đến ngày (UTC)
Vehicle|Phương tiện
Traffic|Giao thông
Weather|Thời tiết
Area|Khu vực
Punctuality|Tình trạng đúng hạn
Duration group|Nhóm thời lượng
Apply|Áp dụng
Reset|Đặt lại
Motorbike|Xe máy
Van|Xe van
Truck|Xe tải
Low|Thấp
Medium|Trung bình
High|Cao
Clear|Quang đãng
Rain|Mưa
Storm|Bão
Urban|Đô thị
Suburban|Ngoại ô
Rural|Nông thôn
Short|Ngắn
Long|Dài
Total deliveries|Tổng đơn giao
Records in selected period|Bản ghi trong kỳ đã chọn
On-time delivery|Giao đúng hạn
Late deliveries|Đơn giao trễ
of selected records|trên số bản ghi đã chọn
Average duration|Thời lượng trung bình
Average distance|Quãng đường trung bình
No matching records|Không có bản ghi phù hợp
No records|Không có bản ghi
Segment|Phân khúc
Avg. duration|Thời lượng TB
Avg. distance|Quãng đường TB
Operations overview|Tổng quan vận hành
Delivery performance and operational exceptions across your imported dataset.|Hiệu suất giao hàng và các ngoại lệ vận hành trong dữ liệu đã nhập.
Export KPI|Xuất KPI
Delivery volume|Số lượng đơn
Monthly on-time and late records|Đơn đúng hạn và trễ theo tháng
Delivery punctuality|Tỷ lệ đúng hạn giao hàng
Actual duration vs. promised time|Thời gian thực tế so với cam kết
On-time by traffic level|Đúng hạn theo giao thông
Percentage of records meeting the promised time|Tỷ lệ đơn đạt thời gian cam kết
View analysis|Xem phân tích
Operational review|Rà soát vận hành
Segments below the configured threshold|Phân khúc dưới ngưỡng cấu hình
View insights|Xem chi tiết rủi ro
Vehicle performance|Hiệu suất phương tiện
Compare delivery outcomes by vehicle category|So sánh kết quả theo loại xe
View deliveries|Xem đơn hàng
Delivery records|Danh sách đơn
Search, filter, inspect, sort and export the source records.|Tìm, lọc, xem, sắp xếp và xuất dữ liệu gốc.
Export filtered CSV|Xuất CSV đã lọc
Sort by|Sắp xếp theo
Dispatch time|Giờ xuất phát
Distance|Quãng đường
Duration|Thời lượng
Delay / variance|Độ trễ / chênh lệch
Order|Thứ tự
Dispatch (UTC)|Xuất phát (UTC)
Driver|Tài xế
Distance km|Quãng đường km
Promised min|Cam kết (phút)
Actual min|Thực tế (phút)
Variance min|Chênh lệch (phút)
No deliveries match the selected filters.|Không có đơn khớp bộ lọc.
Compare operational segments using the same punctuality and duration definitions.|So sánh các phân khúc theo cùng định nghĩa đúng hạn và thời lượng.
On-time delivery rate by traffic level|Tỷ lệ đúng hạn theo giao thông
On-time delivery rate by condition|Tỷ lệ đúng hạn theo điều kiện
Area type|Loại khu vực
On-time delivery rate by urban density|Tỷ lệ đúng hạn theo mật độ đô thị
Vehicle type|Loại xe
On-time delivery rate by vehicle category|Tỷ lệ đúng hạn theo loại xe
Dispatch hour|Giờ xuất phát
Punctuality by dispatch hour (UTC)|Đúng hạn theo giờ xuất phát (UTC)
Delivery duration range|Khoảng thời lượng giao
Summary for selected deliveries|Tóm tắt các đơn đã chọn
Minimum|Nhỏ nhất
Maximum|Lớn nhất
Mean|Trung bình
Late-only mean delay|Độ trễ TB (đơn trễ)
Total recorded distance|Tổng quãng đường
Avg. recorded distance|Quãng đường TB ghi nhận
Delivery risk insights|Phân tích rủi ro giao hàng
Historical patterns to guide investigation; not a predictive model or proof of cause.|Xu hướng lịch sử để định hướng điều tra; không phải mô hình dự báo hay bằng chứng nhân quả.
Export late records|Xuất đơn trễ
Selected historical records|Bản ghi lịch sử đã chọn
Actual duration above promise|Thời gian vượt cam kết
All selected records|Tất cả bản ghi đã chọn
Review threshold|Ngưỡng rà soát
Segments requiring review|Phân khúc cần rà soát
Condition|Điều kiện
Records|Bản ghi
Not enough records|Chưa đủ bản ghi
Recommended investigation|Hướng điều tra đề xuất
Actual duration|Thời gian thực tế
Promised duration|Thời gian cam kết
Package weight|Khối lượng hàng
Warehouse load|Tải kho
Driver experience|Kinh nghiệm tài xế
Stop sequence|Thứ tự điểm dừng
Variance|Chênh lệch
Trip ID|Mã chuyến
Driver ID|Mã tài xế
Vehicle ID|Mã xe
Delivery status|Trạng thái giao
Origin|Điểm đi
Destination|Điểm đến
Open GPS route|Mở tuyến GPS
This delivery has no GPS data.|Đơn này không có dữ liệu GPS.
GPS route inspection|Kiểm tra tuyến GPS
Routes, timestamps and speeds as supplied by the imported file.|Tuyến, thời điểm và tốc độ theo file đã nhập.
Delivery routes|Tuyến giao hàng
All hubs|Tất cả kho
All drivers|Tất cả tài xế
Recorded route preview|Xem trước tuyến
Street map (OpenStreetMap, needs Internet). Road route is estimated.|Bản đồ đường (OpenStreetMap, cần Internet). Tuyến đường là ước tính.
Reset view|Đặt lại khung nhìn
Stop threshold (min)|Ngưỡng dừng (phút)
Loading route…|Đang tải tuyến…
Finding a road route…|Đang tìm tuyến đường…
Road routing unavailable. Showing straight lines between GPS points.|Không tìm được tuyến đường. Đang hiện đường thẳng giữa các điểm GPS.
GPS trace|Vết GPS
Start|Bắt đầu
End|Kết thúc
Long stop|Dừng lâu
Long stops|Số lần dừng lâu
GPS distance|Quãng đường GPS
GPS points|Điểm GPS
Source distance|Quãng đường gốc
Distance variance|Chênh lệch quãng đường
Detected stationary intervals|Khoảng dừng phát hiện được
Latitude|Vĩ độ
Longitude|Kinh độ
No stationary interval reaches the configured threshold.|Không có khoảng dừng nào đạt ngưỡng.
View GPS point log|Xem nhật ký điểm GPS
Speed (km/h)|Tốc độ (km/h)
Export drivers|Xuất danh sách tài xế
Driver summary|Tổng hợp tài xế
Avg. time|Thời gian TB
Driver comparison|So sánh tài xế
Review driver|Tài xế cần xem
Choose driver|Chọn tài xế
Compare with|So sánh với
Summary|Tóm tắt
Shortest duration|Ngắn nhất
Longest duration|Dài nhất
Selected drivers|Tài xế đã chọn
Metric|Chỉ số
Delivery history|Lịch sử giao
Delivery|Đơn
Export deliveries|Xuất đơn hàng
Import and validate delivery data. Successful imports replace the current local dataset.|Nhập và kiểm tra dữ liệu. Nhập thành công sẽ thay thế dữ liệu hiện tại.
Source records|Bản ghi nguồn
Accepted records|Bản ghi hợp lệ
Columns|Số cột
First dispatch|Đơn đầu tiên
Last dispatch|Đơn cuối cùng
Import dataset|Nhập dữ liệu
Choose a delivery dataset|Chọn file dữ liệu giao hàng
Preview cleaned rows, duplicates and validation errors before replacing data.|Xem trước dòng sạch, dòng trùng và lỗi trước khi thay dữ liệu.
Replace the accepted local dataset|Thay thế dữ liệu hiện tại
Allow excluding duplicate or invalid rows|Cho phép loại dòng trùng hoặc lỗi
If unchecked, any excluded row blocks import. Review the preview first.|Nếu không chọn, chỉ một dòng lỗi cũng chặn việc nhập. Hãy xem trước.
Preview & validate|Xem trước & kiểm tra
Active dataset|Dữ liệu đang dùng
Source file|File nguồn
Imported|Đã nhập
Backup accepted records (CSV)|Sao lưu dữ liệu (CSV)
Data quality log (D5)|Nhật ký chất lượng dữ liệu (D5)
Review import batches and row-level errors.|Xem các lần nhập và lỗi từng dòng.
Import history|Lịch sử nhập
Time|Thời gian
Actor|Người thực hiện
Result|Kết quả
Details|Chi tiết
Accepted|Đã nhận
Rejected|Bị từ chối
Accepted With Exclusions|Đã nhận, có loại trừ
Input specification|Định dạng đầu vào
Required|Bắt buộc
Download Excel|Tải Excel
Print / save PDF|In / lưu PDF
Download CSV|Tải CSV
Filtered delivery records|Đơn hàng đã lọc
KPI summary|Tổng hợp KPI
GPS deliveries|Đơn có GPS
Performance summary|Tổng hợp hiệu suất
Download source-based records, KPI summaries and driver and GPS route reports.|Tải dữ liệu gốc, tổng hợp KPI, báo cáo tài xế và tuyến GPS.
Group by|Nhóm theo
Day|Ngày
Week|Tuần
Month|Tháng
Monthly|Theo tháng
Period comparison|So sánh theo kỳ
Period A from|Kỳ A từ
Period A to|Kỳ A đến
Period B from|Kỳ B từ
Period B to|Kỳ B đến
Compare periods|So sánh
Performance by period|Hiệu suất theo kỳ
Delivery count|Số đơn
Period A|Kỳ A
Period B|Kỳ B
Change B − A|Thay đổi B − A
Short duration (min)|Ngưỡng ngắn (phút)
Long duration (min)|Ngưỡng dài (phút)
On-time alert threshold (%)|Ngưỡng cảnh báo đúng hạn (%)
Minimum segment records|Số bản ghi tối thiểu
Default GPS stop threshold (min)|Ngưỡng dừng GPS mặc định (phút)
Save settings|Lưu cài đặt
Analysis settings saved.|Đã lưu cài đặt.
Analysis settings|Cài đặt phân tích
Your account|Tài khoản của bạn
Signed in as|Đang đăng nhập:
Current password|Mật khẩu hiện tại
New password|Mật khẩu mới
Change password|Đổi mật khẩu
Create a user|Tạo người dùng
Initial password|Mật khẩu ban đầu
Role|Vai trò
Viewer|Người xem
Manager|Quản lý
Admin|Quản trị
Create account|Tạo tài khoản
User accounts|Tài khoản người dùng
Created (UTC)|Ngày tạo (UTC)
Manage|Thao tác
Current user|Người dùng hiện tại
Activity log|Nhật ký hoạt động
Time (UTC)|Thời gian (UTC)
Action|Hành động
No activity yet.|Chưa có hoạt động.
Record|Dòng
Field|Trường
Code|Mã lỗi
Reason|Lý do
File|File
No validation issues.|Không có lỗi.
Input records|Bản ghi đầu vào
Valid records|Bản ghi hợp lệ
Normalized|Đã chuẩn hóa
Exact duplicates|Trùng hoàn toàn
Duplicates|Trùng
Invalid records|Bản ghi lỗi
Invalid|Lỗi
Blank rows|Dòng trống
Date range|Khoảng ngày
Cleaned sample|Mẫu dữ liệu sạch
Batch|Lần nhập
Issues|Lỗi
Upload your data here|Tải dữ liệu của bạn lên tại đây
1. Choose a CSV or Excel file → 2. Check for errors → 3. Import the data|1. Chọn file CSV hoặc Excel → 2. Kiểm tra lỗi → 3. Nhập dữ liệu
Go to data upload →|Đến trang tải dữ liệu →
⬇ Download error rows (Excel)|⬇ Tải các dòng lỗi (Excel)
Validating and importing…|Đang kiểm tra và nhập…
Validating file without changing the database…|Đang kiểm tra, chưa thay đổi dữ liệu…
Choose a CSV or XLSX file first.|Hãy chọn file CSV hoặc XLSX trước.
Review excluded rows before importing.|Xem các dòng bị loại trước khi nhập.
Unable to load data|Không tải được dữ liệu
Could not connect to the local server.|Không kết nối được máy chủ.
Import CSV/XLSX · Haversine Distance · Risk Insights · GPS Routes|Nhập CSV/XLSX · Haversine Distance · Risk Insights · GPS Routes
Flags segments whose on-time rate is below the configured threshold (default 80%).|Phát hiện phân khúc có tỷ lệ đúng hạn dưới ngưỡng cấu hình (mặc định 80%).`.split("\n").map(l=>l.split("|"));
const maps={vi:new Map(T),en:new Map(T.map(([a,b])=>[b,a]))};
// Sentences that contain numbers or names
const R={vi:[[/% of selected records$/,"% số bản ghi đã chọn"],[/^Page (\S+) of (\S+)/,"Trang $1 / $2"],[/^Previous$/,"Trước"],[/^Next$/,"Sau"],[/matching deliveries/,"đơn phù hợp"],[/^Last upload: (.*) \((\S+) issues\)/,"Lần tải gần nhất: $1 ($2 lỗi)"],[/^Import only (\S+) valid rows/,"Chỉ nhập $1 dòng hợp lệ"],[/^Not imported: the file has (\S+) errors.*/,"Chưa nhập: file có $1 lỗi hoặc dòng trùng. Dữ liệu cũ vẫn giữ nguyên."],[/^Import rejected:/,"Bị từ chối:"],[/^Validation passed:/,"Kiểm tra đạt:"],[/^Validation rejected:/,"Không đạt:"],[/^Validation issues \(first (\S+) of (\S+)\)/,"Lỗi (hiện $1 / $2)"],[/^Average distance:/,"Quãng đường TB:"],[/\bon time\b/,"đúng hạn"],[/^Blue: estimated road route from origin to destination \((.*) km\).*/,"Xanh: tuyến đường ước tính ($1 km), không phải đường xe đã đi. Chấm: điểm GPS được căn lên tuyến để hiển thị; quãng đường GPS dùng tọa độ gốc."]],
en:[[/^Từ 10\.000 bản ghi giao hàng gốc \(/,"From 10,000 source delivery records ("],[/^\), hệ thống tính toán tự động:/,"), the system calculates automatically:"],[/ phút/g," min"],[/đúng hạn/,"on time"],[/ trễ/," late"]]};
let lang="en";try{lang=localStorage.getItem("lang")||"en"}catch(e){}
function tr(s){const k=s.trim().replace(/\s+/g," ");if(!k)return s;let o=maps[lang].get(k);
 if(o===undefined){o=k;for(const [a,b] of R[lang])o=o.replace(a,b);if(o===k)return s}
 return s.match(/^\s*/)[0]+o+s.match(/\s*$/)[0]}
function text(n){const p=n.parentElement;if(!p||p.closest("script,style,#langSwitch"))return;
 if(n.nodeValue!==n._out)n._src=n.nodeValue;
 if(p.tagName==="OPTION"&&!p.hasAttribute("value"))p.setAttribute("value",n._src);
 n._out=tr(n._src);if(n.nodeValue!==n._out)n.nodeValue=n._out}
function attrs(el){for(const a of ["placeholder","title","aria-label"]){if(!el.hasAttribute(a))continue;const v=el.getAttribute(a),m=el._a||(el._a={});
 if(!m[a]||v!==m[a][1])m[a]=[v,v];m[a][1]=tr(m[a][0]);if(v!==m[a][1])el.setAttribute(a,m[a][1])}}
function walk(n){if(n.nodeType===3)return text(n);if(n.nodeType!==1)return;attrs(n);n.childNodes.forEach(walk)}
const box=document.createElement("div");box.id="langSwitch";
box.style.cssText="position:fixed;right:16px;bottom:16px;z-index:99999;display:flex;gap:4px;padding:4px;border-radius:99px;background:#111;border:1px solid #ffcf00";
function set(l){lang=l;try{localStorage.setItem("lang",l)}catch(e){}document.documentElement.lang=l;walk(document.body);
 [...box.children].forEach(b=>{const on=b.dataset.l===l;b.style.background=on?"#ffcf00":"transparent";b.style.color=on?"#111":"#fff"})}
for(const [l,name] of [["en","English"],["vi","Tiếng Việt"]]){const b=document.createElement("button");b.type="button";b.dataset.l=l;b.textContent=name;b.style.cssText="border:0;border-radius:99px;padding:6px 12px;font-weight:700;cursor:pointer";b.onclick=()=>set(l);box.append(b)}
document.body.append(box);set(lang);
new MutationObserver(list=>list.forEach(m=>{if(m.type==="characterData")text(m.target);else if(m.type==="attributes")attrs(m.target);else m.addedNodes.forEach(walk)}))
 .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["placeholder","title","aria-label"]});
})();
