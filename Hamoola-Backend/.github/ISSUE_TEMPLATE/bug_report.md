---
name: Backend Bug Report
about: الإبلاغ عن خلل برمجي أو فشل في أحد مسارات الـ API
title: "fix(<module>): <وصف موجز للمشكلة>"
labels: ["type:bug", "status:backlog"]
assignees: ''
---

## 1. وصف الخلل (Bug Summary)
وصف دقيق للمشكلة البرمجية وأثرها.

## 2. الـ Endpoint المعطل وخطوات إعادة الإنتاج (Reproduction Steps)
- **Endpoint:**
- **Request Body:**
- **Actual HTTP Status & Response:**
- **Expected HTTP Status & Response:**

## 3. الموديول المتأثر (Scope)
- [ ] `scope:identity`
- [ ] `scope:user-management`
- [ ] `scope:administration`
- [ ] `scope:cross-cutting`

## 4. متطلبات الإصلاح (Fix Requirements)
- [ ] كتابة Regression Test يفشل قبل الإصلاح وينجح بعده.
- [ ] عدم التأثير على الـ 150 اختباراً القائمة في الحل.
