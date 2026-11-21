---
name: Bug Report
about: الإبلاغ عن خلل برمجي أو سلوك غير متوقع في المنصة
title: "fix(<module>): <وصف موجز للمشكلة>"
labels: ["type:bug", "status:backlog"]
assignees: ''
---

## 1. وصف الخلل (Bug Summary)
شرح واضح ومحدد للمشكلة والسلوك غير المتوقع.

## 2. خطوات إعادة إنتاج الخلل (Steps to Reproduce)
1. الخطوة الأولى:
2. الخطوة الثانية:
3. استدعاء API أو فتح الشاشة:
4. مشاهدة النتيجة:

## 3. السلوك المتوقع (Expected Behavior)
ما الذي كان يجب أن يحدث وفقاً لمتطلبات العمل ومواصفات النظام.

## 4. السلوك الفعلي وأدلة الخطأ (Actual Behavior & Logs)
- **رمز الخطأ أو كود الاستجابة (HTTP Status):**
- **رسالة الخطأ / Stack Trace:**
```text
(أرفق سجلات الخطأ هنا)
```

## 5. النطاق المتأثر (Impact & Scope)
- [ ] `scope:identity`
- [ ] `scope:user-management`
- [ ] `scope:administration`
- [ ] `scope:mobile`
- [ ] `scope:admin-web`
- [ ] `scope:office-web`
- [ ] `scope:cross-cutting`

## 6. الأولوية والشدة (Severity & Priority)
- [ ] `priority:P0-critical` (توقف تام للخدمة أو فقدان بيانات)
- [ ] `priority:P1-high` (خلل رئيسي يؤثر على مسار حرج)
- [ ] `priority:P2-medium` (خلل جزئي مع وجود بديل مؤقت)
- [ ] `priority:P3-low` (خلل طفيف في الواجهة أو التنسيق)

## 7. معايير الحل المقترح واختبار الانتكاس (Fix Verification & Regression Test)
- [ ] كتابة اختبار آلي يفشل قبل الإصلاح وينجح بعده لمنع تكرار الخطأ (Regression Test).
- [ ] عدم كسر أي من الـ 150 اختباراً الحالية.
