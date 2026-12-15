import json
import re
import sys
from pathlib import Path

VALID_SKILLS = {f"S{i:02d}" for i in range(1, 17)}
VALID_LESSON_TYPES = {"Mẹo nhớ nhanh", "Cảnh báo lỗi sai", "Ví dụ giải mẫu"}
HTML_TAG_RE = re.compile(r"<[a-zA-Z][^>]*>")
LATEX_RE = re.compile(r"\\(frac|sqrt|times|cdot|leq|geq|pm|Delta|alpha|beta|left|right)\b|\$\$")


def check_text_clean(val: str, label: str, errors: list, allow_html: bool = False):
    if LATEX_RE.search(val):
        errors.append(f"{label}: chứa cú pháp LaTeX thô (\\frac, \\sqrt, $$) không tương thích bộ chấm tự động. Hãy dùng Unicode (√, ², a/b).")
    if not allow_html and HTML_TAG_RE.search(val):
        errors.append(f"{label}: chứa thẻ HTML nhưng màn hình này sẽ escape HTML. Hãy dùng plain text + Unicode.")


def check_answer_gradable(ans: str, label: str, errors: list):
    s = str(ans or "").strip()
    if not s:
        errors.append(f"{label}: thiếu đáp án.")
        return
    check_text_clean(s, label, errors, allow_html=False)
    if any(sep in s.lower() for sep in [" và ", ";", " hoặc "]):
        errors.append(f"{label}: đáp án '{s}' chứa nhiều giá trị ghép; mỗi ô nhập tay chỉ nên kiểm tra 1 giá trị duy nhất để isMathAnswerMatch chấm chính xác.")


