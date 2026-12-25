import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Switched off: sand with grey words. It can still be read (5.8:1), unlike a faded button. */
export const off = "disabled:border-transparent disabled:bg-line disabled:text-ink-2 aria-disabled:border-transparent aria-disabled:bg-line aria-disabled:text-ink-2";

/**
 * Button — DESIGN.md §3. Primary buttons: 52px high, full width, sentence case.
 * Every variant shrinks to 0.97 on press (.pressable, transform only, 120ms).
 */
export const buttonVariants = cva(
  "pressable inline-flex select-none items-center justify-center gap-2 rounded-card text-center font-bold leading-tight disabled:cursor-not-allowed aria-disabled:cursor-not-allowed [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: `bg-brand text-white hover:bg-brand-press active:bg-brand-press ${off}`,
        secondary: `border-[1.5px] border-line bg-surface text-ink hover:bg-brand-tint active:bg-brand-tint ${off}`,
        // A second action that belongs to the first one: light violet, no edge.
        tint: `bg-brand-tint text-brand ${off}`,
        ghost: "bg-transparent text-brand underline-offset-4 hover:underline disabled:text-ink-2 aria-disabled:text-ink-2",
        whatsapp: `bg-whatsapp text-white active:brightness-95 ${off}`,
        danger: `bg-danger text-white active:brightness-95 ${off}`,
        // A quiet way out that can't be undone (e.g. Delete this draft): red words on a quiet edge.
        dangerOutline: `border-[1.5px] border-line bg-surface text-danger active:brightness-95 ${off}`,
      },
      size: {
        lg: "min-h-[52px] w-full px-5 py-3 text-body",
        md: "min-h-12 px-4 py-2 text-body",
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
