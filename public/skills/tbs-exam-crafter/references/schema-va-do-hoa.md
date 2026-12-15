# Đặc Tả Schema JSON & Đồ Họa Tương Tác (EDUMATH TBS Unified)

Tài liệu này quy định cấu trúc JSON chuẩn để nạp trực tiếp vào ứng dụng **EDUMATH TBS Unified** (Tab *Nhập Đề & AI Sinh Đề → Dán JSON / Nạp File JSON*).

---

## 1. Cấu Trúc Tổng Quát Của Đề Thi

```json
{
  "meta": {
    "title": "ĐỀ KIỂM TRA ĐỊNH KÌ TOÁN 12",
    "grade": "12",
    "author": "Math - IT DTH"
  },
  "matrixData": [
    { "topic": "Ứng dụng đạo hàm", "nb": 4, "th": 3, "vd": 2, "r1": 5, "r2": 2, "r3": 2 }
  ],
  "specData": [
    { "topic": "Ứng dụng đạo hàm", "level": "Nhận biết", "reqSkill": "Nhận biết tính đơn điệu từ BBT", "questions": "Câu 1 (Phần I)" }
  ],
  "round1": [ ... ],
  "round2": [ ... ],
  "round3": [ ... ]
}
```

> **Lưu ý tương thích:** App cũng hỗ trợ nhận dạng cả định dạng mảng phẳng `{"questions": [{"part": "I"|"II"|"III", ...}]}` (chỉ cần có `round1/round2/round3` là tối ưu nhất vì giữ đầy đủ `matrixData`, `specData`, `idCode`, `topic`, `level`, `reqSkill`).

### Trường dữ liệu từng câu hỏi

#### Phần I (`round1`) — Trắc nghiệm 4 lựa chọn (0.25đ)
| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---|---|
| `id` | Integer | Có | Số thứ tự câu trong Phần I (`1, 2, ...`) |
| `idCode` | String | Nên có | Mã định danh chuẩn, VD: `"[2D1N1-1]"` |
| `text` | String | Có | Nội dung đề bài (bọc công thức trong `$...$`) |
| `options` | Array[4] | Có | `["A. $...$", "B. $...$", "C. $...$", "D. $...$"]` |
| `answer` | String | Có | Khớp phương án đúng, VD: `"A. $...$"` hoặc `"A"` |
| `points` | Number | Có | Mặc định `0.25` (hoặc `10` ở chế độ luyện tập) |
| `topic` | String | Có | Tên chủ đề/chương |
| `level` | String | Có | `"Nhận biết"` \| `"Thông hiểu"` \| `"Vận dụng"` \| `"Vận dụng cao"` |
| `reqSkill` | String | Nên có | Yêu cầu cần đạt |
| `hints` | Array[String] | Khuyên dùng | 1–3 gợi ý theo bậc, không lộ đáp án |
| `explanation` | String | Có | Lời giải chi tiết từng bước (ngăn cách bằng `\n`) |
| `image` | String | Tùy chọn | Chuỗi `<svg ...>...</svg>` hoặc `data:image/...;base64,...` |
| `alt` | String | Tùy chọn | Mô tả ngắn cho hình minh họa |
| `plot` | Object | Tùy chọn | Cấu hình đồ thị 2D tương tác (mục 2) |
| `solid` | Object | Tùy chọn | Cấu hình hình không gian 3D kéo-xoay (mục 3) |

#### Phần II (`round2`) — Đúng / Sai 4 ý (1.0đ)
- Thay `options`/`answer` bằng `statements`:
```json
"statements": [
  { "label": "a", "text": "Ý a (Nhận biết)...", "isTrue": true, "points": 0.1 },
  { "label": "b", "text": "Ý b (Thông hiểu)...", "isTrue": false, "points": 0.25 },
  { "label": "c", "text": "Ý c (Vận dụng)...", "isTrue": true, "points": 0.5 },
  { "label": "d", "text": "Ý d (Vận dụng cao)...", "isTrue": false, "points": 1.0 }
]
```
- Các trường `id`, `idCode`, `text`, `topic`, `level`, `reqSkill`, `hints`, `explanation`, `image`, `alt`, `plot`, `solid` giống Phần I.

#### Phần III (`round3`) — Trả lời ngắn (0.5đ)
- Không có `options`/`statements`; có `answer` là **chuỗi số nguyên hoặc số thập phân làm tròn** (VD `"12"`, `"-3.5"`, `"0.75"`).
- `points`: `0.5` (hoặc `15` ở chế độ luyện tập).

---

## 2. Đặc Tả Đồ Thị 2D Tương Tác (`"plot"`)