def validate_pack(data: dict) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    if not isinstance(data, dict):
        return ["Root JSON phải là object."], warnings

    if data.get("packType") != "toangoc-content-pack":
        warnings.append("packType nên đặt là 'toangoc-content-pack' để chuẩn hóa quản lý thư mục Drive.")

    lessons = data.get("supportLessons") or []
    drills = data.get("practiceDrills") or []
    assessments = data.get("assessments") or []

    if not lessons and not drills and not assessments:
        errors.append("Gói JSON rỗng: cần ít nhất 1 mục trong supportLessons, practiceDrills hoặc assessments.")
        return errors, warnings

    for idx, ls in enumerate(lessons, 1):
        prefix = f"supportLessons[{idx}]"
        sid = ls.get("skillId", "")
        if sid not in VALID_SKILLS:
            errors.append(f"{prefix}: skillId '{sid}' không thuộc S01..S16.")
        if ls.get("type") not in VALID_LESSON_TYPES:
            warnings.append(f"{prefix}: type '{ls.get('type')}' khác chuẩn {sorted(VALID_LESSON_TYPES)}.")
        title = str(ls.get("title") or "").strip()
        body = str(ls.get("body") or "").strip()
        qc = str(ls.get("quickCheck") or "").strip()
        qca = str(ls.get("quickCheckAnswer") or "").strip()
        if not title or not body:
            errors.append(f"{prefix}: bắt buộc có title và body.")
        check_text_clean(title, f"{prefix}.title", errors, allow_html=False)
        check_text_clean(body, f"{prefix}.body", errors, allow_html=False)
        if not qc or not qca:
            errors.append(f"{prefix}: phải có đủ quickCheck và quickCheckAnswer để mở khóa Chặng 2 trong Phòng Học.")
        else:
            check_text_clean(qc, f"{prefix}.quickCheck", errors, allow_html=False)
            check_answer_gradable(qca, f"{prefix}.quickCheckAnswer", errors)

    for idx, dr in enumerate(drills, 1):
        prefix = f"practiceDrills[{idx}]"
        if dr.get("skillId") not in VALID_SKILLS:
            errors.append(f"{prefix}: skillId '{dr.get('skillId')}' không thuộc S01..S16.")
        if not str(dr.get("title") or "").strip():
            errors.append(f"{prefix}: thiếu title.")
        ps = float(dr.get("passScore") or 7.0)
        if ps < 5.0 or ps > 9.0:
            warnings.append(f"{prefix}: passScore={ps} ngoài vùng khuyến nghị 6.0–8.0 cho học sinh yếu.")
        items = dr.get("items") or []
        if len(items) < 3:
            warnings.append(f"{prefix}: nên có ít nhất 3 câu trải đủ Tầng A (bắt lỗi) -> Tầng B (blanks từng bước) -> Tầng C (tự luyện).")
        has_blanks = False
        for j, it in enumerate(items, 1):
            iprefix = f"{prefix}.items[{j}]"
            p_raw = str(it.get("promptHtml") or it.get("prompt") or "").strip()
            if not p_raw:
                errors.append(f"{iprefix}: thiếu prompt hoặc promptHtml.")
            else:
                check_text_clean(p_raw, iprefix, errors, allow_html=bool(it.get("promptHtml")))
            blanks = it.get("blanks")
            if isinstance(blanks, list) and len(blanks) > 0:
                has_blanks = True
                for b_idx, bl in enumerate(blanks, 1):
                    check_answer_gradable(bl.get("answer"), f"{iprefix}.blanks[{b_idx}].answer", errors)
                    if not str(bl.get("errorHint") or "").strip():
                        errors.append(f"{iprefix}.blanks[{b_idx}]: thiếu errorHint chẩn đoán lỗi sai cho học sinh yếu.")
            else:
                check_answer_gradable(it.get("answer"), f"{iprefix}.answer", errors)
        if items and not has_blanks:
            warnings.append(f"{prefix}: chưa có câu Tầng B sử dụng 'blanks' điền khuyết từng bước có errorHint.")

    for idx, asmt in enumerate(assessments, 1):
        prefix = f"assessments[{idx}]"
        if asmt.get("skillId") not in VALID_SKILLS:
            errors.append(f"{prefix}: skillId '{asmt.get('skillId')}' không thuộc S01..S16.")
        if not str(asmt.get("title") or "").strip():
            errors.append(f"{prefix}: thiếu title.")
        if not str(asmt.get("period") or "").strip():
            warnings.append(f"{prefix}: nên ghi rõ 'period' (VD: 'Cuối Tháng 12/2026') để đồng bộ Báo cáo Tháng.")
        mins = asmt.get("durationMinutes")
        if not isinstance(mins, (int, float)) or mins <= 0:
            errors.append(f"{prefix}: thiếu durationMinutes hợp lệ.")
        qs = asmt.get("questions") or []
        if not qs:
            errors.append(f"{prefix}: danh sách questions rỗng.")
        for q_idx, q in enumerate(qs, 1):
            qprefix = f"{prefix}.questions[{q_idx}]"
            qtext = str(q.get("q") or "").strip()
            qtype = q.get("type")
            ans = str(q.get("answer") or "").strip()
            if not qtext:
                errors.append(f"{qprefix}: thiếu nội dung câu hỏi q.")
            check_text_clean(qtext, f"{qprefix}.q", errors, allow_html=False)
            if qtype == "mcq":
                opts = q.get("options") or []
                if len(opts) < 2:
                    errors.append(f"{qprefix}: câu MCQ cần ít nhất 2 lựa chọn (khuyến nghị 4 lựa chọn).")
                elif ans not in opts:
                    errors.append(f"{qprefix}: answer '{ans}' không khớp nguyên văn với option nào trong {opts}.")
                for opt in opts:
                    check_text_clean(str(opt), f"{qprefix}.option", errors, allow_html=False)
            elif qtype == "short":
                check_answer_gradable(ans, f"{qprefix}.answer", errors)
            else:
                errors.append(f"{qprefix}: type '{qtype}' không hợp lệ (chỉ dùng 'mcq' hoặc 'short').")

    return errors, warnings


def main():
    if len(sys.argv) < 2:
        print("Usage: python validate_pack.py <path-to-pack.json>")
        sys.exit(2)
    path = Path(sys.argv[1])
    if not path.exists():
        print(f"ERROR: File not found: {path}")
        sys.exit(2)
    data = json.loads(path.read_text(encoding="utf-8"))
    errors, warnings = validate_pack(data)
    for w in warnings:
        print(f"WARN: {w}")
    for e in errors:
        print(f"ERROR: {e}")
    if errors:
        print(f"VALIDATION_FAILED: {len(errors)} error(s), {len(warnings)} warning(s)")
        sys.exit(1)
    print(
        f"VALIDATION_PASSED: lessons={len(data.get('supportLessons', []))}, "
        f"drills={len(data.get('practiceDrills', []))}, "
        f"assessments={len(data.get('assessments', []))}, warnings={len(warnings)}"
    )


if __name__ == "__main__":
    main()
