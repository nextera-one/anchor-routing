import { createDiagnostic, isAnchorRouteError } from './errors';
import { parseAnchor } from './parser';
import { validateAnchor } from './validate';
import { ownValue, setOwnValue } from './dictionary';
import type {
  AnchorBindingTarget,
  AnchorResolveOptions,
  AnchorRegistry,
  AnchorResolvedRoute,
  AnchorRouteInstruction,
  AnchorTargetDefinition,
} from './types';

function pickBindingTarget(definition: AnchorTargetDefinition, field: string): AnchorBindingTarget {
  return ownValue(definition.bindingTargets, field) ?? 'params';
}

function assignBoundValue(
  field: string,
  value: string,
  definition: AnchorTargetDefinition,
  params: Record<string, string>,
  query: Record<string, string>,
): void {
  if (pickBindingTarget(definition, field) === 'query') {
    setOwnValue(query, field, value);
    return;
  }

  setOwnValue(params, field, value);
}

function buildResolvedRoute(
  instruction: AnchorRouteInstruction,
  definition: AnchorTargetDefinition,
  extraMeta: Record<string, unknown> = {},
): AnchorResolvedRoute {
  const params = { ...(definition.defaultParams ?? {}) };
  const query = { ...(definition.defaultQuery ?? {}) };

  if (instruction.mode === 'param' && definition.positionalBind) {
    for (const [field, index] of Object.entries(definition.positionalBind)) {
      const value = instruction.args?.[index];
      if (value != null) {
        assignBoundValue(field, value, definition, params, query);
      }
    }
  }

  if (instruction.mode === 'intent' && definition.namedBind) {
    for (const [field, sourceName] of Object.entries(definition.namedBind)) {
      const value = ownValue(instruction.namedArgs, sourceName);
      if (value != null) {
        assignBoundValue(field, value, definition, params, query);
      }
    }
  }

  return {
    success: true,
    mode: instruction.mode,
    raw: instruction.raw,
    name: definition.name,
    path: definition.path,
    params: Object.keys(params).length > 0 ? params : undefined,
    query: Object.keys(query).length > 0 ? query : undefined,
    hash: definition.hash,
    title: definition.title,
    permissions: definition.permissions,
    meta: {
      ...definition.meta,
      ...extraMeta,
      instruction,
    },
  };
}

function errorResult(
  raw: string,
  mode: AnchorResolvedRoute['mode'],
  code: AnchorResolvedRoute['errorCode'],
  message: string,
  diagnostics = code ? [createDiagnostic(code, message, raw, mode)] : undefined,
): AnchorResolvedRoute {
  return {
    success: false,
    mode,
    raw,
    errorCode: code,
    errorMessage: message,
    diagnostics,
  };
}

export function resolveAnchor(
  input: string | AnchorRouteInstruction,
  registry: AnchorRegistry = {},
  options: AnchorResolveOptions = {},
): AnchorResolvedRoute {
  let instruction: AnchorRouteInstruction;

  try {
    instruction = typeof input === 'string' ? parseAnchor(input) : input;
  } catch (error) {
    if (isAnchorRouteError(error)) {
      return {
        success: false,
        mode: 'unknown',
        raw: error.raw,
        errorCode: error.code,
        errorMessage: error.message,
        diagnostics: [error.toDiagnostic()],
      };
    }

    throw error;
  }

  const validation = validateAnchor(instruction, registry, options);
  if (!validation.valid) {
    const [firstDiagnostic] = validation.errors;
    return {
      success: false,
      mode: instruction.mode,
      raw: instruction.raw,
      errorCode: firstDiagnostic?.code,
      errorMessage: firstDiagnostic?.message,
      diagnostics: validation.errors,
    };
  }

  switch (instruction.mode) {
    case 'page': {
      const definition = ownValue(ownValue(registry.pages, instruction.page ?? ''), instruction.section ?? '');
      if (!definition) {
        return errorResult(
          instruction.raw,
          'page',
          validation.errors[0]?.code ?? 'ANCHOR_RESOLVE_PAGE_NOT_FOUND',
          validation.errors[0]?.message ?? `Page Case could not be resolved for "${instruction.page}~${instruction.section}".`,
          validation.errors.length > 0 ? validation.errors : undefined,
        );
      }

      return buildResolvedRoute(instruction, definition, {
        page: instruction.page,
        section: instruction.section,
      });
    }
    case 'param': {
      const definition = ownValue(registry.global, instruction.key ?? '');
      if (!definition) {
        return errorResult(instruction.raw, 'param', validation.errors[0]?.code, validation.errors[0]?.message ?? 'Param Case could not be resolved.', validation.errors);
      }

      return buildResolvedRoute(instruction, definition, {
        key: instruction.key,
        args: instruction.args ?? [],
      });
    }
    case 'dot': {
      const definition = ownValue(registry.global, instruction.key ?? '');
      if (!definition) {
        return errorResult(instruction.raw, 'dot', validation.errors[0]?.code, validation.errors[0]?.message ?? 'Dot Case could not be resolved.', validation.errors);
      }

      return buildResolvedRoute(instruction, definition, {
        key: instruction.key,
        pathTokens: instruction.pathTokens ?? [],
      });
    }
    case 'intent': {
      const definition = ownValue(registry.global, instruction.key ?? '');
      if (!definition) {
        return errorResult(instruction.raw, 'intent', validation.errors[0]?.code, validation.errors[0]?.message ?? 'Intent Case could not be resolved.', validation.errors);
      }

      const allowedNames = new Set(Object.values(definition.namedBind ?? {}));
      const unknownNamedArgs = Object.entries(instruction.namedArgs ?? {}).filter(([name]) => !allowedNames.has(name));
      const meta: Record<string, unknown> = {
        key: instruction.key,
        namedArgs: instruction.namedArgs ?? {},
      };

      if ((options.unknownNamedArgs ?? 'reject') === 'keep' && unknownNamedArgs.length > 0) {
        meta.unknownNamedArgs = Object.fromEntries(unknownNamedArgs);
      }

      return buildResolvedRoute(instruction, definition, meta);
    }
    default:
      return errorResult(instruction.raw, 'unknown', undefined, `Unsupported route mode "${String((instruction as { mode?: string }).mode)}".`);
  }
}
