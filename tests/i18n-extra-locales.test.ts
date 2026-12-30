import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nativeStrings } from '../desktop/src/i18n.ts';
import { storageText } from '../shared/storage.ts';
import { parseUiLocale } from '../shared/ui-preferences.ts';
import { matchLanguage, locales, type Locale } from '../web/src/i18n/locale.ts';
import { creationFailure } from '../web/src/i18n/creation-failure.ts';
import { createTestViteModuleLoader } from './helpers/vite-loader.ts';

const extraLocales = ['zh-TW', 'fr-FR', 'ru-RU'] as const;

function assertSameShape(expected: unknown, actual: unknown, path: string): void {
  assert.equal(Array.isArray(actual), Array.isArray(expected), path + ' array shape');
  if (Array.isArray(expected) && Array.isArray(actual)) {
    assert.equal(actual.length, expected.length, path + ' length');
    expected.forEach((item, index) => assertSameShape(item, actual[index], `${path}[${index}]`));
    return;
  }
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object') {
    for (const key of Object.keys(expected as object)) {
      assertSameShape((expected as Record<string, unknown>)[key], (actual as Record<string, unknown>)[key], `${path}.${key}`);
    }
  }
}

function messageKeys(dictionary: object, prefix = ''): string[] {
  return Object.entries(dictionary).flatMap(([key, value]) => {
    const path = prefix + key;
    if (value && typeof value === 'object') return messageKeys(value, path + '.');
    if (typeof value === 'function') return [path + '(' + value.length + ')'];
    assert.ok(typeof value === 'string', 'Invalid translation at ' + path);
    return [path];
  }).sort();
}

test('extra VOS locales expose complete dictionaries and navigation overrides', async t => {
  const vite = await createTestViteModuleLoader(t);
  await (await vite.ssrLoadModule('/src/i18n/extra.ts')).loadAllExtraDictionaries();
  const { getTranslations, zh, navigationOverrides } = await vite.ssrLoadModule('/src/i18n/index.ts') as {
    getTranslations: (locale: Locale) => Record<string, unknown> & { app: Record<string, unknown>; skillAuthor: Record<string, string>; creationFailure: Record<string, string> };
    zh: { app: Record<string, string> } & Record<string, unknown>;
    navigationOverrides: Record<string, Record<string, string>>;
  };
  const expectedKeys = messageKeys(zh);
  for (const locale of extraLocales) {
    const dict = getTranslations(locale);
    assert.deepEqual(messageKeys(dict), expectedKeys, locale);
    assertSameShape(zh, dict, locale);
    for (const [key, value] of Object.entries(navigationOverrides[locale as Locale])) {
      assert.ok(Object.hasOwn(dict.app, key), `${locale}.app.${key}`);
      assert.equal(dict.app[key], value);
    }
    assert.equal(dict.creationFailure.analysis, creationFailure[locale].analysis);
  }

  // zh-TW uses Traditional characters and phrasing rather than simplified leftovers.
  assert.equal(getTranslations('zh-TW').app.projects, '專案');
  assert.equal(getTranslations('zh-TW').app.settings, '設定');
  assert.match(getTranslations('zh-TW').skillAuthor.intro, /對話裡/);
  assert.doesNotMatch(String(getTranslations('zh-TW').app.settings), /设置/);

  // fr/ru main labels are localized rather than untranslated English or CJK text.
  assert.notEqual(getTranslations('fr-FR').app.settings, zh.app.settings);
  assert.equal(getTranslations('fr-FR').app.settings, 'Paramètres');
  assert.equal(getTranslations('fr-FR').app.assets, 'Ressources');
  assert.equal(getTranslations('ru-RU').app.settings, 'Настройки');
  for (const locale of ['fr-FR', 'ru-RU'] as const) {
    assert.doesNotMatch(String(getTranslations(locale).app.projects), /[\u4e00-\u9fff]/);
  }
});

test('extra VOS locales cover native, storage, pricing and error maps', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { pricingLabels, pricingText } = await vite.ssrLoadModule('/src/i18n/pricing.ts') as { pricingLabels: Record<string, string>; pricingText: (l: string) => object };
  const { pricingUnavailable, workspaceUnavailable } = await vite.ssrLoadModule('/src/i18n/pricingErrors.ts') as { pricingUnavailable: Record<string, string>; workspaceUnavailable: Record<string, string> };
  for (const locale of extraLocales) {
    assert.deepEqual(messageKeys(nativeStrings[locale]), messageKeys(nativeStrings['en-US']), locale);
    assert.deepEqual(messageKeys(storageText[locale]), messageKeys(storageText['en-US']), locale);
    assert.deepEqual(messageKeys(pricingText(locale)), messageKeys(pricingText('en-US')), locale);
    assert.equal(typeof pricingLabels[locale], 'string');
    assert.equal(typeof pricingUnavailable[locale], 'string');
    assert.equal(typeof workspaceUnavailable[locale], 'string');
    assert.equal(typeof creationFailure[locale].template, 'string');
  }
  assert.ok(locales.includes('zh-TW') && locales.includes('fr-FR') && locales.includes('ru-RU'));
});

test('locale matchers distinguish Traditional Chinese and map fr/ru tags', () => {
  assert.equal(matchLanguage('zh-TW'), 'zh-TW');
  assert.equal(matchLanguage('zh-Hant-TW'), 'zh-TW');
  assert.equal(matchLanguage('zh-HK'), 'zh-TW');
  assert.equal(matchLanguage('zh-Hans-CN'), 'zh-CN');
  assert.equal(matchLanguage('zh'), 'zh-CN');
  assert.equal(matchLanguage('fr-FR'), 'fr-FR');
  assert.equal(matchLanguage('fr'), 'fr-FR');
  assert.equal(matchLanguage('ru-RU'), 'ru-RU');
  assert.equal(matchLanguage('ru'), 'ru-RU');

  assert.equal(parseUiLocale('zh-TW'), 'zh-TW');
  assert.equal(parseUiLocale('zh-Hant'), 'zh-TW');
  assert.equal(parseUiLocale('zh_TW'), 'zh-TW');
  assert.equal(parseUiLocale('zh-Hans-CN'), 'zh-CN');
  assert.equal(parseUiLocale('fr'), 'fr-FR');
  assert.equal(parseUiLocale('fr-CA'), 'fr-FR');
  assert.equal(parseUiLocale('ru'), 'ru-RU');
  assert.equal(parseUiLocale('es-ES'), undefined);
});
