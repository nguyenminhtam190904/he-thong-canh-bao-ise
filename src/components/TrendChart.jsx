import {
    ComposedChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';

// Màu đường "Total alerts" (màu nhấn chính, trùng --primary trong index.css)
const TOTAL_COLOR = '#3B82F6';
const CRITICAL_COLOR = '#F2555A';
// Trùng nền thẻ (--card): viền mảnh quanh chấm dữ liệu để chấm tách khỏi đường kẻ
const DOT_RING = '#11161D';

const RANGES = [
    { value: '24h', label: '24 hours' },
    { value: '7d', label: '7 days' },
    { value: '30d', label: '30 days' },
];

function ChartTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div className="rounded-md border border-border bg-popover px-3 py-2 shadow-xl">
            <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
            {payload.map((p) => (
                <p key={p.dataKey} className="flex items-center gap-2 text-xs text-foreground/90">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
                    {p.dataKey === 'total' ? 'Total alerts' : 'Critical'}
                    <span className="ml-auto font-mono">{p.value}</span>
                </p>
            ))}
        </div>
    );
}

// Đường Critical chỉ vẽ chấm ở mốc có cảnh báo critical (> 0): tránh một hàng chấm đỏ
// nằm sát trục ở mức 0 trông như đang có cảnh báo nghiêm trọng.
function CriticalDot({ cx, cy, value }) {
    if (!value) return null;
    return <circle cx={cx} cy={cy} r={3} fill={CRITICAL_COLOR} stroke={DOT_RING} strokeWidth={1} />;
}

// className="flex-1" (trong thẻ flex-col) cho phép biểu đồ giãn lấp đầy chiều cao thẻ; mặc định cao 236px.
export default function TrendChart({ series = [], range = '7d', onRangeChange, className = '' }) {
    return (
        <div className={`flex flex-col ${className}`}>
            <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-4 rounded-full" style={{ background: TOTAL_COLOR }} /> Total alerts
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-4 rounded-full" style={{ background: CRITICAL_COLOR }} /> Critical
                    </span>
                </div>
                <div className="flex rounded-md border border-border bg-white/[0.02] p-0.5">
                    {RANGES.map((r) => (
                        <button
                            key={r.value}
                            type="button"
                            onClick={() => onRangeChange?.(r.value)}
                            className={`rounded px-2.5 py-1 text-[11px] transition-colors ${range === r.value
                                ? 'bg-white/[0.08] text-foreground'
                                : 'text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="relative min-h-[236px] w-full flex-1">
                <div className="absolute inset-0">
                    <ResponsiveContainer width="100%" height="100%">
                        {/* top/right: 8 để chấm nằm sát mép (kể cả khi hover) không bị cắt */}
                        <ComposedChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                            <CartesianGrid stroke="#222936" strokeDasharray="3 4" vertical={false} />
                            <XAxis
                                dataKey="label"
                                tickLine={false}
                                axisLine={false}
                                tick={{ fill: 'hsl(220 10% 55%)', fontSize: 10 }}
                                interval="preserveStartEnd"
                                minTickGap={22}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                width={44}
                                tick={{ fill: 'hsl(220 10% 55%)', fontSize: 10 }}
                            />
                            <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'hsl(222 14% 26%)' }} />
                            {/* Đường gấp khúc (linear, không làm mượt), không tô nền; mỗi mốc thời gian có một chấm dữ liệu */}
                            <Line
                                type="linear"
                                dataKey="total"
                                stroke={TOTAL_COLOR}
                                strokeWidth={2}
                                dot={{ r: 3.5, fill: TOTAL_COLOR, stroke: DOT_RING, strokeWidth: 1 }}
                                activeDot={{ r: 5, fill: TOTAL_COLOR, stroke: DOT_RING, strokeWidth: 2 }}
                            />
                            <Line
                                type="linear"
                                dataKey="critical"
                                stroke={CRITICAL_COLOR}
                                strokeWidth={1.6}
                                strokeDasharray="4 3"
                                dot={<CriticalDot />}
                                activeDot={{ r: 4, fill: CRITICAL_COLOR, stroke: DOT_RING, strokeWidth: 2 }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}