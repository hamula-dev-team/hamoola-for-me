---
name: Backend Feature Request
about: اقتراح ميزة جديدة أو Endpoint في الباك إند
title: "feat(<module>): <وصف موجز للميزة>"
labels: ["type:feature", "status:backlog"]
assignees: ''
---

## 1. وصف الميزة (Feature Description)
شرح واضح للميزة البرمجية أو الـ Endpoints المطلوبة في الباك إند.

## 2. الموديول المستهدف (Scope)
- [ ] `scope:identity`
- [ ] `scope:user-management`
- [ ] `scope:administration`
- [ ] `scope:cross-cutting`

## 3. عقود الـ API والـ DTOs (API Contracts)
- **Method & Route:** (مثال: `POST /api/v1/identity/...`)
- **Request DTO:**
- **Response DTO:**

## 4. معايير القبول (Acceptance Criteria)
- [ ] التحقق من صحة المدخلات (Validation).
- [ ] مراعاة معايير الأمان والصلاحيات (Authorization).
- [ ] كتابة Unit Tests لمنطق العمل.
- [ ] كتابة HTTP Integration Tests عبر WebApplicationFactory.
- [ ] تحديث Swagger / OpenAPI وتوثيق الـ XML.
