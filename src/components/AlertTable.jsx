import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SeverityBadge from '@/components/SeverityBadge';
import StatusBadge from '@/components/StatusBadge';
import { formatDateTime } from '@/lib/format';

// Đường dẫn file được phép xuống dòng ngay sau dấu \ hoặc /, nên đường dẫn dài tự ngắt theo thư mục.
// Dùng <wbr> nên khi copy đường dẫn vẫn nguyên vẹn, không lẫn ký tự lạ.
function FilePath({ path }) {
    return path.split(/(?<=[\\/])/).map((part, index) => (
        <Fragment key={index}>
            {index > 0 && <wbr />}
            {part}
        </Fragment>
    ));
}

export default function AlertTable({ alerts = [], emptyLabel = 'No alerts found.' }) {
    if (!alerts.length) {
        return (
            <div className="px-6 py-14 text-center text-sm text-muted-foreground">{emptyLabel}</div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                    <tr className="border-b border-border">
                        {['File / Threat', 'Severity', 'Device', 'Time', 'Status', ''].map((h) => (
                            <th
                                key={h}
                                className="px-4 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground"
                            >
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {alerts.map((alert) => {
                        const label = alert.file_name || alert.description || `Alert #${alert.id}`;
                        const type = alert.threat_type || alert.alert_type;
                        const host = alert.agent_name || alert.device_ip || '—';
                        return (
                            <tr
                                key={alert.id}
                                className="group border-b border-border/40 transition-colors last:border-0 hover:bg-white/[0.025]"
                            >
                                <td className="px-4 py-3">
                                    <Link to={`/alerts/${alert.id}`} className="block">
                                        {/* overflow-wrap:anywhere: tên dài không có chỗ ngắt vẫn xuống dòng được, không kéo giãn cả bảng */}
                                        <span className="block font-mono text-[13px] text-foreground [overflow-wrap:anywhere] group-hover:text-primary">
                                            {label}
                                        </span>
                                        {/* Cảnh báo không có file thì tên = loại cảnh báo: bỏ dòng loại để khỏi lặp "MALWARE / MALWARE" */}
                                        {type && type !== label && (
                                            <span className="mt-0.5 block text-[11px] text-muted-foreground">{type}</span>
                                        )}
                                        {alert.file_path && (
                                            <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-muted-foreground/80">
                                                <FilePath path={alert.file_path} />
                                            </span>
                                        )}
                                    </Link>
                                </td>
                                <td className="px-4 py-3">
                                    <SeverityBadge severity={alert.severity} />
                                </td>
                                {/* Tên máy, IP rồi MAC; font mono + tabular-nums để các con số thẳng hàng giữa các dòng */}
                                <td className="px-4 py-3 font-mono tabular-nums">
                                    {/* Hostname luôn 1 dòng (không ngắt ở dấu gạch nối); tên quá dài thì hiện "…", rê chuột để xem đủ */}
                                    <span className="block max-w-[220px] truncate text-[12px] text-foreground/85" title={host}>
                                        {host}
                                    </span>
                                    {alert.agent_name && alert.device_ip && (
                                        <span className="mt-0.5 block text-[11px] text-muted-foreground">{alert.device_ip}</span>
                                    )}
                                    <span className={`mt-0.5 block whitespace-nowrap text-[11px] ${alert.device_mac ? 'text-muted-foreground' : 'text-muted-foreground/50'}`}>
                                        {alert.device_mac || 'No MAC'}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                                    {formatDateTime(alert.timestamp || alert.detection_time)}
                                </td>
                                <td className="px-4 py-3">
                                    <StatusBadge status={alert.status} />
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right">
                                    <Link
                                        to={`/alerts/${alert.id}`}
                                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-primary"
                                    >
                                        View
                                        <ArrowUpRight className="h-3 w-3" />
                                    </Link>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
