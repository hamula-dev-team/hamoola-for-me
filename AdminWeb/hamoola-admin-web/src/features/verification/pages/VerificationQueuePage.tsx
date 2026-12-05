import React, { useEffect, useState, useCallback, useTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Clock,
  Inbox,
  AlertCircle,
  Truck,
  Building2,
  Briefcase,
  User,
  Store,
  ArrowLeft,
  X,
  Copy,
  Check,
  Lock,
} from 'lucide-react';
import { verificationService } from '../services/verificationService';
import type {
  AccountType,
  VerificationCaseStatus,
  VerificationQueueItem,
} from '../types';
import {
  getAccountTypeLabel,
  getCaseStatusInfo,
  getDraftSubjectTypeLabel,
} from '../components/verificationUtils';
import { formatDateTime, formatRelativeTimeAr } from '../../../shared/utils/dateUtils';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { useI18n } from '../../../core/i18n';
import { VerificationQueueSkeleton } from '../components/VerificationQueueSkeleton';

type AccountTabKey = 'all' | AccountType;
type StatusFilterKey = 'all' | VerificationCaseStatus;

const ACCOUNT_TABS: {
  key: AccountTabKey;
  labelKey:
    | 'all'
    | 'driver'
    | 'individualMerchant'
    | 'companyMerchant'
    | 'transportOffice'
    | 'transportCompany'
    | 'customer';
  icon: React.FC<{ className?: string }>;
}[] = [
  { key: 'all', labelKey: 'all', icon: Inbox },
  { key: 'Driver', labelKey: 'driver', icon: Truck },
  { key: 'IndividualMerchant', labelKey: 'individualMerchant', icon: Store },
  { key: 'CompanyMerchant', labelKey: 'companyMerchant', icon: Building2 },
  { key: 'TransportOffice', labelKey: 'transportOffice', icon: Briefcase },
  { key: 'TransportCompany', labelKey: 'transportCompany', icon: Building2 },
  { key: 'Customer', labelKey: 'customer', icon: User },
];

const STATUS_OPTIONS: { key: StatusFilterKey; label: string }[] = [
  { key: 'all', label: 'كل الحالات' },
  { key: 'Open', label: 'مفتوحة' },
  { key: 'Claimed', label: 'مستلمة (قيد المراجعة)' },
  { key: 'Reopened', label: 'أعيد فتحها' },
  { key: 'RejectedWaitingAction', label: 'مرفوضة (بانتظار المستخدم)' },
  { key: 'Completed', label: 'معتمدة ومكتملة' },
];

