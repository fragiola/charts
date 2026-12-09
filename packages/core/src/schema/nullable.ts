import type { JsonSchema } from "./json-schema.ts";

/** Each property's schema, or `null`. */
export type Nullable<P> = {
    readonly [K in keyof P]: {
        readonly description?: string;
        readonly oneOf: readonly [P[K], { readonly type: "null" }];
    };
};

/**
 * The properties of a patch: each takes its own schema or `null` (which removes the field), and
 * keeps its description where an assistant reads it first.
 */
export function nullable<
    const P extends { readonly [key: string]: JsonSchema },
>(properties: P): Nullable<P> {
    const result: { [key: string]: JsonSchema } = {};
    for (const [key, schema] of Object.entries(properties)) {
        result[key] = {
            ...(schema.description !== undefined
                ? {
                      description: `${schema.description}; null removes it (back to the default)`,
                  }
                : {}),
            oneOf: [schema, { type: "null" }],
        };
    }
    return result as Nullable<P>;
}
