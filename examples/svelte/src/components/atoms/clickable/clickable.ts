// The clickable's variants (index.ts says what it is).

import { tv, type VariantProps } from "tailwind-variants";
import { foundation } from "#/components/families/foundation";

export const clickable = tv({
    base: [
        foundation.focus(),
        `
        inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control
        text-sm font-medium transition-colors duration-150
        [&_svg:not([class*='size-'])]:size-icon
    `,
    ],
    variants: {
        variant: {
            solid: "bg-palette-base text-palette-contrast hover:bg-palette-base-hover",
            ghost: ["bg-transparent text-palette-accent", foundation.hover()],
            outline: [foundation.box(), foundation.hover()],
            icon: ["bg-transparent text-palette-accent", foundation.hover()],
        },
        size: {
            xs: "h-4 px-2",
            sm: "h-8 px-3",
            md: "h-control px-4",
        },
        shape: {
            auto: "",
            square: "px-0 aspect-square",
        },
        disabled: {
            true: "pointer-events-none opacity-50 **:pointer-events-none",
        },
    },
    defaultVariants: {
        variant: "solid",
        size: "md",
        shape: "auto",
    },
});

export type ClickableVariants = VariantProps<typeof clickable>;
