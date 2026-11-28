import React from 'react';

interface VerificationQueueSkeletonProps {
  rowCount?: number;
}

export const VerificationQueueSkeleton: React.FC<VerificationQueueSkeletonProps> = ({ rowCount = 6 }) => {
  return (
    <div className="w-full divide-y divide-slate-100 dark:divide-slate-800">
      {Array.from({ length: rowCount }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between px-6 py-4 animate-pulse gap-4 transition-colors"
        >
          {/* Applicant & Case ID */}
          <div className="flex items-center gap-3 w-1/4 min-w-[200px]">
            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700/60 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 bg-slate-200 dark:bg-slate-700/60 rounded w-3/4" />
              <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-1/2" />
            </div>
          </div>

          {/* Profile Type */}
          <div className="w-1/6 hidden sm:block">
            <div className="h-6 bg-slate-200 dark:bg-slate-700/60 rounded-full w-24" />
          </div>

          {/* Submitted At */}
          <div className="w-1/5 hidden md:block space-y-1.5">
            <div className="h-3.5 bg-slate-200 dark:bg-slate-700/60 rounded w-28" />
            <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-36" />
          </div>

          {/* Priority */}
          <div className="w-1/6 hidden lg:block">
            <div className="h-6 bg-slate-200 dark:bg-slate-700/60 rounded-full w-24" />
          </div>

          {/* Action button */}
          <div className="w-28 flex justify-end shrink-0">
            <div className="h-8 bg-slate-200 dark:bg-slate-700/60 rounded-lg w-24" />
          </div>
        </div>
      ))}
    </div>
  );
};
