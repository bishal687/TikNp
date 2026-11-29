import { Skeleton } from '../ui'

export function WalletSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`surface-elevated rounded-2xl p-5 border border-[var(--ds-border)] ${className}`}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-full" variant="circle" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-14 w-full" />
        <div className="flex items-end gap-3">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-6 w-16" />
        </div>
        <Skeleton className="h-3 w-40" />
      </div>
    </div>
  )
}

export function PackageSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`p-4 rounded-2xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] ${className}`}>
      <div className="space-y-3">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-3 w-32" />
      </div>
    </div>
  )
}

export function TransactionSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] ${className}`}>
      <div className="w-9 h-9 rounded-full bg-[var(--ds-surface-elevated)]" />
      <div className="flex-1 min-w-0 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="text-right">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  )
}
