import { useState, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '../common/Button';
import { TextAreaField } from '../forms/Field';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  icon?: ReactNode;
  iconTone?: 'danger' | 'primary' | 'success';
  /** Ask for a reason (e.g. reject requests). */
  reasonLabel?: string;
  reasonPlaceholder?: string;
  children?: ReactNode;
}

/**
 * Generic confirmation / reason dialog.
 * Not a Figma frame — built in code from the "Approve deletion" modal (A08c) styling
 * for flows the design references but does not draw (reject reasons, block user, …).
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  confirmVariant = 'danger',
  icon = '!',
  iconTone = 'danger',
  reasonLabel,
  reasonPlaceholder,
  children,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const close = () => {
    setReason('');
    setError(undefined);
    onClose();
  };

  const submit = async () => {
    if (reasonLabel && reason.trim().length < 5) {
      setError('Please write a short reason (at least 5 characters).');
      return;
    }
    setBusy(true);
    try {
      await onConfirm(reason.trim());
      setReason('');
      setError(undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      icon={icon}
      iconTone={iconTone}
      title={title}
      description={description}
      fillFooter
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant={confirmVariant} loading={busy} onClick={submit}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {reasonLabel && (
        <TextAreaField
          label={reasonLabel}
          value={reason}
          onChange={(v) => {
            setReason(v);
            if (error) setError(undefined);
          }}
          placeholder={reasonPlaceholder}
          error={error}
          rows={3}
        />
      )}
    </Modal>
  );
}
