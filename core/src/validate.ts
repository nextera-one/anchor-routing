import { ANCHOR_ERROR_CODES, AnchorRouteError, createDiagnostic, isAnchorRouteError } from './errors';
import { parseAnchor } from './parser';
import { ownValue } from './dictionary';
import type { AnchorResolveOptions, AnchorRegistry, AnchorRouteInstruction, AnchorValidationResult } from './types';

function highestPositionalIndex(instruction: AnchorRouteInstruction, registry?: AnchorRegistry): number {
  if (instruction.mode !== 'param' || !instruction.key) {
    return -1;
  }

  const definition = ownValue(registry?.global, instruction.key);
  if (!definition?.positionalBind) {
    return -1;
  }

  return Math.max(...Object.values(definition.positionalBind), -1);
}

export function validateAnchor(
  input: string | AnchorRouteInstruction,
  registry?: AnchorRegistry,
  options: AnchorResolveOptions = {},
): AnchorValidationResult {
  let instruction: AnchorRouteInstruction;

  try {
    instruction = typeof input === 'string' ? parseAnchor(input) : input;
  } catch (error) {
    if (isAnchorRouteError(error)) {
      return { valid: false, errors: [error.toDiagnostic()] };
    }

    throw error;
  }

  const errors = [] as AnchorValidationResult['errors'];

  switch (instruction.mode) {
    case 'page': {
      const page = ownValue(registry?.pages, instruction.page ?? '');
      if (!instruction.page) {
        errors.push(createDiagnostic(ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_PAGE, 'Page Case requires a page value.', instruction.raw, 'page'));
      }

      if (!instruction.section) {
        errors.push(createDiagnostic(ANCHOR_ERROR_CODES.ANCHOR_PARSE_EMPTY_SECTION, 'Page Case requires a section value.', instruction.raw, 'page'));
      }

      if (instruction.page && registry?.pages && !page) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_PAGE_NOT_FOUND,
            `No page registry entry exists for "${instruction.page}".`,
            instruction.raw,
            'page',
          ),
        );
      }

      if (instruction.page && instruction.section && page && !ownValue(page, instruction.section)) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_SECTION_NOT_FOUND,
            `No page section registry entry exists for "${instruction.page}~${instruction.section}".`,
            instruction.raw,
            'page',
          ),
        );
      }

      break;
    }
    case 'param': {
      const definition = instruction.key ? ownValue(registry?.global, instruction.key) : undefined;

      if (instruction.key && registry?.global && !definition) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
            `No global registry entry exists for key "${instruction.key}".`,
            instruction.raw,
            'param',
          ),
        );
      }

      const requiredCount = definition?.requiredPositionalCount ?? highestPositionalIndex(instruction, registry) + 1;

      if ((instruction.args?.length ?? 0) < requiredCount) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_BINDING_MISSING_ARG,
            `Param Case key "${instruction.key}" expects at least ${requiredCount} positional arguments.`,
            instruction.raw,
            'param',
          ),
        );
      }

      if (options.maxArgs != null && (instruction.args?.length ?? 0) > options.maxArgs) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_VALIDATE_TOO_MANY_ARGS,
            `Param Case exceeds the maximum allowed positional argument count of ${options.maxArgs}.`,
            instruction.raw,
            'param',
          ),
        );
      }

      break;
    }
    case 'dot': {
      if (instruction.key && registry?.global && !ownValue(registry.global, instruction.key)) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
            `No global registry entry exists for key "${instruction.key}".`,
            instruction.raw,
            'dot',
          ),
        );
      }

      break;
    }
    case 'intent': {
      const definition = instruction.key ? ownValue(registry?.global, instruction.key) : undefined;

      if (instruction.key && registry?.global && !definition) {
        errors.push(
          createDiagnostic(
            ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_KEY_NOT_FOUND,
            `No global registry entry exists for key "${instruction.key}".`,
            instruction.raw,
            'intent',
          ),
        );
        break;
      }

      const requiredNames = definition?.requiredNamedArgs ?? Object.values(definition?.namedBind ?? {});
      for (const requiredName of requiredNames) {
        if (!instruction.namedArgs || !Object.prototype.hasOwnProperty.call(instruction.namedArgs, requiredName)) {
          errors.push(
            createDiagnostic(
              ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_BINDING_MISSING_ARG,
              `Intent Case key "${instruction.key}" requires named argument "${requiredName}".`,
              instruction.raw,
              'intent',
            ),
          );
        }
      }

      if (definition?.namedBind && instruction.namedArgs) {
        const allowedNames = new Set(Object.values(definition.namedBind));
        for (const name of Object.keys(instruction.namedArgs)) {
          if (!allowedNames.has(name) && (options.unknownNamedArgs ?? 'reject') === 'reject') {
            errors.push(
              createDiagnostic(
                ANCHOR_ERROR_CODES.ANCHOR_RESOLVE_INVALID_NAMED_ARG,
                `Intent Case key "${instruction.key}" does not allow named argument "${name}".`,
                instruction.raw,
                'intent',
              ),
            );
          }
        }
      }

      break;
    }
    default:
      throw new AnchorRouteError(
        ANCHOR_ERROR_CODES.ANCHOR_PARSE_INVALID_FORMAT,
        `Unsupported route mode "${String((instruction as { mode?: string }).mode)}".`,
        instruction.raw,
      );
  }

  return {
    valid: errors.length === 0,
    instruction,
    errors,
  };
}
