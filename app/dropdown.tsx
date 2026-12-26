"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { playUiSound } from "./ui-sound";
import "./dropdown.css";

type DropdownProps<T extends string> = {
  label: string;
  value?: T;
  caption?: string;
  disabled?: boolean;
  placeholder?: string;
  options: readonly { value: T; label: string; icon?: LucideIcon; description?: string }[];
  onChange: (value: T) => void;
};

export function Dropdown<T extends string>({ label, value, caption, disabled, placeholder, options, onChange }: DropdownProps<T>) {
  const id = useId();
  const selected = options.find(option => option.value === value);
  const SelectedIcon = selected?.icon;
  return (
    <Select.Root onOpenChange={open => { if (open) playUiSound(); }} value={value ?? ""} onValueChange={next => {
      const option = options.find(item => item.value === next);
      if (option) {
        playUiSound("select");
        onChange(option.value);
      }
    }}>
      <Select.Trigger className="arcade-select" data-captioned={caption ? "" : undefined} data-sound="manual" aria-label={label} disabled={disabled || !options.length}>
        {caption && SelectedIcon && <span className="arcade-level-icon" aria-hidden="true"><SelectedIcon size={18} /></span>}
        {caption ? <span className="arcade-select-label">
          <span className="arcade-select-caption" aria-hidden="true">{caption}</span>
          <Select.Value placeholder={placeholder}>{selected?.label}</Select.Value>
        </span> : <Select.Value placeholder={placeholder} />}
        <Select.Icon asChild><ChevronDown size={17} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="arcade-menu" data-captioned={caption ? "" : undefined} position="popper" sideOffset={8} collisionPadding={10} align={caption ? "center" : "start"}>
          <Select.ScrollUpButton><ChevronUp size={16} /></Select.ScrollUpButton>
          <Select.Viewport>
            {options.map(({ value, label, icon: Icon, description }, index) => (
              <Select.Item key={value} value={value} textValue={label} className="arcade-option"
                aria-describedby={description ? `${id}-${index}` : undefined}>
                {caption && Icon && <span className="arcade-level-icon" aria-hidden="true"><Icon size={18} /></span>}
                <Select.ItemText>
                  <span className="arcade-choice">{!caption && Icon && <Icon size={17} aria-hidden="true" />}{label}</span>
                </Select.ItemText>
                {description && <span className="arcade-option-description" id={`${id}-${index}`}>{description}</span>}
                <Select.ItemIndicator className="arcade-option-indicator"><Check size={16} strokeWidth={3} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton><ChevronDown size={16} /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
