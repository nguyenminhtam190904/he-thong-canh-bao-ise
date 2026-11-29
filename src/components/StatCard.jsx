import { cn } from '@/lib/utils';

export default function StatCard({ label, value, hint, icon: Icon, accent = '#3B82F6', className }) {
    return (
        <div className={cn('rounded-md border border-border bg-card p-4', className)}>
            <div className="flex items-start justify-between gap-3">
                <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    {label}
                </span>
                {Icon && <Icon className="h-4 w-4 shrink-0" style={{ color: accent }} />}
            </div>
            <div className="mt-6 font-display text-[30px] leading-none tracking-tight text-foreground">
                {value}
            </div>
            {/* Dòng phụ luôn nằm trên 1 dòng để các thẻ KPI cùng hàng có số dòng chữ bằng nhau; rê chuột để xem đủ nội dung */}
            {hint && <p className="mt-2 truncate text-xs text-muted-foreground" title={hint}>{hint}</p>}
        </div>
    );
}
