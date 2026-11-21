/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — MAIN ENTRY POINT
 * نقطة الانطلاق الرئيسية وربط الإجراءات التجريبية لمنصة حمولة
 * ============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  // تجربة التنبيهات العائمة والأزرار التوضيحية
  const btnDemoToast = document.getElementById('btnDemoToast');
  if (btnDemoToast) {
    btnDemoToast.addEventListener('click', () => {
      window.showToast(
        'إشعار تشغيلي تجريبي',
        'تم تسجيل الإجراء الإداري بنجاح في سجلات الرقابة والمتابعة.',
        'success'
      );
    });
  }

  const btnDemoModal = document.getElementById('btnDemoModal');
  if (btnDemoModal) {
    btnDemoModal.addEventListener('click', () => {
      window.openModal('demoModal');
    });
  }

  // تجربة زر الحفظ/التأكيد في النافذة المنبثقة
  const btnConfirmModalAction = document.getElementById('btnConfirmModalAction');
  if (btnConfirmModalAction) {
    btnConfirmModalAction.addEventListener('click', () => {
      window.closeModal('demoModal');
      window.showToast('إجراء إداري', 'تمت الموافقة وتأكيد العملية بنجاح', 'success');
    });
  }

  // أزرار الإجراءات السريعة في لوحة التحكم
  const btnQuickVerify = document.getElementById('btnQuickVerify');
  if (btnQuickVerify) {
    btnQuickVerify.addEventListener('click', () => {
      window.location.hash = 'users-verification';
    });
  }

  const btnQuickExceptions = document.getElementById('btnQuickExceptions');
  if (btnQuickExceptions) {
    btnQuickExceptions.addEventListener('click', () => {
      window.location.hash = 'exceptions';
    });
  }

  const btnQuickFinance = document.getElementById('btnQuickFinance');
  if (btnQuickFinance) {
    btnQuickFinance.addEventListener('click', () => {
      window.location.hash = 'settlements';
    });
  }

  // ضمان ملء الشاشة بنسبة 100% وتغطية نافذة المتصفح بالكامل (100% Viewport Coverage)
  const prototypeFrame = document.getElementById('prototypeFrame');

  function autoFitFigmaFrame() {
    if (!prototypeFrame) return;
    prototypeFrame.style.transform = 'none';
  }

  window.autoFitFigmaFrame = autoFitFigmaFrame;
  autoFitFigmaFrame();
  window.addEventListener('resize', autoFitFigmaFrame);

  // ترحيب بالمدير في الكونسول لتوثيق المشروع الأكاديمي
  console.log(
    '%cمنصة حمولة (Hamoula Platform)%c — الهيكل المكتبي الرئيسي للوحة تحكم المدير (Figma Prototype Artboard 1440×900)',
    'background: #d97706; color: #fff; font-weight: bold; padding: 4px 8px; border-radius: 4px;',
    'color: #64748b; font-weight: normal; padding-left: 6px;'
  );
});
