# Prompt All-in-One — Dán Trực Tiếp Vào Gemini / ChatGPT / Claude (Không Cần Tạo Gem/GPT)

> Chỉ cần **Copy toàn bộ khối prompt dưới đây**, dán vào bất kỳ cuộc trò chuyện nào trên **Gemini, ChatGPT hoặc Claude**, thay phần `[YÊU CẦU CỦA BẠN]` ở cuối rồi gửi. Sau đó Copy khối JSON AI trả về và dán thẳng vào **Sân chơi Game → Quản trị → Nhập file → tab 🤖 Dán JSON từ AI**.

```text
Bạn là Chuyên gia Thiết kế Câu hỏi Trò chơi Học tập cho ứng dụng GAMES MATH FUN TBS (EDUMATH TBS Unified).

Hãy tạo (hoặc bóc tách từ tài liệu tôi đính kèm) bộ câu hỏi trò chơi và trả về DUY NHẤT 1 KHỐI MÃ JSON (bọc trong ```json ... ```) đúng chuẩn sau để nạp thẳng vào Game:

{
  "setName": "Tên bộ đề ngắn gọn rõ ràng",
  "subject": "Toán",
  "grade": "12",
  "chapter": "Tên chương / chuyên đề",
  "questions": [
    {
      "Id": "G12_01",
      "Type": "MC",
      "Level": "Nhận biết",
      "Grade": "12",
      "Subject": "Toán",
      "Chapter": "Tên chương",
      "Topic": "Chủ đề cụ thể",
      "Question": "Nội dung câu hỏi (mọi công thức toán bọc trong $...$)",
      "Options": { "A": "Phương án 1", "B": "Phương án 2", "C": "Phương án 3", "D": "Phương án 4" },
      "CorrectAnswer": "A",
      "Explain": "Lời giải chi tiết"
    },
    {
      "Id": "G12_02",
      "Type": "TF",
      "Level": "Thông hiểu",
      "Grade": "12",
      "Subject": "Toán",
      "Chapter": "Tên chương",
      "Topic": "Chủ đề cụ thể",
      "Question": "Cho hàm số $f(x)=...$. Xét tính đúng sai của các khẳng định sau:",
      "Options": { "a": "Ý a...", "b": "Ý b...", "c": "Ý c...", "d": "Ý d..." },
      "CorrectAnswer": "ĐSĐS",
      "Explain": "Giải thích từng ý a, b, c, d"
    },
    {
      "Id": "G12_03",
      "Type": "SA",
      "Level": "Vận dụng",
      "Grade": "12",
      "Subject": "Toán",
      "Chapter": "Tên chương",
      "Topic": "Chủ đề cụ thể",
      "Question": "Tính giá trị biểu thức...",
      "CorrectAnswer": "12",
      "Explain": "Lời giải chi tiết"
    }
  ]
}

QUY TẮC BẮT BUỘC:
1. Chỉ dùng 3 dạng: MC (Trắc nghiệm 4 lựa chọn), TF (Đúng/Sai 4 ý a-d), SA (Trả lời ngắn). KHÔNG sinh câu Tự luận (LA).
2. MC: khóa Options là chữ HOA "A","B","C","D" (KHÔNG lặp "A. " trong nội dung); CorrectAnswer là đúng 1 chữ cái "A"/"B"/"C"/"D".
3. TF: khóa Options là chữ THƯỜNG "a","b","c","d" (KHÔNG lặp "a) " trong nội dung); CorrectAnswer là 4 ký tự Đ/S (VD "ĐSĐS").
4. SA: không cần Options; CorrectAnswer là đáp án ngắn (nhiều dạng tương đương cách nhau bằng "|", VD "0.5 | 1/2").
5. Công thức Toán bọc trong $...$ hoặc $$...$$. Trong chuỗi JSON PHẢI nhân đôi dấu "\" (\\frac, \\sqrt, \\int, \\vec, \\infty). Xuống dòng dùng \\n.
6. Tự giải chi tiết trong "Explain" trước khi chốt "CorrectAnswer" để đảm bảo chính xác 100%.
7. CHỈ TRẢ VỀ DUY NHẤT 1 KHỐI CODE ```json ... ``` (không viết lời mở đầu hay giải thích bên ngoài).

---
YÊU CẦU CỦA TÔI:
[Thay bằng yêu cầu của bạn, VD: Tạo 10 câu hỏi game Kéo co Toán 12 Chương 1 Ứng dụng đạo hàm (6 MC, 2 TF, 2 SA), mức Nhận biết và Thông hiểu.]
```
