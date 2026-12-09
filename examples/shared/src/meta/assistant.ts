import type { ExampleMeta } from "../meta-types";

export default {
    title: "An assistant driving the chart",
    description:
        "A scripted assistant, with no network and no key, that drives the chart by tool calls: untrusted JSON through dispatch, refusals that come back as data and get corrected, and a middleware as the permission boundary.",
    category: "model-api",
    order: 3,
    features: [
        "model.dispatch",
        'model.get("commands")',
        "middleware",
        "veto",
        "batch",
        "CommandError",
        "meta",
    ],
    docs: "/docs/guides/ai-and-automation",
} satisfies ExampleMeta;
