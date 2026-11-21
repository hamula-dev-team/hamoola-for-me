# مخطط المعمارية الحالية (مبسّط)

```mermaid
flowchart TB
    Main[main.dart: تهيئة وseed] --> App[app.dart: MaterialApp.router]
    App --> Router[GoRouter: app_router.dart]
    Router --> Screens[شاشات الميزات]
    Screens --> State[setState / SimulationStore]
    State --> DAO[DAOs المحلية]
    DAO --> DB[(SQLite)]
    State --> Pref[SharedPreferences]
    State -. بعض القيم .-> RAM[حالة في الذاكرة]
    Network[خدمات الخرائط الخارجية] -. tiles فقط .-> Screens
    Backend[Hamoola REST Backend] -. غير موصول في الكود المفحوص .-> Screens
```

المخطط وصف ساكن لعناصر ظاهرة في الملفات. الخط المتقطع إلى Backend يوضح غياب الربط المرصود، وليس تصميمًا مقترحًا.
