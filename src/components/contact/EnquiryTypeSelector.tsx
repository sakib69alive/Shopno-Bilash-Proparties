"use client";

import { Select } from "@/components/ui/Select";
import { contactPaths } from "@/content/contact";

export interface EnquiryTypeSelectorProps {
  selected: string;
  onSelect: (value: string) => void;
  preSelected: boolean;
}

export function EnquiryTypeSelector({ selected, onSelect, preSelected }: EnquiryTypeSelectorProps) {
  return (
    <div className="mb-6">
      <Select
        label="What can we help with?"
        aria-label="Select the reason you’re reaching out"
        options={contactPaths}
        value={selected}
        onChange={(event) => onSelect(event.target.value)}
        helperText={contactPaths.find((path) => path.value === selected)?.description}
      />
      {preSelected && (
        <p className="text-body-sm text-fg-muted mt-2">
          We&rsquo;ve pre-selected one based on where you came from - change it any time.
        </p>
      )}
    </div>
  );
}
