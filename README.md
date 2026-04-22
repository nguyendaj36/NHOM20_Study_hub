# 📱 StudyHub Mobile — Expo Router v6

> **Dự án:** NHOM20_Study_hub

Ứng dụng học trực tuyến được xây dựng với kiến trúc **Expo Router v6** (file-based routing), TypeScript strict, New Architecture và React Compiler, server laravel, có kết nối bằng api tự tạo để lấy dữ liệu, cơ sở dữ liệu được xây dựng bằng MongoDB, có phân quyền admin, giảng viên, học viên rõ ràng.

---

## 👥 Nhóm sinh viên thực hiện

- Nguyễn Trọng Đại - `23810310120`
- Nguyễn Tiến Đức Huy - `23810310127`
- Tiêu Trung Kiên - `23810310129`

---

## ⚡ Tech Stack

| Package | Version | Trạng thái / Ghi chú |
| :--- | :--- | :--- |
| **Expo SDK** | `54` | |
| **expo-router** | `~6.0` | |
| **React** | `19.1` | |
| **React Native** | `0.81.5` | |
| **TypeScript** | `~5.9` | Strict mode |
| **New Architecture**| | ✅ Enabled |
| **React Compiler** | | ✅ Enabled |

---

## 🚀 Hướng dẫn cài đặt (Getting Started)

**1. Cài đặt dependencies:**
```bash
npm install
```

**2. Cấu hình biến môi trường:**
Tiến hành sửa `BASE_URL` trong file `api/apiClient.ts` tùy thuộc vào môi trường bạn đang chạy:
- **Android emulator:** `http://10.0.2.2:8000/api`
- **iOS simulator:** `http://localhost:8000/api`
- **Thiết bị thật:** `http://192.168.x.x:8000/api`

**3. Khởi chạy ứng dụng:**
```bash
npx expo start
```
> **💡 Mẹo:** Sau khi chạy lệnh, nhấn phím `a` (mở trên Android), `i` (mở trên iOS) hoặc sử dụng ứng dụng **Expo Go** trên điện thoại để quét mã QR.

---

## 📁 Cấu trúc thư mục

```text
StudyHubExpo/
├── app/                         ← File-based routing (Expo Router)
│   ├── _layout.tsx              ← Root layout (AuthProvider + Stack)
│   ├── index.tsx                ← Auth guard redirect
│   ├── (auth)/                  ← Group: không hiện trên tab bar
│   │   ├── _layout.tsx
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   └── verify.tsx           ← OTP 6 ô
│   ├── (tabs)/                  ← Group: bottom tab navigator
│   │   ├── _layout.tsx
│   │   ├── index.tsx            ← Trang chủ
│   │   ├── courses.tsx          ← Khoá học của tôi
│   │   └── profile.tsx          ← Tài khoản
│   ├── search.tsx               ← Tìm kiếm + lọc
│   ├── course/[id].tsx          ← Chi tiết khoá học
│   ├── player/[id].tsx          ← Trình phát video
│   ├── checkout/[id].tsx        ← Thanh toán PayOS
│   └── lecturer/
│       ├── statistics.tsx       ← Thống kê doanh thu
│       ├── courses.tsx          ← Quản lý khoá học
│       └── editor/[id].tsx      ← Soạn thảo khoá học
│
├── api/
│   ├── apiClient.ts             ← Axios + Bearer token interceptor
│   └── courseApi.ts             ← Tất cả API endpoints
│
├── context/
│   └── AuthContext.tsx          ← Auth state + SecureStore
│
├── components/
│   └── ui.tsx                   ← CourseCard, Button, Input, StatCard…
│
├── constants/
│   ├── theme.ts                 ← Colors, spacing, radius
│   └── types.ts                 ← TypeScript interfaces
│
└── utils/
    └── formatPrice.ts           ← formatPrice, effectivePrice
```
