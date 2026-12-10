// From Flow (fragiola/flow, packages/svelte/src/utils/render.ts), same author and licence, for a
// chart's parts (mostly SVG: `g`, `path`, `rect`, `line`), with `dataAttributes` as
// packages/react/src/utils/use-render.ts. How a part builds the props of its element: the
// consumer's attributes merged over the part's own (handlers composed, internal first;
// attachments of both kept), `class` and `style` given as a value or as a function of the state,
// structural style keys that always win over the consumer's, and the `render` snippet that
// replaces the element: it receives `{ props, state, children }` and spreads `props` on its own
// element. Svelte never normalizes a component's props, so React's `className` / `style`
// functions of the state work here too.
import type { Snippet } from "svelte";
import { type Attachment, createAttachmentKey } from "svelte/attachments";
import type {
    ClassValue,
    HTMLAttributes,
    SVGAttributes,
} from "svelte/elements";
import { mergeProps } from "./merge-props.js";

/** A style as a part takes it: a CSS string or a record of properties (camelCase or kebab-case). */
export type StyleValue =
    | string
    | Readonly<Record<string, string | number | null | undefined>>;

/** The structural style a part writes: kebab-case properties (`undefined` removes one). */
export type StyleRecord = Readonly<Record<string, string | number | undefined>>;

/**
 * Props a `render` snippet receives as `props`: spread them onto the element it renders
 * (`<g {...props}>`). They carry the part's attachments (its element's registration, `bind:ref`).
 * An HTML part's are typed for any HTML element (its handlers take an `HTMLElement`), so the
 * snippet may render another tag than the part's own (a tooltip as an `aside`).
 */
export type RenderedProps<E extends Element = Element> = (E extends SVGElement
    ? SVGAttributes<E>
    : HTMLAttributes<HTMLElement>) & {
    [dataAttribute: `data-${string}`]: string | undefined;
};

/** What a part's `render` snippet receives. */
export interface RenderSnippetProps<State, E extends Element = Element> {
    /** what goes on your element (`{...props}`): attributes, handlers, style, the attachments */
    props: RenderedProps<E>;
    /** the part's state */
    state: State;
    /** the part's content: render it inside your element (`{@render children()}`) */
    children: Snippet;
}

/** Replaces the element a part renders (never `asChild`): a snippet of `{ props, state, children }`. */
export type RenderSnippet<State, E extends Element = Element> = Snippet<
    [RenderSnippetProps<State, E>]
>;

/** The props every part accepts on top of its element's own. */
export interface PartProps<State, E extends Element = Element> {
    /** replaces the rendered element (never `asChild`) */
    render?: RenderSnippet<State, E> | undefined;
    /** a class (any of Svelte's forms), or a function of the part's state returning one */
    class?: ClassValue | ((state: State) => ClassValue) | null | undefined;
    /**
     * a style (a CSS string or a record), or a function of the part's state returning one. The
     * part's structural keys (its position, its clip) always win.
     */
    style?: StyleValue | ((state: State) => StyleValue | undefined) | undefined;
    /** the rendered element, once mounted (`bind:ref`) */
    ref?: E | null | undefined;
}

/** An SVG part's props: the element's own, less what the part owns, plus the part contract. */
export type SvgPartProps<
    State,
    E extends SVGElement = SVGElement,
    Owned extends string = never,
> = PartProps<State, E> &
    Omit<SVGAttributes<E>, "class" | "style" | "children" | Owned>;

/** An HTML part's props. */
export type HtmlPartProps<
    State,
    E extends HTMLElement = HTMLElement,
    Owned extends string = never,
> = PartProps<State, E> &
    Omit<HTMLAttributes<E>, "class" | "style" | "children" | Owned>;

type AnyProps = Record<string | symbol, unknown>;

