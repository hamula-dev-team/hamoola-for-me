# سير عمل ميزات الباك إند — Backend Feature Development Workflow

---

## 1. دورة حياة الميزة (End-to-End Feature Lifecycle)

```mermaid
flowchart TD
    A["اختيار Issue من الـ Backlog"] --> B["إنشاء فرع الميزة من فرع الموديول"]
    B --> C["كتابة الكود ومطابقة مبادئ SOLID"]
    C --> D["كتابة Unit Tests وHTTP Integration Tests"]
    D --> E["التحقق من نجاح الـ 150 اختباراً كاملاً"]
    E --> F["فتح PR ودمجه في فرع الموديول (--no-ff)"]
    F --> G["دمج فرع الموديول في main بعد اكتمال الحزمة"]
    G --> H["مزامنة main إلى المستودع الرئيسي عبر Subtree"]
```

---

## 2. معايير جودة الكود الإلزامية
1. **Single Responsibility (SRP):** تجنب الكلاسات والخدمات الضخمة وتجزئتها لخدمات متخصصة.
2. **Dependency Injection (DI):** استخدام دورات الحياة المناسبة (`Scoped` لخدمات التطبيق والمستودعات).
3. **Structured Logging:** حقن `ILogger<T>` ومنع استدعاء `Console.WriteLine`.
4. **RFC 7807 ProblemDetails:** استجابات الأخطاء معيارية وموحدة.
5. **Zero Regression:** استمرار نجاح كافة الاختبارات السابقة دون أي فشل.
