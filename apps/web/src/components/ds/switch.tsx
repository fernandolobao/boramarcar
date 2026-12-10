'use client';

import type { SwitchProps } from '@boramarcar/ui';
import { useId } from 'react';
import { Switch as AriaSwitch } from 'react-aria-components';

/**
 * Interruptor do design system (React Aria): para configurações com efeito imediato. Para algo que
 * só vale ao salvar um formulário, use `Checkbox`.
 */
export function Switch({ label, checked, onChange, description, disabled }: SwitchProps) {
  const hintId = useId();
  return (
    <div>
      <AriaSwitch
        isSelected={checked}
        onChange={onChange}
        isDisabled={disabled}
        aria-describedby={description ? hintId : undefined}
        className="group flex min-h-10 cursor-pointer items-center justify-between gap-3 font-medium data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60"
      >
        <span>{label}</span>
        {/* Trilho cheio (desligado: cor das bordas fortes, ≥ 3:1; ligado: a cor primária) e o
            botão claro que corre de um lado ao outro: o estado aparece pela posição e pela cor. */}
        <span
          aria-hidden="true"
          className="flex h-6 w-11 shrink-0 items-center rounded-full bg-line-strong p-0.5 transition-colors motion-reduce:transition-none group-data-[selected]:bg-primary group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-focus"
        >
          <span className="size-5 rounded-full bg-surface shadow-sm transition-transform motion-reduce:transition-none group-data-[selected]:translate-x-5" />
        </span>
      </AriaSwitch>
      {description && (
        <p id={hintId} className="muted -mt-1 text-sm">
          {description}
        </p>
      )}
    </div>
  );
}
