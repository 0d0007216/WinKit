import type { MouseEvent } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  busy?: boolean;
  id?: string;
  title?: string;
}

/** Fluent-style ToggleSwitch with role="switch" semantics. */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  busy = false,
  id,
  title,
}: SwitchProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (disabled || busy) return;
    onChange(!checked);
  };

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      aria-busy={busy || undefined}
      className="switch"
      disabled={disabled || busy}
      data-busy={busy ? 'true' : undefined}
      onClick={handleClick}
    />
  );
}
