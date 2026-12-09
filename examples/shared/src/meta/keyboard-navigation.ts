import type { ExampleMeta } from "../meta-types";

export default {
    title: "Structured navigation",
    description:
        "The focus as model state with three levels, shown as a path, moved by the keys or by buttons running the same commands, with what a screen reader hears on screen and a keys' help built from the engine's keymap, remapped keys included.",
    category: "accessibility",
    order: 2,
    features: [
        'engine.get("keymap")',
        "keymap",
        "navigation",
        "announce",
        "focus.next",
        "focus.in",
        "focus.out",
        "model.can",
        "Chart.FocusIndicator",
    ],
    docs: "/docs/guides/keyboard",
} satisfies ExampleMeta;
