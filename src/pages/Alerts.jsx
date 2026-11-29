import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Download, ChevronLeft, ChevronRight, RotateCcw, Loader2, X } from 'lucide-react';
import { fetchAlerts, downloadRows, quarantineDevice } from '@/api/alerts';
import AlertTable from '@/components/AlertTable';
import SelectField from '@/components/SelectField';
import { SEVERITIES, STATUSES, formatNumber } from '@/lib/format';
import { useLiveAlerts } from '@/lib/live-updates';

const PAGE_SIZE = 10;

// Các nút trang hiển thị gọn: luôn có trang đầu, trang cuối và các trang quanh trang hiện tại;
// khoảng bị bỏ qua thay bằng "…" (ví dụ: 1 … 4 5 6 … 12).
function pageWindow(current, count) {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index);
  const pages = [...new Set([0, current - 1, current, current + 1, count - 1])]
    .filter((index) => index >= 0 && index < count)
    .sort((a, b) => a - b);
  return pages.flatMap((index, position) => (
    position > 0 && index - pages[position - 1] > 1 ? ['gap', index] : [index]
  ));
}

function PageButton({ active = false, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded border px-1.5 text-[11px] tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active
        ? 'border-primary/40 bg-primary/10 text-primary'
        : 'border-border text-muted-foreground hover:text-foreground disabled:hover:text-muted-foreground'} ${className}`}
      {...props}
    />
  );
}

export default function Alerts() {
  const [params, setParams] = useSearchParams();
  const [alerts, setAlerts] = useState([]);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [severity, setSeverity] = useState(params.get('severity')?.toLowerCase() ?? 'all');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryingId, setRetryingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const { version } = useLiveAlerts();

  const loadAlerts = useCallback(() => fetchAlerts()
    .then((rows) => {
      setAlerts(rows);
      setError('');
    })
    .catch((loadError) => setError(loadError.message || 'Could not load alerts.'))
    .finally(() => setLoading(false)), []);

  useEffect(() => { loadAlerts(); }, [loadAlerts, version]);

  useEffect(() => { setPage(0); }, [q, severity, status, from, to]);

  const filtered = useMemo(() => {
    const term = q.trim().toLocaleLowerCase();
    const fromTime = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
    const toTime = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
    return alerts.filter((alert) => {
      const timestamp = alert.timestamp ? new Date(alert.timestamp).getTime() : NaN;
      const textMatches = !term || [
        alert.file_name, alert.description, alert.alert_type, alert.device_ip,
        alert.device_mac, alert.agent_name, alert.agent_id, alert.file_path,
      ].some((value) => String(value ?? '').toLocaleLowerCase().includes(term));
      return textMatches &&
        (severity === 'all' || alert.severity === severity) &&
        (status === 'all' || alert.status === status) &&
        (!from || (Number.isFinite(timestamp) && timestamp >= fromTime)) &&
        (!to || (Number.isFinite(timestamp) && timestamp <= toTime));
    });
  }, [alerts, q, severity, status, from, to]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // Giữ trang hiện tại hợp lệ khi danh sách ngắn lại (cảnh báo mới, cách ly lại thành công…)
  const currentPage = Math.min(page, pageCount - 1);
  const pageStart = currentPage * PAGE_SIZE;
  const pageItems = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const hasFilters = Boolean(q || severity !== 'all' || status !== 'all' || from || to);
  const clearFilters = () => {
    setQ('');
    setSeverity('all');
    setStatus('all');
    setFrom('');
    setTo('');
    // Xoá luôn ?severity=… / ?q=… trên URL để tải lại trang không bị lọc lại
    setParams({}, { replace: true });
  };
  const exportFiltered = () => downloadRows('alerts.csv', filtered);

  // Gửi lại lệnh cách ly ANC cho thiết bị của cảnh báo "Quarantine failed" (Cisco ISE thực hiện CoA).
  // Dùng chung API với nút "Retry quarantine" ở trang Devices.
  async function handleRetryCoa(alert) {
    if (!alert.device_mac || retryingId !== null) return;
    const device = alert.agent_name || alert.device_mac;
    setNotice(null);
    setRetryingId(alert.id);
    try {
      await quarantineDevice(alert.device_mac);
      setNotice({ type: 'success', text: `Cisco ISE accepted the quarantine request (CoA) for ${device}.` });
    } catch (retryError) {
      setNotice({ type: 'error', text: `${device}: ${retryError.message || 'Could not send the CoA request.'}` });
    }
    // Tải lại để lấy trạng thái chính xác từ server
    await loadAlerts();
    setRetryingId(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground/70">Threat management</p>
          <h1 className="mt-2 font-display text-[24px] sm:text-[28px]">Alert List</h1>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            {loading ? 'Loading alerts…' : `Showing ${formatNumber(filtered.length)} of ${formatNumber(alerts.length)} alerts`}
          </p>
        </div>
        <button type="button" onClick={exportFiltered} disabled={!filtered.length} className="inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2 text-[12px] hover:border-primary/40 hover:text-primary disabled:opacity-50">
          <Download className="h-3.5 w-3.5" /> Export Filtered CSV
        </button>
      </div>

      {error && <p role="alert" className="rounded-md border border-[#F2555A]/30 bg-[#F2555A]/10 px-4 py-3 text-[12px] text-[#F2555A]">{error}</p>}
      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-[12px] ${notice.type === 'error'
            ? 'border-[#F2555A]/30 bg-[#F2555A]/10 text-[#F2555A]'
            : 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]'}`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message" className="shrink-0 opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Thanh lọc một hàng: ô tìm kiếm giãn lấp chỗ trống, 2 ô ngày cố định 135px, nút Reset ở cuối hàng */}
      <section className="rounded-md border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search file, description, IP, MAC, or agent…" className="h-9 w-full rounded-md border border-border bg-white/[0.02] pl-9 pr-3 text-[12px] focus:border-primary/40 focus:outline-none" />
          </div>
          <div className="w-full sm:w-[140px]"><SelectField value={severity} onChange={setSeverity} options={[{ value: 'all', label: 'All severities' }, ...SEVERITIES.map(({ value, label }) => ({ value, label }))]} /></div>
          <div className="w-full sm:w-[150px]"><SelectField value={status} onChange={setStatus} options={[{ value: 'all', label: 'All statuses' }, ...STATUSES.map(({ value, label }) => ({ value, label }))]} /></div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <input aria-label="From date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 w-full min-w-0 rounded-md border border-border bg-white/[0.02] px-2.5 text-[12px] sm:w-[135px]" />
            <span className="text-[11px] text-muted-foreground">→</span>
            <input aria-label="To date" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 w-full min-w-0 rounded-md border border-border bg-white/[0.02] px-2.5 text-[12px] sm:w-[135px]" />
          </div>
          <button type="button" onClick={clearFilters} disabled={!hasFilters} title="Clear all filters" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-[12px] text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-muted-foreground">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-md border border-border bg-card">
        {loading
          ? <div className="flex items-center justify-center gap-2 py-20 text-[12px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading alerts…</div>
          : <AlertTable alerts={pageItems} emptyLabel={error ? 'Could not load data.' : 'No alerts match your filters.'} onRetry={handleRetryCoa} retryingId={retryingId} />}
        {!loading && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5">
            <p className="text-[11px] tabular-nums text-muted-foreground">
              {filtered.length
                ? `${formatNumber(pageStart + 1)}–${formatNumber(pageStart + pageItems.length)} of ${formatNumber(filtered.length)}`
                : 'No results'}
            </p>
            <nav aria-label="Pagination" className="flex items-center gap-1">
              <PageButton aria-label="Previous page" onClick={() => setPage(Math.max(0, currentPage - 1))} disabled={currentPage === 0}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </PageButton>
              {pageWindow(currentPage, pageCount).map((item, position) => (item === 'gap'
                ? <span key={`gap-${position}`} className="px-1 text-[11px] text-muted-foreground">…</span>
                : (
                  <PageButton key={item} active={item === currentPage} aria-current={item === currentPage ? 'page' : undefined} onClick={() => setPage(item)}>
                    {item + 1}
                  </PageButton>
                )))}
              <PageButton aria-label="Next page" onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))} disabled={currentPage >= pageCount - 1}>
                <ChevronRight className="h-3.5 w-3.5" />
              </PageButton>
            </nav>
          </div>
        )}
      </section>
    </div>
  );
}
