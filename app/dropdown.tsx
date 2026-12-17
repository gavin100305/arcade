"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { playUiSound } from "./ui-sound";
import "./dropdown.css";

type DropdownProps<T extends string> = {
  label: string;
  value?: T;
  placeholder?: string;
  options: readonly { value: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
};

export function Dropdown<T extends string>({ label, value, placeholder, options, onChange }: DropdownProps<T>) {
  return (
    <Select.Root onOpenChange={open => { if (open) playUiSound(); }} value={value ?? ""} onValueChange={next => {
      const option = options.find(item => item.value === next);
      if (option) {
        playUiSound("select");
        onChange(option.value);
      }
    }}>
      <Select.Trigger className="arcade-select" data-sound="manual" aria-label={label} disabled={!options.length}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon asChild><ChevronDown size={17} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="arcade-menu" position="popper" sideOffset={6} collisionPadding={10} align="start">
          <Select.ScrollUpButton><ChevronUp size={16} /></Select.ScrollUpButton>
          <Select.Viewport>
            {options.map(({ value, label, icon: Icon }) => (
              <Select.Item key={value} value={value} textValue={label} className="arcade-option">
                <Select.ItemText>
                  <span className="arcade-choice">{Icon && <Icon size={17} />}{label}</span>
                </Select.ItemText>
                <Select.ItemIndicator><Check size={16} strokeWidth={3} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton><ChevronDown size={16} /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
