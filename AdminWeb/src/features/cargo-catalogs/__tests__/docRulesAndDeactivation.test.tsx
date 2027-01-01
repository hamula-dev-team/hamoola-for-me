import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18next from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import arCatalogs from '../../../shared/i18n/locales/ar/catalogs.json';
import { DocumentRequirementRulesPanel } from '../components/DocumentRequirementRulesPanel.tsx';
import { CargoCatalogsPage } from '../pages/CargoCatalogsPage.tsx';
import type { DocumentTypeDto, DocumentTypeRuleImpactDto } from '../types/cargoCatalogs.types.ts';

const mockGetImpact = vi.fn<(id: string, signal?: AbortSignal) => Promise<DocumentTypeRuleImpactDto>>();
const mockToggleDocActive = vi.fn<(...args: unknown[]) => Promise<boolean>>();

const DOC_A: DocumentTypeDto = {
  documentTypeId: 'doc-a',
  code: 'GATE_PASS',
  nameAr: 'تصريح دخول الميناء',
  nameEn: 'Port Gate Pass',
  requiresCustomDescription: false,
  visibleToIndividualShipper: true,
  sortOrder: 1,
  isActive: true,
  rowVersion: '1',
  activeRulesCount: 2,
};

const DOC_B: DocumentTypeDto = {
  documentTypeId: 'doc-b',
  code: 'PACKING_LIST',
  nameAr: 'قائمة التعبئة',
  nameEn: 'Packing List',
  requiresCustomDescription: false,
  visibleToIndividualShipper: true,
  sortOrder: 2,
  isActive: true,
  rowVersion: '1',
  activeRulesCount: 0,
};

const DOC_OTHER: DocumentTypeDto = {
  documentTypeId: 'doc-other',
  code: 'OTHER',
  nameAr: 'وثيقة أخرى',
  nameEn: 'Other Document',
  requiresCustomDescription: true,
  visibleToIndividualShipper: true,
  sortOrder: 999,
  isActive: true,
  rowVersion: '1',
  activeRulesCount: 0,
};

