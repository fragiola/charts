// From Pivot Table (fragiola/pivot-table, examples/shared/src/meta-types.ts), same author and licence (itself from
// Query Builder's and Calendar's).
// The shape of an example's metadata (src/meta/<slug>.ts). Site-internal: examples never import
// this from their code, only their metadata does. The fields map onto an entry of the site
// export's manifest.json (scripts/manifest.ts).
//
// The gallery groups examples by category: what they show. The site export contract calls a
// category a `level`: `examples.json` lists CATEGORIES as its `levels`, and each manifest entry's
// `level` is its category's id (scripts/manifest.ts, site/export.ts).

/** The gallery's groups, in the order the sidebar lists them. */
export const CATEGORIES = [
    "basics",
    "styling",
    "interaction",
    "data",
    "accessibility",
    "model-api",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_TITLES: Record<Category, string> = {
    basics: "Basics",
    styling: "Styling recipes",
    interaction: "Interaction",
    data: "Data and renderers",
    accessibility: "Accessibility",
    "model-api": "Model API",
};

export interface ExampleMeta {
    /** the example's name in the sidebar and the page title */
    title: string;
    /** one or two sentences: what it shows */
    description: string;
    /** what it shows: its group in the gallery */
    category: Category;
    /** position inside its category, ascending */
    order: number;
    /** the APIs and techniques it shows, as short tags */
    features: string[];
    /** the docs page it belongs to, e.g. "/docs/getting-started/first-chart" */
    docs?: string;
    /**
     * How the site sizes its frame. `"fill"`: the example fills a frame of `height`. `"flow"` (the default here): the frame grows with the content, `height`
     * is its floor.
     */
    layout?: ExampleLayout;
    /** the frame height in pixels (default: {@link DEFAULT_HEIGHT} for its category) */
    height?: number;
}

export const LAYOUTS = ["fill", "flow"] as const;

export type ExampleLayout = (typeof LAYOUTS)[number];

/** The frame height of an example that names none. */
export const DEFAULT_HEIGHT: Record<Category, number> = {
    basics: 460,
    styling: 460,
    interaction: 480,
    data: 520,
    accessibility: 560,
    "model-api": 520,
};
