# 07 — سياسة Localization والرسائل

## السياسة

كل رسالة أو تسمية validation أو استجابة يراها المستخدم يجب أن تأتي من موردين متطابقين: الإنجليزية والعربية. لا تكتب نص الرسالة مباشرة في Controller أو Service أو DTO/Data Annotation أو `Constants`/`Enums`. يظل نص Logs وتشخيص المطور تقنيًا ومحايدًا، ولا يترجم ولا يتضمن أسرارًا.

## ملفات الموارد والوصول

- الإنجليزية: `Backend/BuildingBlocks/Resources/SharedResource.resx`.
- العربية: `Backend/BuildingBlocks/Resources/SharedResource.ar.resx`.
- النوع marker المستخدم في الكود: `Hamoola.BuildingBlocks.SharedResource`.
- التسجيل يبقى `services.AddLocalization()` دون `ResourcesPath`؛ manifest الفعلي من Build هو `Hamoola.BuildingBlocks.SharedResource.resources`، ويطابق الـmarker.
- API يدعم `en` و`ar`، والإنجليزية هي الافتراضية، ويستعمل `UseRequestLocalization()`. مزودو ASP.NET Core الافتراضيون يختارون الثقافة من request culture providers، بما فيها `Accept-Language`.

## نمط الاستدعاء الفعلي

```csharp
private readonly IStringLocalizer<SharedResource> _localizer;

// API response
ApiResponse<object>.Fail(
    _localizer["Auth_InvalidCredentials"].Value,
    errors);
```

وفي `Hamoola.API` يربط `DataAnnotationLocalizerProvider` الـValidation بمورد `SharedResource`. تكتب DTO اسم مفتاح لا نصًا ظاهرًا:

```csharp
[Required(ErrorMessage = "Validation_Required")]
[Phone(ErrorMessage = "Validation_InvalidPhoneNumber")]
[Display(Name = "Field_PhoneNumber")]
public string PhoneNumber { get; init; } = string.Empty;
```

مصدر المعنى هو قيمة المفتاح في ملفي الموارد، ويعيد API الأخطاء بصيغة `ApiResponse` من خلال `InvalidModelStateResponseFactory`. أخطاء model binding أو الاستثناءات لا تكشف نصًا تقنيًا؛ تُعاد رسالة عامة مترجمة.

## قواعد المفاتيح والقيم

- استخدم مجموعة ثابتة حسب المجال مثل `Auth_...`, `Registration_...`, `Password_...`, `Session_...`, `Passkey_...`, `Validation_...` و`Field_...`.
- لا تعِد استخدام مفتاح لمعنى آخر. حافظ على المفتاح نفسه في اللغتين، مع ترجمة القيمة فقط.
- احتفظ برموز أخطاء Identity الداخلية، لكن حوّلها إلى مفاتيح موارد قبل إخراج API. لا ترسل `IdentityError.Description`.
- المعاملات تستخدم placeholders نفسها في الملفين، مثل `Validation_MaxLength`: `{0}` اسم الحقل المترجم و`{1}` الحد.
- لا تُترجم أسماء الكلاسات والمتغيرات وError Codes ولا تضع رسالة واجهة في enum.
- أضف فقط رسائل لعمليات موجودة أو معتمدة في واجهة محددة. عدم وجود رسالة Passkey أو Password Reset في resources لا يعني أن تلك الميزة مطبقة؛ أضفها عند تنفيذ endpoint/copy معتمد.

## إضافة رسالة جديدة

1. اختر مفتاحًا فريدًا يعبر عن المجال والنتيجة.
2. أضف المفتاح بالقيمة الإنجليزية إلى `SharedResource.resx` والترجمة العربية إلى `SharedResource.ar.resx`.
3. استخدم `_localizer["Key"]` للنتيجة، أو `ErrorMessage = "Key"` مع DataAnnotations localization.
4. لا تضع `IdentityError.Description` أو exception في response؛ حوّل code إلى resource key أو رسالة عامة.
5. اختبر العربية والإنجليزية، وسياق النجاح والفشل، ورسائل validation والـplaceholders.

## اختبار Localization

تحقق من تساوي المفاتيح وعدم وجود قيمة فارغة، ثم استدعِ ResourceManager/`IStringLocalizer` تحت `CurrentUICulture = ar` و`en`. اختبر نتيجة نجاح وفشل، Validation مثل `Validation_Required`، ورسالة parameter مثل `Validation_MaxLength` بقيمة حقل/حد. لا تقبل مفتاحًا غير موجود أو `ResourceNotFound` أو placeholder خامًا في الاستجابة.

التغطية والنتائج الفعلية لهذه المهمة في [تقرير جاهزية تسليم Identity](../تقرير-جاهزية-تسليم-Identity.md).

