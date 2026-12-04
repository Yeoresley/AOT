import { Modal } from './Modal';

export interface HelpContent {
  title: string;
  objective: string;
  steps: string[];
  example?: string;
  warning?: string;
}

export function HelpModal({ open, onClose, content }: { open: boolean; onClose: () => void; content: HelpContent }) {
  return <Modal open={open} onClose={onClose} title={`Ayuda · ${content.title}`} description="Guía contextual de Rapitrans OT">
    <div className="space-y-5 text-sm">
      <section><h3 className="font-semibold text-slate-900">Objetivo</h3><p className="mt-1 text-slate-600">{content.objective}</p></section>
      <section><h3 className="font-semibold text-slate-900">Cómo hacerlo</h3><ol className="mt-2 list-decimal space-y-2 pl-5 text-slate-600">{content.steps.map((step) => <li key={step}>{step}</li>)}</ol></section>
      {content.example && <section className="help-example rounded-xl p-3"><h3 className="font-semibold">Ejemplo</h3><p className="mt-1">{content.example}</p></section>}
      {content.warning && <section className="help-warning rounded-xl p-3"><h3 className="font-semibold">Importante</h3><p className="mt-1">{content.warning}</p></section>}
    </div>
  </Modal>;
}
