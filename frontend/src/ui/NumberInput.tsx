"use client";

import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";

export interface NumberInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "value" | "onChange" | "type" | "pattern" | "inputMode"
  > {
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  hint?: string;
  error?: string;
  suffix?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
}

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(
  {
    value,
    onValueChange,
    label,
    hint,
    error,
    suffix,
    min,
    max,
    step,
    id,
    className,
    "aria-describedby": ariaDescribedBy,
    "aria-invalid": ariaInvalid,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy =
    [ariaDescribedBy, hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="ui-field">
      {label ? (
        <label className="ui-field__label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <div className="ui-number-input">
        <input
          ref={ref}
          id={inputId}
          type="text"
          inputMode="decimal"
          pattern="-?[0-9]*[.]?[0-9]*"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          min={min}
          max={max}
          step={step}
          className={["ui-number-input__control", className].filter(Boolean).join(" ")}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
          {...props}
        />
        {suffix ? <span className="ui-number-input__suffix">{suffix}</span> : null}
      </div>
      {hint ? (
        <p className="ui-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="ui-field__error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
});

export default NumberInput;
