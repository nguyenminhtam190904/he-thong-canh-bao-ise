// Gửi cảnh báo mẫu vào hệ thống để DEMO (giả lập Wazuh agent gửi về server).
// API key được đọc từ .env nên không bị lộ trên màn hình khi trình chiếu.
//
// Cách dùng: npm run demo -- <kịch bản> [MAC]
//   low       Đăng nhập thất bại nhiều lần         (level 5  -> LOW, không cách ly)
//   medium    Tệp hệ thống bị thay đổi             (level 7  -> MEDIUM, không cách ly)
//   high      PowerShell chạy script đáng ngờ      (level 10 -> HIGH, tự động cách ly)
//   critical  Phát hiện mã độc Trojan              (level 12 -> CRITICAL, tự động cách ly)
//   nomac     Mã độc trên máy không có địa chỉ MAC (CRITICAL nhưng bỏ qua cách ly)
//   badkey    Gửi bằng API key sai                 (server phải từ chối 401)
// Ví dụ cách ly đúng một máy thật trong lab: npm run demo -- critical AA:BB:CC:DD:EE:FF
const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const SERVER = `http://localhost:${process.env.PORT || 3000}`;
const MAC_PATTERN = /^(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}$|^[0-9a-f]{12}$/i;

const DEVICES = {
  ketoan: { id: '101', name: 'PC-KETOAN-01', ip: '192.168.10.21', mac: '02:00:00:DE:00:21', os: { name: 'Windows 11' } },
  nhansu: { id: '102', name: 'PC-NHANSU-02', ip: '192.168.10.22', mac: '02:00:00:DE:00:22', os: { name: 'Windows 10' } },
  kinhdoanh: { id: '103', name: 'PC-KINHDOANH-03', ip: '192.168.10.23', mac: '02:00:00:DE:00:23', os: { name: 'Windows 11' } },
  kythuat: { id: '105', name: 'PC-KYTHUAT-04', ip: '192.168.10.24', mac: '02:00:00:DE:00:24', os: { name: 'Windows 10' } },
  server:{ id: '104', name: 'SERVER-WEB-01', ip: '192.168.20.10', mac: null, os: { name: 'Ubuntu 22.04' } },
};

const SCENARIOS = {
  low: {
    device: DEVICES.nhansu,
    alert_type: 'AUTH_FAILURE',
    rule: { id: '60122', level: 5, description: 'Multiple Windows logon failures (wrong password)' },
  },
  medium: {
    device: DEVICES.kinhdoanh,
    alert_type: 'FILE_INTEGRITY',
    rule: { id: '550', level: 7, description: 'Integrity checksum changed: system hosts file' },
    syscheck: { path: 'C:\\Windows\\System32\\drivers\\etc\\hosts' },
  },
  high: {
    device: DEVICES.kythuat,
    alert_type: 'MALWARE',
    rule: { id: '92213', level: 10, description: 'PowerShell executed a suspicious script downloaded from the Internet' },
    syscheck: { path: 'C:\\Users\\Public\\update.ps1' },
  },
  critical: {
    device: DEVICES.ketoan,
    alert_type: 'MALWARE',
    rule: { id: '87105', level: 12, description: 'VirusTotal: Trojan detected (45/70 engines)' },
    syscheck: { path: 'C:\\Users\\ketoan\\Downloads\\invoice.exe' },
  },
  nomac: {
    device: DEVICES.server,
    alert_type: 'MALWARE',
    rule: { id: '87105', level: 12, description: 'VirusTotal: web shell detected on web server' },
    syscheck: { path: '/var/www/html/uploads/shell.php' },
  },
};
SCENARIOS.badkey = { ...SCENARIOS.critical, badKey: true };

function buildPayload(scenario, macOverride) {
  const { device } = scenario;
  const mac = macOverride || device.mac;
  const payload = {
    rule: scenario.rule,
    agent: { id: device.id, name: device.name, ip: device.ip, os: device.os },
    alert_type: scenario.alert_type,
    device_ip: device.ip,
  };
  if (mac) payload.device_mac = mac;
  if (scenario.syscheck) {
    payload.syscheck = { ...scenario.syscheck, sha256_after: crypto.randomBytes(32).toString('hex') };
  }
  return payload;
}

async function main() {
  const [name, macArg] = process.argv.slice(2);
  const scenario = SCENARIOS[String(name || '').toLowerCase()];
  if (!scenario) {
    console.log('Cách dùng: npm run demo -- <low|medium|high|critical|nomac|badkey> [MAC]');
    process.exitCode = 1;
    return;
  }
  if (macArg && !MAC_PATTERN.test(macArg)) {
    console.error(`❌ Địa chỉ MAC không hợp lệ: ${macArg}`);
    process.exitCode = 1;
    return;
  }
  if (!process.env.AGENT_API_KEY && !scenario.badKey) {
    console.error('❌ Chưa có AGENT_API_KEY trong .env.');
    process.exitCode = 1;
    return;
  }

  const payload = buildPayload(scenario, macArg);
  const apiKey = scenario.badKey ? 'khoa-sai-de-demo' : process.env.AGENT_API_KEY;
  console.log(`→ ${payload.agent.name} gửi cảnh báo (Wazuh level ${payload.rule.level}): ${payload.rule.description}`);
  console.log(`  IP ${payload.device_ip} · MAC ${payload.device_mac || '(không có)'}${scenario.badKey ? ' · dùng API key SAI' : ''}`);
  if (payload.rule.level >= 10 && !scenario.badKey) {
    console.log('  Đang chờ server xử lý (có thể mất vài giây nếu phải gọi Cisco ISE)...');
  }

  let response;
  try {
    response = await fetch(`${SERVER}/api/wazuh-alert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60000),
    });
  } catch (err) {
    const code = err.cause?.code || err.name;
    console.error(`❌ Không gửi được tới ${SERVER} (${code}). Server đã chạy chưa? (npm start)`);
    process.exitCode = 1;
    return;
  }
  const body = await response.json().catch(() => ({}));

  if (scenario.badKey) {
    if (response.status === 401) {
      console.log('✅ Server TỪ CHỐI đúng như mong đợi: HTTP 401 Unauthorized (API key sai).');
    } else {
      console.error(`❌ Lẽ ra phải bị từ chối nhưng server trả về HTTP ${response.status}.`);
      process.exitCode = 1;
    }
    return;
  }
  if (!response.ok) {
    console.error(`❌ Server trả về HTTP ${response.status}: ${body.error || 'lỗi không xác định'}`);
    process.exitCode = 1;
    return;
  }

  console.log(`✅ Server đã nhận: cảnh báo #${body.alertId}, mức độ ${body.severity}`);
  if (body.quarantineTriggered) {
    console.log('🔒 Cisco ISE đã nhận lệnh CÁCH LY thiết bị.');
  } else if (body.quarantineError) {
    console.log(`⚠️  Không cách ly được: ${body.quarantineError}`);
  } else {
    console.log('ℹ️  Mức độ dưới ngưỡng trong Settings (hoặc đang tắt tự động cách ly) → chỉ ghi nhận, không cách ly.');
  }
}

main();
