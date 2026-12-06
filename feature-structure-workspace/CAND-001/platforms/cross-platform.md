# التكامل العابر للمنصات — `SHARED / CAND-001` (`platforms/cross-platform.md`)

| الحقل | القيمة |
|---|---|
| **الحالة** | `Draft` *(مجمّع من `SHARED/CROSS-PLATFORM/*`)* |
| **المرجع الوظيفي والتقني** | [الميزة.md](../الميزة.md) (`Q2.2`, `Q4.1`, `Q7.1`, `Q7.4`) · [TECHNICAL-DESIGN.md](../TECHNICAL-DESIGN.md) |

---

## 1. رحلات الانتقال بين الويب والموبايل
- **`MainWeb` $\leftarrow$ `ShipperWeb`:** اختيار `شاحن (Shipper)` يوجّه إلى `/shipper/auth/register`.
- **`MainWeb` $\leftarrow$ `PartnerWeb`:** اختيار `شريك نقل (TransportPartner)` يوجّه إلى `/partner/auth/register`.
- **`MainWeb` $\leftarrow$ `Driver App`:** اختيار `سائق (Driver)` يعرض إرشاداً لاستخدام تطبيق السائق على الهاتف (لا تسجيل للسائق على الويب).

## 2. اتساق حساب `Shipper` وحدود `OTP` عبر القنوات
- الحساب المنشأ عبر `ShipperWeb` (`WebPlatform`) أو `Shipper App` (`Mobile`) يتشارك الهوية نفسها في `Identity` و`UserProfile` في `PostgreSQL` (`AD-054`).
- عند محاولة تسجيل الرقم نفسه من قناة أخرى، يُكتشف الحساب بعد `OTP` (`AccountAlreadyExistsAfterOtp`) ويُوجَّه للدخول (`Strict Anti-Enumeration`).
- حدود إرسال `OTP` (`60s` cooldown، `6/ساعة`، `10/24 ساعة`) مشتركة عبر القنوات على مستوى رقم الهاتف `E.164`.
- **نقطة معلقة (`AD-052`):** حسم بقاء `Mobile Scope` واحداً أم منفصلاً بين `Shipper App` و`Driver App` بعد فصل التطبيقين.