export const VerificationQueuePage: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [, startTransition] = useTransition();

  const [items, setItems] = useState<VerificationQueueItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeTab, setActiveTab] = useState<AccountTabKey>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');

  // Copy feedback tracking
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const fetchQueue = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await verificationService.getReviewQueue({
        page,
        pageSize,
        accountType: activeTab === 'all' ? undefined : activeTab,
        status: statusFilter === 'all' ? undefined : statusFilter,
        searchTerm: debouncedSearch.trim() || undefined,
      });
      setItems(data.items || []);
      setTotalCount(data.totalCount || 0);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('common.status.error');
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, activeTab, statusFilter, debouncedSearch, t]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const handleTabChange = (newTab: AccountTabKey) => {
    if (newTab === activeTab) return;
    startTransition(() => {
      setActiveTab(newTab);
      setPage(1);
    });
  };

  const handleStatusChange = (newStatus: StatusFilterKey) => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setActiveTab('all');
    setStatusFilter('all');
    setPage(1);
  };

  const handleCopyId = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 2000);
  };

  const openCase = (item: VerificationQueueItem) => {
    navigate(`/verifications/${item.caseId}`, { state: { queueItem: item } });
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const fromRecord = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const toRecord = Math.min(page * pageSize, totalCount);

  const renderAccountBadge = (accountType: AccountType) => {
    const label = getAccountTypeLabel(accountType);
    switch (accountType) {
      case 'Driver':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60">
            <Truck className="w-3.5 h-3.5 shrink-0" />
            {label}
          </span>
        );
      case 'IndividualMerchant':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60">
            <Store className="w-3.5 h-3.5 shrink-0" />
            {label}
          </span>
        );
      case 'CompanyMerchant':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60">
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            {label}
          </span>
        );
      case 'TransportOffice':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60">
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            {label}
          </span>
        );
      case 'TransportCompany':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60">
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            {label}
          </span>
        );
      case 'Customer':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <User className="w-3.5 h-3.5 shrink-0" />
            {label}
          </span>
        );
    }
  };

  const isFiltered =
    activeTab !== 'all' || statusFilter !== 'all' || debouncedSearch.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {t('verification.queue.title')}
              </h1>
              {totalCount > 0 ? (
                <Badge variant="amber" size="sm" dot>
                  {t('verification.queue.pendingCountBadge', { count: totalCount })}
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm">
                  {t('verification.queue.pendingCountZero')}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              فرز تسلسلي صارم FIFO بحسب أقدمية التقديم لضمان أولوية المراجعة العادلة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchQueue}
            isLoading={isLoading}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            {t('verification.queue.refresh')}
          </Button>
        </div>
      </div>

      {/* Segmented Tabs & Search Controls */}
      <div className="space-y-3">
        <div className="flex items-center overflow-x-auto pb-1 sm:pb-0 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl w-full sm:w-fit border border-slate-200 dark:border-slate-700/60 scrollbar-none">
          {ACCOUNT_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer select-none ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold border border-slate-200/80 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/40'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    isActive
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span>{t(`verification.queue.tabs.${tab.labelKey}`)}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Status Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder={t('verification.queue.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label={t('verification.queue.clearSearch')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value as StatusFilterKey)}
            className="px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="text-xs text-slate-600 dark:text-slate-400 shrink-0"
            >
              {t('common.actions.resetFilters')}
            </Button>
          )}
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            <div>
              <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                {t('verification.queue.states.errorTitle')}
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                {errorMessage}
              </p>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={fetchQueue}>
            {t('verification.queue.states.retry')}
          </Button>
        </div>
      )}

      {/* Main Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {isLoading ? (
          <VerificationQueueSkeleton rowCount={6} />
        ) : items.length === 0 ? (
          <div className="py-20 px-4 text-center max-w-md mx-auto">
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500">
              <Inbox className="w-7 h-7" />
            </div>
            <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
              {isFiltered
                ? t('verification.queue.states.noResultsTitle')
                : t('verification.queue.states.emptyTitle')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              {isFiltered
                ? t('verification.queue.states.noResultsDesc')
                : t('verification.queue.states.emptyDesc')}
            </p>
            {isFiltered && (
              <div className="mt-4">
                <Button variant="outline" size="sm" onClick={handleResetFilters}>
                  {t('verification.queue.states.resetFilters')}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="overflow-x-auto hidden md:block">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold select-none">
                  <tr>
                    <th className="py-3.5 px-6">{t('verification.queue.table.colApplicant')}</th>
                    <th className="py-3.5 px-4">{t('verification.queue.table.colProfileType')}</th>
                    <th className="py-3.5 px-4">{t('verification.queue.table.colStatus')}</th>
                    <th className="py-3.5 px-4">{t('verification.queue.table.colSubmittedAt')}</th>
                    <th className="py-3.5 px-4">{t('verification.queue.table.colPriority')}</th>
                    <th className="py-3.5 px-6 text-center">{t('verification.queue.table.colAction')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                  {items.map((item) => {
                    const statusInfo = getCaseStatusInfo(item.status);
                    const subjectLabel = getDraftSubjectTypeLabel(item.draftSubjectType);
                    return (
                      <tr
                        key={item.caseId}
                        className="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors group"
                      >
                        <td className="py-4 px-6">
                          <div className="font-bold text-slate-900 dark:text-white text-sm">
                            {item.fullName || '—'}
                          </div>
                          {item.phoneNumber && (
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5" dir="ltr">
                              {item.phoneNumber}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                              {item.caseId.slice(0, 8)}...
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleCopyId(e, item.caseId)}
                              title={t('verification.queue.table.copyId')}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5 rounded transition-colors cursor-pointer"
                            >
                              {copiedId === item.caseId ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </td>

                        <td className="py-4 px-4 space-y-1">
                          <div>{renderAccountBadge(item.accountType)}</div>
                          {subjectLabel && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {subjectLabel}
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 space-y-1">
                          <Badge variant={statusInfo.variant} size="sm" dot>
                            {statusInfo.label}
                          </Badge>
                          {item.isClaimActive && item.activeReviewerName && (
                            <div className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>مستلمة: {item.activeReviewerName}</span>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>{formatRelativeTimeAr(item.submittedAtUtc)}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                            {formatDateTime(item.submittedAtUtc)}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          {!item.isResubmission && item.submissionNumber === 1 ? (
                            <Badge variant="amber" size="sm">
                              {t('verification.queue.priority.initial')}
                            </Badge>
                          ) : (
                            <Badge variant="warning" size="sm">
                              {t('verification.queue.priority.resubmission', {
                                number: item.submissionNumber,
                              })}
                            </Badge>
                          )}
                        </td>

                        <td className="py-4 px-6 text-center">
                          <Button
                            variant="amber"
                            size="sm"
                            onClick={() => openCase(item)}
                            icon={<ArrowLeft className="w-3.5 h-3.5" />}
                            className="font-bold"
                          >
                            {item.isClaimActive
                              ? t('verification.queue.table.actionContinueReview')
                              : t('verification.queue.table.actionStartReview')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {items.map((item) => {
                const statusInfo = getCaseStatusInfo(item.status);
                return (
                  <div
                    key={item.caseId}
                    onClick={() => openCase(item)}
                    className="p-4 space-y-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {item.fullName || '—'}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                            ID: {item.caseId.slice(0, 8)}...
                          </span>
                        </div>
                      </div>
                      {renderAccountBadge(item.accountType)}
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800/60">
                      <Badge variant={statusInfo.variant} size="sm" dot>
                        {statusInfo.label}
                      </Badge>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="font-medium">
                          {formatRelativeTimeAr(item.submittedAtUtc)}
                        </span>
                      </div>
                    </div>

                    <Button
                      variant="amber"
                      size="sm"
                      className="w-full mt-2 font-bold"
                      onClick={(e) => {
                        e.stopPropagation();
                        openCase(item);
                      }}
                      icon={<ArrowLeft className="w-3.5 h-3.5" />}
                    >
                      {item.isClaimActive
                        ? t('verification.queue.table.actionContinueReview')
                        : t('verification.queue.table.actionStartReview')}
                    </Button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {totalCount > 0 && (
          <div className="px-6 py-4 bg-slate-50/60 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs select-none">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {t('common.pagination.info', {
                from: fromRecord,
                to: toRecord,
                total: totalCount,
              })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t('common.pagination.prev')}
              </Button>
              <span className="px-3 py-1 font-bold text-slate-700 dark:text-slate-300">
                {t('common.pagination.pageOf', { page, totalPages })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('common.pagination.next')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerificationQueuePage;
