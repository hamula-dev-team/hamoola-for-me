# دليل إدارة مهام الباك إند عبر GitHub Issues وPull Requests

---

## 1. قواعد تسجيل المهام
- كل ميزة أو إصلاح يتم تسجيله كـ Issue في GitHub.
- يتم تطبيق نظام التصنيف الموحد (`type:*`, `scope:*`, `priority:*`, `size:*`, `status:*`).
- يتم تحديد Acceptance Criteria واضحة ومقاييس الاختبار.

## 2. ربط الـ Commits وطلبات الدمج
- تتضمن رسالة كل Commit رقم الـ Issue:
  - `feat(identity): add password reset validation (Relates to #15)`
  - `fix(user-management): fix commercial registry validation (Fixes #12)`
- يتم فتح PR من فرع الميزة إلى فرع الموديول المطابق.
- لا يتم اعتماد الـ PR إلا بعد نجاح 100% لجميع الـ 150 اختباراً.
