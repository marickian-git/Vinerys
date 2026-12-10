'use client';

import { useState } from 'react';
import Button, { type ButtonProps } from './Button';

// Acțiune ireversibilă cu confirmare la al doilea tap (ARCH-002), în locul dialogului nativ window.confirm:
// prima apăsare schimbă butonul în întrebare („Ștergi …?”), a doua execută; ieșirea din focus anulează.
// Același tipar ca „Deschide sticla” și regenerarea linkului de partajare.
export interface ConfirmButtonProps extends ButtonProps {
  /** Textul întrebării, afișat după prima apăsare */
  confirmLabel: string;
  onConfirm: () => void;
}

export default function ConfirmButton({ confirmLabel, onConfirm, children, icon, iconOnly, variant = 'ghost', ...props }: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const click = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    onConfirm();
  };
  return (
    <Button
      {...props}
      type="button"
      variant={confirming ? 'secondary' : variant}
      icon={confirming ? undefined : icon}
      iconOnly={confirming ? false : iconOnly}
      // Întrebarea e chiar textul butonului, deci numele accesibil vine din ea
      aria-label={confirming ? undefined : props['aria-label']}
      onClick={click}
      onBlur={() => setConfirming(false)}
    >
      {confirming ? confirmLabel : children}
    </Button>
  );
}
