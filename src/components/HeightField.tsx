import { useId } from 'react';
import { Input, Label } from '../ui';
import {
  formatHeight,
  heightLabel,
  readHeight,
  switchHeightUnit,
  type HeightDraft,
} from '@sudobility/characterbuilder_types';

export function HeightField({
  kind,
  draft,
  onChange,
  required = false,
}: {
  kind: string;
  draft: HeightDraft;
  onChange: (value: HeightDraft) => void;
  required?: boolean;
}) {
  const metric = draft.unit === 'cm';
  const height = readHeight(draft);
  const invalid = !!draft.text.trim() && !height;
  const label = heightLabel(kind) + (required ? ' (required)' : '');
  const hint = metric
    ? 'Enter whole centimetres.'
    : 'Enter total inches in 0.25 increments.';
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          className="h-9 min-w-0 max-w-36"
          value={draft.text}
          inputMode={metric ? 'numeric' : 'decimal'}
          placeholder="Not set"
          aria-invalid={invalid}
          aria-describedby={id + '-hint'}
          required={required}
          onChange={(e) => onChange({ unit: draft.unit, text: e.target.value })}
        />
        <select
          aria-label="Height unit"
          className="h-9 rounded-md border border-theme-border bg-theme-bg-primary px-2"
          value={draft.unit}
          onChange={() => onChange(switchHeightUnit(draft))}
        >
          <option value="cm">cm</option>
          <option value="in">inches</option>
        </select>
      </div>
      <span
        id={id + '-hint'}
        className={
          invalid ? 'text-sm text-red-500' : 'text-sm text-theme-text-secondary'
        }
      >
        {invalid
          ? 'Enter a positive height. ' + hint
          : !metric && height
            ? formatHeight(height)
            : hint}
      </span>
    </div>
  );
}
