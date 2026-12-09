import type { CommandInfo } from "../model/chart-queries.ts";
import { COMMAND_DEFINITIONS } from "./catalogue.ts";
import type { CommandName } from "./command-types.ts";

/**
 * The catalogue: every command by name, with its description and the JSON Schemas of its
 * payload and result, in the order `model.get("commands")` lists them. It needs no model: an
 * assistant's tool definitions are built from it.
 */
export const COMMANDS: ReadonlyMap<CommandName, CommandInfo> = new Map(
    [...COMMAND_DEFINITIONS.values()].map((definition) => [
        definition.name,
        Object.freeze({
            name: definition.name,
            description: definition.description,
            payloadSchema: definition.payloadSchema,
            resultSchema: definition.resultSchema,
        }),
    ]),
);
