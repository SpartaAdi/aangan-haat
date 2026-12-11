import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Button — DESIGN.md §3. Primary buttons: 52px high, full width, sentence case.
 * Every variant shrinks to 0.97 on press (.pressable, transform only, 120ms).
 */
export const buttonVariants = cva(
  "pressable inline-flex select-none items-center justify-center gap-2 rounded-card text-center font-semibold leading-tight disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white shadow-card hover:bg-brand-press active:bg-brand-press",
        secondary: "border-[1.5px] border-brand bg-surface text-brand hover:bg-brand-tint active:bg-brand-tint",
        ghost: "bg-transparent text-brand underline-offset-4 hover:underline",
        whatsapp: "bg-whatsapp text-white shadow-card active:brightness-95",
        danger: "bg-danger text-white shadow-card active:brightness-95",
        // A quiet way out that can't be undone (e.g. Delete this draft): outlined in danger, no fill.
        dangerOutline: "border-[1.5px] border-danger bg-surface text-danger active:brightness-95",
      },
      size: {
        lg: "min-h-[52px] w-full px-5 py-3 text-body",
        md: "min-h-11 px-4 py-2 text-body",
      },
    },
    defaultVariants: { variant: "primary", size: "lg" },
  },
);

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child element (e.g. a link) with button styles. */
    asChild?: boolean;
  };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      data-size={size ?? "lg"}
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
