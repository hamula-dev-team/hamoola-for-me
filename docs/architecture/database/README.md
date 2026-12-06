# وثائق قاعدة البيانات

هذا المجلد يجمع جرد المخطط الحالي وقرارات تطور قاعدة البيانات وتبعياتها. **`database-evolution-decision-log.md` هو المرجع الرسمي لحالة اعتماد قرارات Database Evolution** وفق `PROP-002`؛ حالة رأس ملف التحليل ليست مرجعًا أعلى منه. لا يثبت الاعتماد اكتمال Migration أو التنفيذ.

## ترتيب القراءة

1. [`database-schema-inventory-as-is.md`](database-schema-inventory-as-is.md): وصف المخطط كما وُثق، وليس سجل قرار.
2. [`database-evolution-decision-log.md`](database-evolution-decision-log.md): نص المسائل والخيارات والقرارات النهائية وحالتها وتاريخها؛ مصدر الحالة المعتمد.
3. [`database-evolution-dependency-register.md`](database-evolution-dependency-register.md): الاعتماديات والتعارضات التنفيذية.
4. [`database-evolution-roadmap.md`](database-evolution-roadmap.md): تسلسل البنود وبوابات الإغلاق والتنفيذ.
5. [`01-identity-primary-intent.md`](01-identity-primary-intent.md): تحليل As-Is/To-Be للبند الأول والثاني؛ حالة قراراته تُقرأ من Decision Log.

تظل حالات `Approved`, `Open`, `Superseded`، وحالات التنفيذ منفصلة. يمنع هذا المجلد استنتاج اعتماد من Roadmap أو وجود تغيير في قاعدة البيانات وحده.