Dùng cho hàm số, cực trị, tiệm cận, tiếp tuyến, tương giao, diện tích hình phẳng, phương trình tham số $m$:

```json
"plot": {
  "xmin": -2.6, "xmax": 2.6, "ymin": -4, "ymax": 4, "ux": 0.8, "uy": 0.5,
  "lx": "x", "ly": "y",
  "slider": { "lab": "Tham số <i>m</i>", "min": -3, "max": 3, "st": 0.25, "v0": 1, "show": "m = {v}" },
  "trace": { "expr": "x*x*x - 3*x", "a": -2.2, "b": 2.2, "x": "x", "y": "y" },
  "fns": [
    { "expr": "x*x*x - 3*x", "col": "B", "w": 2.2 }
  ],
  "lines": [
    { "pts": [[-2.6, "v"], [2.6, "v"]], "col": "R", "dash": true, "step": 0 }
  ],
  "pts": [
    { "x": -1, "y": 2, "lab": "\\text{CĐ}(-1;2)", "ang": 90, "col": "G", "hi": true, "step": 1 },
    { "x": 1, "y": -2, "lab": "\\text{CT}(1;-2)", "ang": -90, "col": "G", "hi": true, "step": 1 }
  ],
  "ticks": {
    "x": [-1, 1],
    "y": [-2, 2]
  },
  "steps": [
    { "t": "Xác định cực trị: $y'=3x^2-3=0 \\Leftrightarrow x=\\pm 1$", "d": "Đồ thị có cực đại $(-1;2)$ và cực tiểu $(1;-2)$." }
  ],
  "readout": [
    { "text": "Kéo thanh trượt để quan sát số giao điểm với đường thẳng $y=m$." }
  ]
}
```

### Quy ước cho `"plot"`:
- Biểu thức `expr` và tọa độ có biến `v` dùng cú pháp JavaScript Math thuần (tự hiểu `sin`, `cos`, `tan`, `abs`, `sqrt`, `pow`, `exp`, `log`, `PI`, `E`). Ví dụ: `"Math.sin(x)"` hoặc `"sin(x)"`, `"x*x*x - 3*x"`.
- Mã màu chuẩn: `"B"` (xanh dương `#1565C0`), `"R"` (đỏ `#C62828`), `"G"` (xanh lá `#2E7D32`), `"O"` (cam `#EF6C00`), `"P"` (tím `#6A1B9A`), `"X"` (xám `#607D8B`), `"ink"` (đen đậm).
- `"step": k` (tùy chọn): đối tượng chỉ hiện khi người học bấm tới bước `k` (`0` là hiện ngay từ đầu).
- `"fills"`: `[{"pts": [[x1,y1], ...], "col": "B", "op": 0.15}]` — tô đa giác.
- `"bands"`: `[{"a": 0, "b": 2, "col": "G", "op": 0.15}]` — tô dải dọc từ `x=a` đến `x=b`.
- `"labs"`: `[{"x": 1.5, "y": 2, "tex": "y=f(x)", "ang": 45, "col": "B"}]` — đặt nhãn KaTeX/MathJax.

---

## 3. Đặc Tả Hình Học Không Gian 3D Kéo-Xoay (`"solid"`)

Dùng cho hình chóp, hình lăng trụ, hình hộp, tọa độ $Oxyz$, góc, khoảng cách, vectơ không gian:

```json
"solid": {
  "P": { "A": [0,0,0], "B": [3.2,-2,0], "C": [4.4,0,0], "S": [0,0,3] },
  "faces": {
    "bot": ["A","B","C"],
    "sab": ["S","A","B"],
    "sbc": ["S","B","C"],
    "sac": ["S","A","C"]
  },
  "oblique": { "x": [1,0], "y": [0.55,0.45], "z": [0,1] },
  "fills": [
    { "pts": ["A","B","C"], "col": "X", "op": 0.14 }
  ],
  "segs": [
    { "a": "A", "b": "B", "f": ["bot","sab"] },
    { "a": "B", "b": "C", "f": ["bot","sbc"] },
    { "a": "A", "b": "C", "f": ["bot","sac"] },
    { "a": "S", "b": "A", "f": ["sab","sac"] },
    { "a": "S", "b": "B", "f": ["sab","sbc"] },
    { "a": "S", "b": "C", "f": ["sbc","sac"] },
    { "a": "A", "b": "C", "f": ["bot","sac"], "col": "R", "w": 2.4, "arrow": true, "step": 1 }
  ],
  "pts": [
    { "n": "A" }, { "n": "B" }, { "n": "C" }, { "n": "S" }
  ],
  "labs": [
    { "n": "A", "t": "A", "ang": 180 },
    { "n": "B", "t": "B", "ang": -90 },
    { "n": "C", "t": "C", "ang": 0 },
    { "n": "S", "t": "S", "ang": 90 }
  ],
  "steps": [
    { "t": "Xác định $\\overrightarrow{AC}$ trên mặt đáy $(ABC)$", "d": "Kéo chuột trên hình để xoay 3D; các cạnh khuất tự động chuyển nét đứt." }
  ]
}
```

