import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils/cn";
import { Input, Label } from "@/components/ui/input";

type ControlProps = {
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Shows a quiet "(opsional)" marker next to the label. */
  optional?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  // Wire the single child control to its hint/error text so assistive tech
  // announces it, and flag it invalid so ActionForm can focus it on error.
  const control = children ?? <Input id={id} name={id} />;
  const enhanced =
    Children.count(control) === 1 && isValidElement(control)
      ? cloneElement(control as ReactElement<ControlProps>, {
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
        })
      : control;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {optional ? (
          <span className="ml-1 font-normal text-muted">(opsional)</span>
        ) : null}
      </Label>
      {enhanced}
      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