/** `fontSize` → `font-size` (a custom property and a kebab-case name stay). */
function cssName(name: string): string {
    return name.startsWith("--")
        ? name
        : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/**
 * A consumer's style (a CSS string or a record) as one record of kebab-case properties. A record's
 * `undefined` (or `null`) key is kept as `undefined`, so it removes the part's default key, as in
 * React and Vue.
 */
export function styleRecord(
    style: StyleValue | null | undefined,
): Record<string, string | number | undefined> {
    const result: Record<string, string | number | undefined> = {};
    if (typeof style === "string") {
        for (const declaration of style.split(/;(?![^(]*\))/g)) {
            const index = declaration.indexOf(":");
            if (index > 0) {
                result[cssName(declaration.slice(0, index).trim())] =
                    declaration.slice(index + 1).trim();
            }
        }
    } else if (style) {
        for (const [name, value] of Object.entries(style)) {
            result[cssName(name)] = value ?? undefined;
        }
    }
    return result;
}

/** A record of kebab-case properties as a CSS string (`undefined`: nothing). */
export function styleString(
    record: Readonly<Record<string, string | number | undefined>>,
): string | undefined {
    const declarations = Object.entries(record)
        .filter(([, value]) => value !== undefined)
        .map(([name, value]) => `${name}: ${value}`);
    return declarations.length > 0 ? declarations.join("; ") : undefined;
}

/** A length as a style value: a number of pixels, or any CSS length. */
export function px(value: number | string): string {
    return typeof value === "number" ? `${value}px` : value;
}

interface ElementOptions<State> {
    /** the consumer's props: handlers, ARIA, SVG attributes, attachments, … */
    rest: object;
    /** the consumer's `class` (a value or a function of the state) */
    className?: PartProps<State>["class"];
    /** the consumer's `style` (a value or a function of the state) */
    style?: PartProps<State>["style"];
    state: State;
    /** the part's own props: data-*, handlers, SVG attributes, its attachments */
    own: object;
    /** structural style: always wins over the consumer's */
    structural?: StyleRecord | undefined;
}

/**
 * The props of a part's element: the consumer's over the part's (handlers composed, internal
 * first; attachments kept; an attribute given `undefined` leaves the part's), the class and the
 * style resolved against the state, the structural style keys over the consumer's (an `undefined`
 * one removes the consumer's).
 */
export function elementProps<State, E extends Element = Element>(
    options: ElementOptions<State>,
): RenderedProps<E> {
    const { state } = options;
    const props = mergeProps(options.own as AnyProps, options.rest as AnyProps);
    const className =
        typeof options.className === "function"
            ? options.className(state)
            : options.className;
    if (className !== undefined && className !== null) {
        props.class = className;
    }
    const consumer =
        typeof options.style === "function"
            ? options.style(state)
            : options.style;
    const style: Record<string, string | number | undefined> = {
        ...styleRecord(consumer),
        ...options.structural,
    };
    const css = styleString(style);
    if (css !== undefined) {
        props.style = css;
    } else {
        delete props.style;
    }
    return props as unknown as RenderedProps<E>;
}

/**
 * The attachment that gives the consumer's `ref` (`bind:ref`) the element, as the props a part
 * spreads: it runs once the element is mounted, whether the element is the part's own or the one
 * its `render` snippet renders, and gives `null` when it goes.
 */
export function refProps<E extends Element>(
    set: (element: E | null) => void,
): Record<symbol, Attachment<E>> {
    return {
        [createAttachmentKey()]: (element: E) => {
            set(element);
            return () => set(null);
        },
    };
}

/** An attachment of the part's own, as the props it spreads (an engine's `attach`). */
export function attachProps<E extends Element>(
    attachment: Attachment<E>,
): Record<symbol, Attachment<E>> {
    return { [createAttachmentKey()]: attachment };
}

/** `data-*` attributes from a record: `true` → present (empty), `false`/`undefined` → absent. */
export function dataAttributes(
    record: Record<string, string | number | boolean | undefined>,
): Record<string, string> {
    const attributes: Record<string, string> = {};
    for (const [key, value] of Object.entries(record)) {
        if (value === true) {
            attributes[`data-${key}`] = "";
        } else if (value !== false && value !== undefined) {
            attributes[`data-${key}`] = String(value);
        }
    }
    return attributes;
}
