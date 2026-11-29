import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldAlert, TriangleAlert, ShieldCheck, ArrowUpRight,
  MonitorSmartphone, RefreshCw, Loader2,
} from 'lucide-react';
import { fetchAlerts, fetchDashboardSummary } from '@/api/alerts';
import StatCard from '@/components/StatCard';
import SeverityDonut from '@/components/SeverityDonut';
import TrendChart from '@/components/TrendChart';
import AlertTable from '@/components/AlertTable';
import { formatNumber, formatRelative, SEVERITIES } from '@/lib/format';
import { buildTrendSeries } from '@/lib/trend';
import { useLiveAlerts } from '@/lib/live-updates';

export default function Dashboard() {
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [severity, setSeverity] = useState(null);
  const [range, setRange] = useState('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);
  const { version } = useLiveAlerts();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, aggregateResult] = await Promise.all([
        fetchAlerts(),
        fetchDashboardSummary()
          .then((aggregate) => ({ aggregate }))
          .catch((summaryError) => ({ summaryError })),
      ]);
      setAlerts(rows);
      setSummary(aggregateResult.aggregate?.stats ?? null);
      setError(aggregateResult.summaryError
        ? `Could not load aggregate statistics: ${aggregateResult.summaryError.message}. Metrics are based on up to the 50 most recent alerts.`
        : '');
    } catch (loadError) {
      setError(loadError.message || 'Could not load data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, nonce, version]);

  const severityRows = useMemo(() => SEVERITIES.map((item) => ({
    severity: item.value,
    count: alerts.filter((alert) => alert.severity === item.value).length,
  })), [alerts]);
  const recent = alerts.filter((alert) => !severity || alert.severity === severity).slice(0, 8);
  // Ưu tiên số liệu server tính trên toàn bộ database; chỉ dùng 50 alert gần nhất khi không tải được thống kê
  const fallbackDevices = (list) => new Set(list.map((alert) => alert.agent_id || alert.agent_name || alert.device_ip || alert.device_mac).filter(Boolean)).size;
  const uniqueDevices = Number(summary?.devices ?? fallbackDevices(alerts));
  const quarantinedDevices = Number(summary?.quarantined_devices ?? fallbackDevices(alerts.filter((alert) => alert.is_quarantined)));
  const total = Number(summary?.total ?? alerts.length);
  const warningCount = Number(summary ? Number(summary.high || 0) + Number(summary.medium || 0) : alerts.filter((alert) => ['high', 'medium'].includes(alert.severity)).length);
  const series = useMemo(() => buildTrendSeries(alerts, range), [alerts, range]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground/70">NGuard · Overview</p>
          <h1 className="mt-2 font-display text-[26px] leading-tight tracking-tight sm:text-[30px]">System Overview</h1>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            {alerts[0]?.timestamp ? `Latest alert ${formatRelative(alerts[0].timestamp)}` : 'No alerts received from agents'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setNonce((value) => value + 1)} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-[12px] text-muted-foreground hover:text-foreground">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
          </button>
          <Link to="/alerts" className="inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2 text-[12px] hover:border-primary/40 hover:text-primary">View all alerts <ArrowUpRight className="h-3.5 w-3.5" /></Link>
        </div>
      </div>
      {error && <p role="alert" className="rounded-md border border-[#F2555A]/30 bg-[#F2555A]/10 px-4 py-3 text-[12px] text-[#F2555A]">{error}</p>}

      {/* Một lưới 12 cột cho mọi thẻ: gap-4, các thẻ cùng hàng cao bằng nhau (items-stretch).
          Hàng KPI 3-3-3-3; hàng 2 và hàng 3 cùng chia 8 | 4 để viền dọc thẳng hàng.
          Icon Total Alerts dùng xám trung tính (#94A3B8 = slate-400). */}
      <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <StatCard className="lg:col-span-6 xl:col-span-3" label="Total Alerts" value={formatNumber(total)} hint={summary ? 'All-time records' : 'Last 50 alerts'} icon={ShieldAlert} accent="#94A3B8" />
        <StatCard className="lg:col-span-6 xl:col-span-3" label="Quarantined Devices" value={formatNumber(quarantinedDevices)} hint="Cisco ISE ANC active" icon={ShieldCheck} accent="#5B9DFF" />
        <StatCard className="lg:col-span-6 xl:col-span-3" label="Warnings" value={formatNumber(warningCount)} hint="High & medium severity" icon={TriangleAlert} accent="#E3B341" />
        <StatCard className="lg:col-span-6 xl:col-span-3" label="Observed Agents" value={formatNumber(uniqueDevices)} hint={summary ? 'Devices seen in all alerts' : 'Devices in the 50 most recent alerts'} icon={MonitorSmartphone} accent="#F08A3C" />

        <section className="flex flex-col rounded-md border border-border bg-card p-4 sm:col-span-2 lg:col-span-8">
          <h2 className="mb-3 font-display text-[14px]">Alert Trends</h2>
          <TrendChart className="flex-1" series={series} range={range} onRangeChange={setRange} />
        </section>
        <section className="rounded-md border border-border bg-card p-4 sm:col-span-2 lg:col-span-4">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-display text-[14px]">By Severity</h2>
            {severity && <button type="button" onClick={() => setSeverity(null)} className="text-[11px] text-muted-foreground hover:text-foreground">Clear selection</button>}
          </div>
          <p className="mb-3 text-[11px] text-muted-foreground">Last 50 alerts</p>
          <SeverityDonut data={severityRows} active={severity} onSelect={(value) => setSeverity((current) => current === value ? null : value)} />
        </section>

        <section className="overflow-hidden rounded-md border border-border bg-card sm:col-span-2 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div><h2 className="font-display text-[14px]">Recent Alerts</h2><p className="mt-0.5 text-[11px] text-muted-foreground">{recent.length} records</p></div>
            <Link to={severity ? `/alerts?severity=${severity}` : '/alerts'} className="text-[11px] text-muted-foreground hover:text-primary">Open full list</Link>
          </div>
          <AlertTable alerts={recent} emptyLabel={loading ? 'Loading data…' : 'No alerts found.'} />
        </section>
        <section className="flex flex-col rounded-md border border-border bg-card p-4 sm:col-span-2 lg:col-span-4">
          <div className="flex items-center justify-between"><h2 className="font-display text-[14px]">Observed Devices</h2><MonitorSmartphone className="h-4 w-4 text-muted-foreground" /></div>
          <div className="mt-4 rounded border border-border bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Devices Seen</p>
            <p className="mt-2 font-display text-xl text-primary">{formatNumber(uniqueDevices)}</p>
          </div>
          <div className="mt-auto pt-4">
            <Link to="/agents" className="flex items-center justify-between rounded border border-border bg-white/[0.02] px-3 py-2.5 text-[12px] hover:border-primary/40 hover:text-primary">View devices inferred from alerts <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
