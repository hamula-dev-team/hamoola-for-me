# نظرة مجمعة على تدفقات المستخدمين

التفاصيل والقيود لكل دور موثقة في `03-User-Flows/`. هذا رسم اختصاري للمسارات الحالية:

```mermaid
flowchart LR
    Start[Splash / Onboarding] --> Auth[تسجيل أو دخول محلي]
    Auth --> Verify[OTP والتحقق المحلي]
    Verify --> Client[العميل: Home / Account]
    Verify --> Merchant[التاجر: تحقق تجاري / Home]
    Verify --> Driver[السائق: رخصة / مركبة / Home]
    Client --> Shared[واجهات الطلب والحمولة التجارية المشتركة]
    Merchant --> Shared
    Shared --> Bid[اختيار/عروض سائق]
    Driver --> Bid
    Bid --> Trip[تعيين / دفع محاكى / تتبع]
```

الخطوط تبين تنقلًا أو مشاركة مسارات كما يظهر في الكود؛ لا تمثل اتصالات شبكة أو اعتمادًا من Backend.
