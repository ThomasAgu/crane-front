'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { Ref } from 'react';
import { Validator } from '@/lib/validators/ValidatorInterface';
import { requiredValidator } from '@/lib/validators/RequiredValidator';
import Field from './Field';
import styles from './InputText.module.css';

interface InputTextProps {
  label: string;
  type: string;
  placeholder?: string;
  value: string;
  setValue: (value: string) => void;
  imagesrc?: string;
  hint?: string;
  /** Error que detectó el formulario; el de los validadores tiene prioridad. */
  error?: string | null;
  liveValidators?: Validator[];
  submitValidators?: Validator[];
  showErrors?: boolean;
  setShowError?: (show: boolean) => void;
  onValidityChange?: (isValid: boolean) => void;
  disabled?: boolean;
  autoComplete?: string;
  inputRef?: Ref<HTMLInputElement>;
  inputId?: string;
}

const NONE: Validator[] = [];

export default function InputText({
  label,
  type,
  placeholder,
  value,
  setValue,
  imagesrc,
  hint,
  error: formError,
  liveValidators = NONE,
  submitValidators = NONE,
  showErrors = false,
  setShowError,
  onValidityChange,
  disabled = false,
  autoComplete,
  inputRef,
  inputId,
}: InputTextProps) {
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setValue(nextValue);
    if (liveValidators.every((validator) => validator.isValid(nextValue))) setShowError?.(false);
  };

  useEffect(() => {
    const invalid = [...liveValidators, ...submitValidators].find((validator) => !validator.isValid(value));
    setError(invalid && (showErrors || liveValidators.includes(invalid)) ? invalid.message : null);
    onValidityChange?.(!invalid);
  }, [value, showErrors, liveValidators, submitValidators, onValidityChange]);

  return (
    <Field
      label={label}
      id={inputId}
      hint={hint}
      error={error ?? formError}
      required={[...liveValidators, ...submitValidators].includes(requiredValidator)}
    >
      {({ className, ...control }) => (
        <div className={styles.inputWrapper}>
          {imagesrc && <Image src={imagesrc} alt="" width={24} height={24} className={styles.inputIcon} />}
          <input
            {...control}
            data-editor-field={inputId}
            ref={inputRef}
            type={type}
            disabled={disabled}
            placeholder={placeholder}
            autoComplete={autoComplete}
            className={imagesrc ? `${className} ${styles.inputWithIcon}` : className}
            value={value}
            onChange={handleChange}
          />
        </div>
      )}
    </Field>
  );
}
