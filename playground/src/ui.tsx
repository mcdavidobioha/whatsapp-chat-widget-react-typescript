import { useId, type ReactNode } from 'react';

interface SegmentedProps<T extends string> {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** A radio group drawn as a segmented control. Keyboard and screen reader behavior come from the native inputs. */
export function Segmented<T extends string>({ legend, value, options, onChange }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="segmented">
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface SwitchProps {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, hint, checked, disabled, onChange }: SwitchProps) {
  const hintId = useId();
  return (
    <div className="switch" data-disabled={disabled || undefined}>
      <label>
        <input type="checkbox" role="switch" checked={checked} disabled={disabled} aria-describedby={hint ? hintId : undefined}
          onChange={(event) => onChange(event.target.checked)} />
        <span className="track" aria-hidden="true"><span className="thumb" /></span>
        <span className="switch-label">{label}</span>
      </label>
      {hint && <div className="hint" id={hintId}>{hint}</div>}
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  hint?: string;
  onChange: (value: string) => void;
}

export function TextField({ label, value, placeholder, disabled, hint, onChange }: TextFieldProps) {
  const hintId = useId();
  return (
    <label className="field text">
      <span className="field-label">{label}</span>
      <input type="text" value={value} placeholder={placeholder} disabled={disabled} spellCheck={false}
        aria-describedby={hint ? hintId : undefined} onChange={(event) => onChange(event.target.value)} />
      {hint && <span className="hint" id={hintId}>{hint}</span>}
    </label>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
