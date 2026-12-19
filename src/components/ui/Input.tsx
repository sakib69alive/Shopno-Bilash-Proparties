"use client";

import { useUiLanguage } from "@/components/ui/UiLanguage";
import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

/** Label is always visible — placeholder text is never used as the only label. */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, id, disabled, placeholder, ...props }, ref) => {
    const { t } = useUiLanguage();
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const messageId = error || helperText ? `${inputId}-message` : undefined;

    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-label font-semibold text-fg">
          {t(label)}
        </label>
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={!!error || undefined}
          aria-describedby={messageId}
          className={cn(
            "text-body h-12 rounded-lg border border-[#d6ccb4] bg-[#fffdf8] max-lg:[.public-site_&]:border-border-strong max-lg:[.public-site_&]:bg-surface-raised px-4 shadow-[inset_0_1px_2px_rgba(60,45,20,.05)] hover:border-[#b9ab88] text-fg outline-none transition-colors duration-150",
            "placeholder:text-fg-subtle",
            "focus:border-accent focus:bg-white focus:ring-4 focus:ring-accent/10",
            error && "border-error focus:border-error focus:ring-error-soft",
            disabled &&
              "bg-disabled-bg text-disabled-fg border-border cursor-not-allowed",
            className,
          )}
          placeholder={placeholder && t(placeholder)}
          {...props}
        />
        {(error || helperText) && (
          <p
            id={messageId}
            className={cn(
              "text-body-sm",
              error ? "text-error" : "text-fg-subtle",
            )}
          >
            {t(error || helperText || "")}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = "Input";
