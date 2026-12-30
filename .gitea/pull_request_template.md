## Thông tin Ticket & Cổng kiểm soát (Gates)

- **Mã Jira:** `[WEB-XXX]`
- **Link Jira:** `https://<jira-domain>/browse/WEB-XXX`
- **Mức độ rủi ro:** `Risk-Low` / `Risk-Medium` / `Risk-High`
- **Phạm vi ảnh hưởng:** `frontend` / `backend` / `api_gateway`
- [ ] **Gate 1:** Đã có bình luận `"Approved Spec"` trên Jira trước khi tạo nhánh & code.
- [ ] **Gate 2:** Đã chốt thiết kế (AI-DLC nhịp 1) trước khi sinh code & unit test (nhịp 2).

---

## Bảng bằng chứng 5 cột (Reviewer soi bảng này TRƯỚC, soi code SAU)

> **Lưu ý bảo mật:** Tuyệt đối **KHÔNG** dán dữ liệu thật của khách hàng, mật khẩu, token hoặc API key vào bảng dưới đây (chỉ dùng fixture giả lập).

| 1. Mã AC / Kịch bản Spec | 2. Đầu vào / Fixture giả | 3. Đáp án tự tính theo Spec (Expected) | 4. Kết quả chạy thực tế (Actual) | 5. Bằng chứng & Kết luận (Pass/Fail) |
| :--- | :--- | :--- | :--- | :--- |
| **AC-01 (Happy Path):** ... | `{ ... }` | `...` | `...` | `npm test` / Ảnh log — **PASS** |
| **AC-02 (Edge / Rỗng / Biên):** ... | `{ ... }` | `...` | `...` | `npm test` / Ảnh log — **PASS** |
| **AC-03 (Lỗi / Phân quyền):** ... | `{ ... }` | `...` | `...` | `npm test` / Ảnh log — **PASS** |

---

## Tóm tắt thay đổi kỹ thuật

- **Thay đổi chính:**
  - ...
- **Phụ thuộc bảng/cột mới của DE (nếu có):**
  - [ ] Không phụ thuộc DDL mới
  - [ ] Có phụ thuộc bảng/cột DE *(Ghi rõ tên bảng/cột để chặn trước Gate 4 Prod)*: `...`

---

## Checklist Gate 3 trước khi Merge

- [ ] Commit tuân thủ định dạng `[WEB-XXX] ...` và đã `git pull gitea main` xử lý hết conflict.
- [ ] Đã chạy `npm run lint` và `npm test` xanh trên máy cá nhân.
- [ ] **Jenkins CI trả trạng thái XANH** trên PR này (Lint + Unit Test + Security Scan).
- [ ] Đã kéo ticket Jira sang **In Review** và dán link PR này vào Jira.
- [ ] Reviewer lưu ý: Chọn **Squash and Merge** vào `main` và tích **Xóa nhánh `feat/...`** sau khi merge.
