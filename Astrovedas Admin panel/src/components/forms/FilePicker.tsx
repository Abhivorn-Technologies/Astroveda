import { useEffect, useRef, type ReactNode } from 'react';
import { Button, type ButtonVariant } from '../common/Button';

export interface PickedFile {
  name: string;
  size: number;
  type: string;
  url: string;
  file?: File;
}

interface FilePickerProps {
  label: ReactNode;
  accept: string;
  /** Max size in MB. */
  maxMB: number;
  onPick: (file: PickedFile) => void;
  onError: (message: string) => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Opens the browser file dialog and returns a local preview URL.
 * Files stay in the browser; nothing is uploaded (mock only).
 */
export function FilePicker({ label, accept, maxMB, onPick, onError, variant = 'secondary', size = 'md' }: FilePickerProps) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => ref.current?.click()}>
        {label}
      </Button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const okType = accept.split(',').some((a) => {
            const t = a.trim();
            return t.endsWith('/*') ? file.type.startsWith(t.slice(0, -1)) : t.startsWith('.') ? file.name.toLowerCase().endsWith(t) : file.type === t;
          });
          if (!okType) return onError('This file type is not allowed.');
          if (file.size > maxMB * 1024 * 1024) return onError(`The file is larger than ${maxMB} MB.`);
          onPick({ name: file.name, size: file.size, type: file.type, url: URL.createObjectURL(file), file });
        }}
      />
    </>
  );
}

/** Revoke object URLs when a preview is replaced or the page unmounts. */
export function useRevokeOnChange(url: string | undefined) {
  useEffect(() => () => {
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
  }, [url]);
}
