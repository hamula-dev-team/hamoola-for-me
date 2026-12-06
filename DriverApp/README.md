# Hamoola Driver App (`hamoola_driver_app`)

تطبيق السائق المستقل لمنصة **حمولة (Hamoola)** — `com.hamoola.driver`.
يدعم نوعَي السائق التشغيليين (**Independent Driver** و**Company Driver**) داخل التطبيق نفسه.

## الخصائص المعمارية
- نقطة الدخول: `lib/main.dart` و`lib/app.dart` (`HamoolaDriverApp`).
- التوجيه المستقل: `lib/core/router/driver_router.dart` (`driverRouter`) مع `DriverMainShell` و`DriverBottomNavBar` المستقل تماماً.
- قاعدة البيانات المستقلة: `lib/core/database/driver_database.dart` (`hamoola_driver.db`) مع جدول المسودات المشفرة `driver_drafts_local` (`DriverLocalDraftCache` و`DriverDraftMigrator`).
- محفظة السائق المستقلة: `lib/features/wallet/` (`DriverWalletStore` و`DriverWalletScreen`).

## أوامر التشغيل والتحقق
```bash
flutter pub get
dart analyze
flutter test
flutter build apk --debug
```
