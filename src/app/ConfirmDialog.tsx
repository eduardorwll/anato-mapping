import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import type { ConfirmDialogOptions } from "./hooks/useConfirmDialog";

interface ConfirmDialogProps {
  dialog: ConfirmDialogOptions | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  dialog,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [dialog, onCancel]);

  if (!dialog) return null;

  const isDestructive = dialog.destructive ?? true;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      data-testid="confirm-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Fechar confirmação ao clicar fora"
        onClick={onCancel}
        className="fixed inset-0 cursor-default border-0 p-0"
        style={{ backgroundColor: "rgb(0 0 0 / 0.56)" }}
      />
      <div
        className="animate-popover-down relative z-10 w-full max-w-md space-y-4 rounded-2xl p-5 text-sm hud-surface"
        style={{ color: "var(--color-foreground)" }}
      >
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: isDestructive
                ? "var(--color-destructive-soft)"
                : "var(--color-interest-soft)",
              color: isDestructive
                ? "var(--color-destructive)"
                : "var(--color-interest)",
            }}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="text-base font-semibold leading-snug"
            >
              {dialog.title}
            </h2>
            <p
              id="confirm-dialog-message"
              className="mt-1.5 text-sm leading-relaxed"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              {dialog.message}
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="btn-tactile cursor-pointer rounded-lg px-4 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-muted)",
              color: "var(--color-foreground)",
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn-tactile cursor-pointer rounded-lg px-4 py-2 text-sm font-medium"
            style={{
              backgroundColor: isDestructive
                ? "var(--color-destructive)"
                : "var(--color-interest)",
              color: "var(--color-interest-foreground)",
            }}
          >
            {dialog.confirmLabel ?? "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}