vi.mock('../../../shared/components/layout/AdminShell.tsx', () => ({
  AdminShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('../../../shared/hooks/useAdminQueueLiveSync.ts', () => ({
  useAdminQueueLiveSync: () => ({
    hasPendingUpdate: false,
    applyPendingUpdate: vi.fn(),
  }),
}));

vi.mock('../../vehicles-handling/api/vehiclesApi.ts', () => ({
  vehiclesApi: {
    listBodyTypes: vi.fn().mockResolvedValue([]),
    listTrailerTypes: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../api/cargoCatalogsApi.ts', () => ({
  cargoCatalogsApi: {
    getVersions: vi.fn().mockResolvedValue({}),
    listCargoCategories: vi.fn().mockResolvedValue([]),
    listCargoItemTypes: vi.fn().mockResolvedValue([]),
    listCargoItemSuggestions: vi.fn().mockResolvedValue([]),
    listMeasurementUnits: vi.fn().mockResolvedValue([]),
    listPackagingUnits: vi.fn().mockResolvedValue([]),
    listDocumentTypes: vi.fn().mockImplementation(async () => [DOC_A, DOC_B, DOC_OTHER]),
    listDocumentRules: vi.fn().mockResolvedValue([]),
    getDocumentTypeRuleImpact: (id: string, signal?: AbortSignal) => mockGetImpact(id, signal),
    toggleActive: (...args: unknown[]) => mockToggleDocActive(...args),
  },
}));

async function createTestI18n() {
  const inst = i18next.createInstance();
  await inst.init({
    lng: 'ar',
    resources: {
      ar: {
        catalogs: arCatalogs,
        common: {
          actions: {
            close: 'إغلاق',
            cancel: 'إلغاء',
            save: 'حفظ',
            edit: 'تعديل',
            deactivate: 'تعطيل',
            activate: 'تفعيل',
            discard: 'تجاهل',
            keepEditing: 'متابعة التعديل',
          },
          errors: { unknown: 'خطأ غير معروف' },
        },
      },
    },
    interpolation: { escapeValue: false },
  });
  return inst;
}

describe('AdminWeb 1C.1 — Document rules OTHER exclusion & deactivation impact guard', () => {
  beforeEach(() => {
    mockGetImpact.mockReset();
    mockToggleDocActive.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('excludes OTHER (requiresCustomDescription) from the Create Rule document selector', async () => {
    const i18n = await createTestI18n();
    render(
      <I18nextProvider i18n={i18n}>
        <DocumentRequirementRulesPanel
          categories={[]}
          documentTypes={[DOC_OTHER, DOC_A]}
          onNotify={vi.fn()}
        />
      </I18nextProvider>,
    );

    await waitFor(() => expect(screen.getByRole('button', { name: /إضافة قاعدة/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /إضافة قاعدة/ }));

    expect(screen.getByText(/الوثائق العامة التي تتطلب اسماً مخصصاً/)).toBeInTheDocument();
    // Open the document selector dropdown
    const docSelectTrigger = screen.getByLabelText('الوثيقة');
    fireEvent.click(docSelectTrigger);
    expect(screen.queryByRole('option', { name: /وثيقة أخرى/ })).not.toBeInTheDocument();
    expect(screen.getByText('تصريح دخول الميناء')).toBeInTheDocument();
  });

  it('disables confirm while impact check is pending, keeps cancel enabled, and ignores stale responses', async () => {
    const i18n = await createTestI18n();
    let resolveDocA!: (v: DocumentTypeRuleImpactDto) => void;
    let resolveDocB!: (v: DocumentTypeRuleImpactDto) => void;

    mockGetImpact.mockImplementation((id: string) => {
      if (id === 'doc-a') {
        return new Promise((resolve) => {
          resolveDocA = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveDocB = resolve;
      });
    });

    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/catalogs/cargo?tab=documents']}>
          <CargoCatalogsPage />
        </MemoryRouter>
      </I18nextProvider>,
    );

    await waitFor(() => expect(screen.getByText('تصريح دخول الميناء')).toBeInTheDocument());

    // Open deactivation dialog for DOC_A (impact request stays pending)
    const deactivateButtons = screen.getAllByRole('button', { name: 'تعطيل' });
    fireEvent.click(deactivateButtons[0]);

    const dialog = await screen.findByRole('alertdialog');
    // Inside the dialog, confirm must be disabled while checking impact, cancel must stay enabled
    const dialogButtons = Array.from(dialog.querySelectorAll('button'));
    const dialogCancel = dialogButtons.find((b) => b.textContent?.includes('إلغاء'))!;
    const dialogConfirm = dialogButtons.find((b) => b.textContent?.includes('تعطيل'))!;
    expect(dialogConfirm).toBeDisabled();
    expect(dialogCancel).toBeEnabled();
    expect(screen.getByText(/جارٍ التحقق من ارتباط هذا النوع/)).toBeInTheDocument();

    // Cancel DOC_A immediately (non-blocking UI exit), then click DOC_B
    fireEvent.click(dialogCancel);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getAllByRole('button', { name: 'تعطيل' })[1]);
    await screen.findByRole('alertdialog');

    // Now resolve STALE DOC_A response first -> MUST NOT leak DOC_A warning into DOC_B's dialog!
    resolveDocA({
      documentTypeId: 'doc-a',
      activeRulesCount: 2,
      rules: [
        { ruleId: 'r1', triggerKind: 'PortPickup', triggerRefId: null, requirementStage: 'RequiredBeforeDispatch' },
      ],
    });
    // Resolve DOC_B with 0 active rules -> confirm becomes enabled, NO DOC_A warning shown
    resolveDocB({
      documentTypeId: 'doc-b',
      activeRulesCount: 0,
      rules: [],
    });

    await waitFor(() => {
      const activeDialog = screen.getByRole('alertdialog');
      const btns = Array.from(activeDialog.querySelectorAll('button'));
      const dConfirm = btns.find((b) => b.textContent?.includes('تعطيل'))!;
      expect(dConfirm).toBeEnabled();
    });
    expect(screen.queryByText(/مرتبط بـ 2 قاعدة/)).not.toBeInTheDocument();
  });
});
