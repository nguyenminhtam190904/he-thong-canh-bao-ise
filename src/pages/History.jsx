import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History as HistoryIcon, Loader2, Search, Trash2 } from 'lucide-react';
import { deleteAlerts, fetchAlerts, fetchPurgePreview, purgeAlerts } from '@/api/alerts';
import ConfirmDialog from '@/components/ConfirmDialog';
import SelectField from '@/components/SelectField';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime, formatNumber } from '@/lib/format';
import { useLiveAlerts } from '@/lib/live-updates';

const ACTION_OPTIONS = [
  { value: 'all', label: 'All alerts' },
  { value: 'detected', label: 'Not quarantined (current)' },
  { value: 'quarantined', label: 'Quarantined (current)' },
  { value: 'quarantine_failed', label: 'Quarantine failed (current)' },
];

const plural = (count, word) => `${formatNumber(count)} ${word}${count === 1 ? '' : 's'}`;
const checkboxClass = 'h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#F2555A] disabled:cursor-not-allowed disabled:opacity-40';
// Nút trên thanh công cụ: cùng tông trung tính; Purge Logs chỉ chuyển đỏ khi hover
const toolbarButtonClass = 'inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#141923] px-3 py-2 text-[11.5px] text-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50';

export default function History() {
  const [alerts, setAlerts] = useState([]);
  const [action, setAction] = useState('all');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState('');
  const [nonce, setNonce] = useState(0);
  const [selected, setSelected] = useState(() => new Set());
  const [resultMessage, setResultMessage] = useState('');
  // Purge Logs (xóa toàn bộ bản ghi không bị cách ly trong database)
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgePreview, setPurgePreview] = useState(null);
  const [purgePreviewError, setPurgePreviewError] = useState('');
  const [purging, setPurging] = useState(false);
  const [purgeError, setPurgeError] = useState('');
  // Xóa các bản ghi được chọn
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const { version } = useLiveAlerts();
  useEffect(() => {
    setLoading(true);
    fetchAlerts().then(setAlerts).catch((error) => setLoadingError(error.message || 'Could not load data.')).finally(() => setLoading(false));
  }, [nonce, version]);

  // Đếm số bản ghi sẽ bị xóa khi mở hộp thoại Purge; đếm lại nếu có cảnh báo mới trong lúc đang mở
  useEffect(() => {
    if (!purgeOpen || purging) return undefined;
    let active = true;
    fetchPurgePreview()
      .then((preview) => {
        if (!active) return;
        setPurgePreview(preview);
        setPurgePreviewError('');
      })
      .catch((error) => active && setPurgePreviewError(error.message || 'Could not count the records to purge.'));
    return () => { active = false; };
  }, [purgeOpen, purging, version]);

  // Bỏ chọn những alert không còn trong danh sách (đã bị xóa ở nơi khác)
  useEffect(() => {
    setSelected((current) => {
      const ids = new Set(alerts.map((alert) => alert.id));
      const next = new Set([...current].filter((id) => ids.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [alerts]);

  const entries = useMemo(() => alerts.filter((alert) => {
    const term = q.trim().toLocaleLowerCase();
    const matchesText = !term || [alert.file_name, alert.description, alert.device_ip, alert.device_mac, alert.agent_name]
      .some((value) => String(value ?? '').toLocaleLowerCase().includes(term));
    return matchesText && (action === 'all' || alert.status === action);
  }), [alerts, q, action]);

  // Alert đang cách ly không xóa được (cần giữ để còn gỡ cách ly ở trang Devices)
  const deletableIds = useMemo(() => entries.filter((alert) => !alert.is_quarantined).map((alert) => alert.id), [entries]);
  const allSelected = deletableIds.length > 0 && deletableIds.every((id) => selected.has(id));
  const someSelected = !allSelected && deletableIds.some((id) => selected.has(id));

  function toggleOne(id) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((current) => {
      const next = new Set(current);
      deletableIds.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
      return next;
    });
  }

  function openPurge() {
    setPurgePreview(null);
    setPurgePreviewError('');
    setPurgeError('');
    setResultMessage('');
    setPurgeOpen(true);
  }

  function openDeleteSelected() {
    setDeleteError('');
    setResultMessage('');
    setDeleteOpen(true);
  }

  async function handlePurge() {
    setPurging(true);
    setPurgeError('');
    try {
      const { deleted, kept } = await purgeAlerts();
      setResultMessage(`Purged ${plural(deleted, 'record')}.${kept ? ` Kept ${plural(kept, 'quarantined record')}.` : ''}`);
      setSelected(new Set());
      setPurgeOpen(false);
      setNonce((value) => value + 1);
    } catch (error) {
      setPurgeError(error.message || 'Could not purge the logs.');
    } finally {
      setPurging(false);
    }
  }

  async function handleDeleteSelected() {
    setDeleting(true);
    setDeleteError('');
    try {
      const { deleted, skipped } = await deleteAlerts([...selected]);
      setResultMessage(`Deleted ${plural(deleted, 'record')}.${skipped ? ` Skipped ${plural(skipped, 'record')} that were quarantined or already removed.` : ''}`);
      setSelected(new Set());
      setDeleteOpen(false);
      setNonce((value) => value + 1);
    } catch (error) {
      setDeleteError(error.message || 'Could not delete the selected records.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground/70">Event history</p>
          <h1 className="mt-2 font-display text-[24px] sm:text-[28px]">Detection History</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setNonce((value) => value + 1)} className={`${toolbarButtonClass} hover:border-slate-500 hover:text-slate-100 focus-visible:ring-slate-500/60`}><HistoryIcon className="h-3.5 w-3.5" aria-hidden="true" /> Refresh</button>
          {isAdmin && <button type="button" onClick={openPurge} disabled={loading || alerts.length === 0} aria-haspopup="dialog" className={`${toolbarButtonClass} enabled:hover:border-red-500/60 enabled:hover:bg-red-950/30 enabled:hover:text-red-400 focus-visible:ring-red-500/50`}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Purge Logs</button>}
        </div>
      </div>
      {resultMessage && <p role="status" className="rounded-md border border-border bg-card px-4 py-3 text-[12px] text-muted-foreground">{resultMessage}</p>}
      {loadingError && <p role="alert" className="rounded-md border border-[#F2555A]/30 bg-[#F2555A]/10 px-4 py-3 text-[12px] text-[#F2555A]">{loadingError}</p>}
      <section className="rounded-md border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search file, description, IP, or agent…" className="h-9 w-full rounded-md border border-border bg-white/[0.02] pl-9 pr-3 text-[12px] focus:border-primary/40 focus:outline-none" /></div>
          <div className="sm:w-56"><SelectField value={action} onChange={setAction} options={ACTION_OPTIONS} /></div>
        </div>
      </section>
      <section className="overflow-hidden rounded-md border border-border bg-card">
        {isAdmin && !loading && entries.length > 0 && (
          <div className="flex min-h-[48px] flex-wrap items-center gap-3 border-b border-border px-4 py-2">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-[11.5px] text-muted-foreground hover:text-foreground">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={allSelected}
                ref={(node) => { if (node) node.indeterminate = someSelected; }}
                onChange={toggleAll}
                disabled={deletableIds.length === 0}
              />
              Select all ({deletableIds.length})
            </label>
            {selected.size > 0 && (
              <>
                <span className="text-[11.5px] text-foreground/80">{selected.size} selected</span>
                <button type="button" onClick={() => setSelected(new Set())} className="text-[11.5px] text-muted-foreground hover:text-foreground">Clear selection</button>
                <button type="button" onClick={openDeleteSelected} aria-haspopup="dialog" className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-[11.5px] font-medium text-white transition-colors hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete selected ({selected.size})</button>
              </>
            )}
          </div>
        )}
        {loading ? <div className="flex items-center justify-center gap-2 py-20 text-[12px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading records…</div> : entries.length === 0 ? <div className="px-6 py-16 text-center text-sm text-muted-foreground">{loadingError || 'No records match your filters.'}</div> : (
          <ul className="divide-y divide-border/40">
            {entries.map((alert) => {
              const isSelected = selected.has(alert.id);
              return <li key={alert.id} className={`flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center ${isSelected ? 'bg-[#F2555A]/[0.05]' : 'hover:bg-white/[0.02]'}`}>
                <div className="flex items-center gap-3">
                  {isAdmin && <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={isSelected}
                    onChange={() => toggleOne(alert.id)}
                    disabled={alert.is_quarantined}
                    title={alert.is_quarantined ? 'Quarantined alerts cannot be deleted. Release the device first.' : undefined}
                    aria-label={`Select ${alert.file_name || `alert #${alert.id}`}`}
                  />}
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: alert.is_quarantined ? '#5B9DFF' : '#E3B341' }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] text-foreground/90">Alert recorded · <Link to={`/alerts/${alert.id}`} className="font-mono text-[11.5px] text-primary hover:underline">{alert.file_name || alert.description || `#${alert.id}`}</Link></p>
                  <p className="mt-1 text-[11.5px] text-muted-foreground">{alert.severity_raw} · {alert.alert_type} · Current status: {alert.is_quarantined ? 'Quarantined' : 'Not quarantined'}</p>
                </div>
                <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground/80">{formatDateTime(alert.timestamp)}</span>
              </li>;
            })}
          </ul>
        )}
        {!loading && alerts.length >= 50 && <p className="border-t border-border px-4 py-3 text-[10px] text-muted-foreground">The API returns only the 50 most recent alerts; no history pagination endpoint is available.</p>}
      </section>
      {isAdmin && (
        <>
          <ConfirmDialog
            open={purgeOpen}
            title="Purge detection logs"
            description="Permanently delete every detection record that is not quarantined. This cannot be undone."
            count={purgePreview ? purgePreview.deletable : null}
            countError={purgePreviewError}
            countNote={purgePreview?.kept ? `${plural(purgePreview.kept, 'quarantined record')} will be kept so their devices can still be released.` : ''}
            details={[
              'Includes records not shown on this page (the list only loads the 50 most recent).',
              'Deleted records also disappear from Alerts, Overview and Reports.',
            ]}
            keyword="PURGE"
            confirmLabel={purgePreview ? `Purge ${plural(purgePreview.deletable, 'record')}` : 'Purge records'}
            busyLabel="Purging…"
            busy={purging}
            error={purgeError}
            onConfirm={handlePurge}
            onClose={() => setPurgeOpen(false)}
          />
          <ConfirmDialog
            open={deleteOpen}
            title="Delete selected records"
            description="Permanently delete the selected detection records. This cannot be undone."
            count={selected.size}
            details={['Deleted records also disappear from Alerts, Overview and Reports.']}
            confirmLabel={`Delete ${plural(selected.size, 'record')}`}
            busyLabel="Deleting…"
            busy={deleting}
            error={deleteError}
            onConfirm={handleDeleteSelected}
            onClose={() => setDeleteOpen(false)}
          />
        </>
      )}
    </div>
  );
}
