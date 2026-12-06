# دليل بيئة Docker الموحدة لمنصة حمولة (`DOCKER-ENVIRONMENT.md`)

> **المراجع التنفيذية:** [compose.yaml](../../compose.yaml) · [compose.web.yaml](../../compose.web.yaml) · [.env.example](../../.env.example) · [DATABASE-LIFECYCLE-STRATEGY.md](../architecture/database/DATABASE-LIFECYCLE-STRATEGY.md)

---

## 1. معمارية البيئة المفصولة

فُصلت ملفات التشغيل بحيث يُجمع فقط ما يعتمد على بعضه مباشرة:

| الملف / المشروع | الخدمات | المنافذ | الغرض | الـ Volumes |
|---|---|---|---|---|
| **[compose.yaml](../../compose.yaml)** (`hamoola-dev`) | `postgres` (`postgres:18-alpine`) + `api` (`.NET 10`) | `5434:5432`, `5223:8080` | نواة الباك إند وقاعدة البيانات | `hamoola-backend_hamoola_pgdata`, `hamoola-dev_hamoola_storage` |
| **[compose.web.yaml](../../compose.web.yaml)** (`hamoola-web`) | `main-web`, `shipper-web`, `partner-web` | `3004`, `3003`, `3001` | بوابات الويب (تتصل بـ `api` عبر `hamoola-dev_hamoola_net`) | `main_web_node_modules`, `shipper_web_node_modules`, `partner_web_node_modules` |

- **الشبكة المشتركة:** `hamoola-dev_hamoola_net` (ينشئها `compose.yaml` وترتبط بها `compose.web.yaml` خارجياً).
- **اعتمادية `api`:** لا يبدأ `api` إلا بعد نجاح `healthcheck` الخاص بـ `postgres` (`pg_isready`).
- **حماية الأسرار:** انسخ `.env.example` إلى `.env` (مشمول في `.gitignore`) دون رفعه إلى Git أبداً.

---

## 2. تهيئة جهاز جديد (`First-Time Setup on a New Machine`)

عند استنساخ المستودع على جهاز جديد لا يحتوي على صور أو Volumes محلية:

1. **إنشاء الـ Volumes الدائمة المطلوبة مرة واحدة فقط (لا تُنفذ على جهاز يحتوي بيانات قائمة إلا للتأكد من وجودها):**
```powershell
docker volume create hamoola-backend_hamoola_pgdata
docker volume create hamoola-dev_hamoola_storage
```
2. **تهيئة ملف البيئة المحلي (دون رفعه إلى Git):**
```powershell
Copy-Item .env.example .env
# عبّئ POSTGRES_PASSWORD ومفاتيح التشفير والتوقيع في .env
```
3. **متطلب NuGet لبناء `api` لأول مرة:** يتطلب `Hamoola-Backend/Dockerfile` اتصالاً مفتوحاً بمصدر `https://api.nuget.org/v3/index.json` أثناء `docker compose build api` لاستعادة حزم `.NET 10` (في حال استخدام صورة مبنية مسبقاً `hamoola-dev-api:latest` يتجاوز Docker إعادة التحميل).
4. **التشغيل بالترتيب الصحيح:**
```powershell
docker compose up -d
docker compose -f compose.web.yaml up -d
```

---

## 3. ضوابط حماية البيانات (إلزامية)

- **يُمنع منعاً باتاً:** `docker compose down -v`، أو `docker volume prune`، أو `docker system prune`، أو حذف `hamoola-backend_hamoola_pgdata` أو `hamoola-dev_hamoola_storage`.
- **ملاحظة حول `Hamoola.API`:** لا ينفذ `Program.cs` الترحيلات (`Database.Migrate()`) تلقائياً عند التشغيل، بل يشغل `DevelopmentIdentityDataSeeder` و`CommercialActivityCatalogSeeder` في بيئة `Development`.

---

## 3. أوامر التشغيل والإيقاف والفحص

### أ. تشغيل قاعدة البيانات فقط
```powershell
docker compose up -d postgres
```

### ب. تشغيل نواة الباك إند (`postgres` + `api`)
```powershell
docker compose up -d
```

### ج. تشغيل بوابات الويب (جميعها أو بوابة محددة)
```powershell
docker compose -f compose.web.yaml up -d
# أو بوابة واحدة فقط:
docker compose -f compose.web.yaml up -d shipper-web
```

### د. إيقاف الخدمات بأمان (دون المساس بالـ Volumes)
```powershell
docker compose -f compose.web.yaml down
docker compose down
```

### هـ. فحص الحالة والـ Health Checks والسجلات
```powershell
docker ps -a
docker compose logs -f api
docker compose -f compose.web.yaml logs -f main-web
```

---

## 4. التحقق من اتصال PostgreSQL و`Backend`

```powershell
# جاهزية PostgreSQL
docker compose exec postgres pg_isready -U postgres -d hamoola_dev

# جلسة READ ONLY لفحص المخططات
docker compose exec postgres psql -U postgres -d hamoola_dev -c "SET default_transaction_read_only = on; SELECT schema_name FROM information_schema.schemata ORDER BY 1;"

# فحص استجابة Backend API
curl.exe -i http://localhost:5223/swagger/index.html
```
