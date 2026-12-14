import { useCallback, useEffect, useRef, useState } from "react";

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}

export type ConfirmFn = (options: ConfirmDialogOptions) => Promise<boolean>;

export function useConfirmDialog() {
  const [dialogState, setDialogState] = useState<ConfirmDialogOptions | null>(
    null,
  );
  const resolverRef = useRef<((confirmed: boolean) => void) | null>(null);

  useEffect(() => {
    return () => {
      resolverRef.current?.(false);
      resolverRef.current = null;
    };
  }, []);

  const confirm: ConfirmFn = useCallback((options) => {
    resolverRef.current?.(false);
    setDialogState(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleConfirm = useCallback(() => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialogState(null);
    resolve?.(true);
  }, []);

  const handleCancel = useCallback(() => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialogState(null);
    resolve?.(false);
  }, []);

  return { dialogState, confirm, handleConfirm, handleCancel };
}
