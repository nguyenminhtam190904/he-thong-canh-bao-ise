import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { formatNumber } from '@/lib/format';

// Hộp thoại xác nhận cho thao tác xóa không hoàn tác được.
// Dùng <dialog> gốc + showModal() giống trang Devices: nền phía sau bị khóa, focus nằm trong hộp thoại,
// Esc hoặc bấm ra ngoài để đóng (trừ khi đang xóa).
// Nếu truyền `keyword`, người dùng phải gõ đúng từ khóa (phân biệt hoa thường) thì nút xác nhận mới bật.
export default function ConfirmDialog({
  open,
  title,
  description,
  count, // số bản ghi sẽ bị xóa; null khi đang đếm
  countError,
  countNote,
  details = [],
  keyword,
  confirmLabel,
  busyLabel,
  busy = false,
  error,
  onConfirm,
  onClose,
}) {
  const id = useId();
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const cancelRef = useRef(null);
  const pointerDownOnBackdrop = useRef(false);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setTyped('');
      dialog.showModal();
      // Mặc định đặt focus vào ô nhập từ khóa, hoặc nút Cancel (an toàn hơn nút xóa)
      (keyword ? inputRef.current : cancelRef.current)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, keyword]);

  const keywordMatches = !keyword || typed.trim() === keyword;
  const canConfirm = !busy && typeof count === 'number' && count > 0 && keywordMatches;

  function requestClose() {
    if (!busy) onClose();
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (canConfirm) onConfirm();
  }

  const confirmStateClass = busy
    ? 'cursor-wait bg-red-600 text-white'
    : canConfirm
      ? 'bg-red-600 text-white hover:bg-red-500'
      : 'cursor-not-allowed bg-red-600/20 text-red-200/40';

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      aria-busy={busy || undefined}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClose={() => {
        // Trình duyệt vẫn có thể tự đóng hộp thoại (vd. bấm Esc hai lần liên tiếp).
        // Khi đang xóa thì mở lại để người dùng thấy kết quả; còn lại thì đồng bộ state.
        if (!open) return;
        if (busy) dialogRef.current?.showModal();
        else onClose();
      }}
      onPointerDown={(event) => {
        pointerDownOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Chỉ đóng khi cả lúc nhấn và lúc thả chuột đều nằm trên nền tối bên ngoài
        if (pointerDownOnBackdrop.current && event.target === event.currentTarget) requestClose();
        pointerDownOnBackdrop.current = false;
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-slate-700/80 bg-[#11161D] p-0 text-slate-200 shadow-2xl shadow-black/60 backdrop:bg-black/70 backdrop:backdrop-blur-sm animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-red-500/10 text-red-400 ring-1 ring-inset ring-red-500/25">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id={`${id}-title`} className="font-display text-[17px] font-semibold leading-tight text-slate-100">{title}</h2>
            <p id={`${id}-description`} className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">{description}</p>
          </div>
        </div>

        {/* Khung số lượng gọn: nhãn bên trái, con số (font-mono) bên phải trên cùng một hàng */}
        <div className="mt-5 rounded-md border border-red-500/20 bg-red-950/20 px-4 py-2.5" aria-live="polite">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-red-300/70">Records to delete</p>
            {typeof count === 'number' ? (
              <p className="font-mono text-[20px] font-medium leading-none tabular-nums text-red-400">{formatNumber(count)}</p>
            ) : countError ? (
              <p className="font-mono text-[20px] font-medium leading-none text-red-400/50" aria-hidden="true">—</p>
            ) : (
              <p className="flex items-center gap-1.5 text-[11.5px] text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Counting…</p>
            )}
          </div>
          {typeof count !== 'number' && countError && <p role="alert" className="mt-1.5 text-[11.5px] text-red-400">{countError}</p>}
          {count === 0 && <p className="mt-1.5 text-[11.5px] text-slate-400">Nothing to delete.</p>}
          {countNote && <p className="mt-1.5 text-[11.5px] text-slate-400">{countNote}</p>}
        </div>

        {/* Câu giải thích: không dấu đầu dòng, căn trái thẳng mép khung phía trên */}
        {details.length > 0 && (
          <div className="mt-3 space-y-1">
            {details.map((detail) => (
              <p key={detail} className="text-[12px] leading-relaxed text-slate-400">{detail}</p>
            ))}
          </div>
        )}

        {keyword && (
          <div className="mt-5">
            <label htmlFor={`${id}-keyword`} className="block text-[12px] text-slate-300">
              Type <kbd className="rounded border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-red-300">{keyword}</kbd> to confirm
            </label>
            <input
              id={`${id}-keyword`}
              ref={inputRef}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-describedby={`${id}-keyword-hint`}
              className={`mt-2 h-10 w-full rounded-md border bg-[#0B0F15] px-3 font-mono text-[13px] tracking-[0.18em] text-slate-100 transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 ${
                typed && keywordMatches
                  ? 'border-red-500/70 focus:ring-red-500/30'
                  : 'border-slate-700 focus:border-slate-500 focus:ring-slate-500/30'
              }`}
            />
            <p id={`${id}-keyword-hint`} className="mt-1.5 text-[11px] text-slate-500">The keyword is case-sensitive.</p>
          </div>
        )}

        {error && <p role="alert" className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">{error}</p>}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={requestClose}
            disabled={busy}
            className="inline-flex h-9 items-center justify-center rounded-md border border-slate-700 bg-[#141923] px-4 text-[12px] text-slate-300 transition-colors enabled:hover:border-slate-500 enabled:hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canConfirm}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-4 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#11161D] ${confirmStateClass}`}
          >
            {busy
              ? <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {busyLabel}</>
              : <><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {confirmLabel}</>}
          </button>
        </div>
        <p role="status" className="sr-only">{busy ? busyLabel : ''}</p>
      </form>
    </dialog>,
    document.body
  );
}