### Quy ước cho `"solid"`:
- `"P"`: Từ điển tọa độ 3D `[x, y, z]` của tất cả đỉnh & điểm phụ (trung điểm, chân đường cao...).
- `"faces"`: Các mặt phẳng liệt kê theo vòng đỉnh; engine tự tính pháp tuyến hướng ra ngoài để phân biệt mặt nhìn thấy / mặt khuất.
- `"segs"`: Mỗi cạnh ghi `"f": ["mat1", "mat2"]` (2 mặt chứa cạnh đó), hoặc `"in"` (luôn nét đứt bên trong), hoặc `"on"` (luôn nét liền). Hỗ trợ `"arrow": true` cho vectơ, `"col"`, `"w"`, `"step"`.
- `"oblique"`: Phép chiếu xiên chuẩn SGK ban đầu; khi người dùng kéo, hình chuyển mượt sang chiếu vuông góc 3D có quán tính.

---

## 4. Hình SVG Bài Toán Thực Tế (`"image"`)

Dùng cho các bài toán gắn bối cảnh thực tế (lon nước ngọt, phễu nón, cổng parabol, hộp quà, bể nước, sân vận động, thang dựa tường, vòng đu quay, quả cầu) hoặc biểu đồ cột / trục số.

### Quy tắc bắt buộc cho SVG đặt trong `"image"`:
1. Phải bắt đầu bằng `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 280" ...>` và kết thúc bằng `</svg>`.
2. Kích thước nhẹ (`< 40 KB`), có ít nhất 3 phần tử hình học (`rect`, `circle`, `ellipse`, `path`, `line`, `polygon`, `text`).
3. **BẢO MẬT**: Tuyệt đối KHÔNG chứa `<script>`, thuộc tính `on*=`, `<foreignObject>`, `<iframe`, `javascript:`, hay link `http(s)://` (trừ `xmlns`).
4. **SƯ PHẠM**: Chỉ ghi ký hiệu ẩn/dữ kiện đã cho (VD: `r`, `h`, `330 cm³`, `8 m`), **TUYỆT ĐỐI KHÔNG** ghi số đo đáp án cần tìm lên hình.
5. Màu sắc tương thích tốt: dùng `#1e293b` cho nét chính, `#0284c7` / `#dc2626` / `#059669` cho đường kích thước nổi bật, nền trong suốt hoặc sáng nhẹ.

---

## 5. Bảng Biến Thiên (`tkztab` / `array`) & Bảng Số Liệu (`tabular`)

Đặt khối bảng ngay trong `text` hoặc `explanation`, **cách phần chữ bằng một dòng trống trước và sau**, **KHÔNG bọc `tkztab` hoặc `tabular` trong `$...$`**:

### Mẫu `tkztab` (Bảng biến thiên / xét dấu)
```latex
\begin{tkztab}\tkzTabInit[lgt=1.2,espcl=2,deltacl=0.6]{$x$/0.7,$y'$/0.7,$y$/2.2}{$-\infty$,$-1$,$0$,$1$,$+\infty$}\tkzTabLine{,-,0,+,d,-,0,+,}\tkzTabVar{+/$+\infty$,-/$-2$,+D+/$+\infty$/$+\infty$,-/$-2$,+/$+\infty$}\end{tkztab}
```
- `d` trong `\tkzTabLine`: vạch kép `||` tại điểm không xác định / tiệm cận đứng.
- `0` trong `\tkzTabLine`: giá trị `0` tại điểm tới hạn.
- `-D+/$-\infty$/$+\infty$` trong `\tkzTabVar`: giới hạn trái $-\infty$, giới hạn phải $+\infty$ hai bên vạch kép.

### Mẫu `tabular` (Bảng thống kê / giá trị)
```latex
\begin{tabular}{|l|c|c|c|c|}\hline
Nhóm & $[10;20)$ & $[20;30)$ & $[30;40)$ & $[40;50)$ \\ \hline
Tần số & $4$ & $8$ & $12$ & $6$ \\ \hline
\end{tabular}
```
