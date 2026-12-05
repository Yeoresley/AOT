import { ReactNode } from 'react';
import { Icon } from './Icon';
import { Modal } from './Modal';

export function ConfirmModal({ open, title, description, confirmLabel = 'Confirmar', onClose, onConfirm, busy, children }: { open: boolean; title: string; description: string; confirmLabel?: string; onClose: () => void; onConfirm: () => void; busy?: boolean; children?: ReactNode }) {
  return <Modal open={open} title={title} description={description} onClose={onClose}><div className="space-y-4"><div className="flex gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-blue-900"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-blue-700"><Icon name="wrench" size={21} /></span><div className="text-sm">{children}</div></div><div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancelar</button><button type="button" disabled={busy} className="button-primary" onClick={onConfirm}>{busy ? 'Procesando…' : confirmLabel}</button></div></div></Modal>;
}
