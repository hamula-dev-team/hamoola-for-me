# Hamoola Shipper App (`hamoola_shipper_app`)

تطبيق الشاحن المستقل لمنصة **حمولة (Hamoola)** — `com.hamoola.shipper`.

## الخصائص المعمارية
- نقطة الدخول: `lib/main.dart` و`lib/app.dart` (`HamoolaShipperApp`).
- التوجيه المستقل: `lib/core/router/shipper_router.dart` (`shipperRouter`).
- قاعدة البيانات المستقلة: `lib/core/database/shipper_database.dart` (`hamoola_shipper.db`) مع جدول المسودات المشفرة `shipper_drafts_local` (`ShipperLocalDraftCache`).
- توحيد تجربة `Shipper` وإزالة `Client` كهوية أو تطبيق مستقل وإلغاء التبديل إلى تطبيق السائق.

## أوامر التشغيل والتحقق
```bash
flutter pub get
dart analyze
flutter test
flutter build apk --debug
```
