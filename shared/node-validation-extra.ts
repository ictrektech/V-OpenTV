import validationExtra from './node-validation-extra.json' with { type: 'json' };
import validationPrefix from './node-validation-prefix.json' with { type: 'json' };

export function validationExtraMessage(locale: string, code: string): string | undefined {
  return (validationExtra as Record<string, Record<string, string>>)[locale]?.[code];
}

export function workflowValidationPrefix(locale: string, label: string): string {
  const template = (validationPrefix as Record<string, string>)[locale] ?? validationPrefix['en-US'];
  return template.replace('{label}', label);
}
