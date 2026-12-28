import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { homepageIcons, ownHomepage, rawUrl, readmeIcons, treeIcons } from '../src/collector/icon-sources.ts';
import { draw, sniff } from '../src/collector/icons.ts';
import { isPublicAddress, safeFetch } from '../src/collector/safe-fetch.ts';

const RAW = 'https://raw.githubusercontent.com';

describe('README images', () => {
  test('a logo named after the project wins over badges and screenshots', () => {
    const md = `![CI](https://img.shields.io/ci.svg) <img src="docs/hero-banner.png" alt="Blood banner"> <img src="docs/assets/blood.svg" alt="Blood" width="320">`;
    expect(readmeIcons('anomalyco/blood', 'main', md)).toEqual([{ url: `${RAW}/anomalyco/blood/main/docs/assets/blood.svg` }]);
  });
  test('light and dark versions come from the picture element', () => {
    const md = `<picture><source media="(prefers-color-scheme: dark)" srcset="logo-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logo-light.svg"><img src="logo-light.svg" alt="logo"></picture>`;
    expect(readmeIcons('a/b', 'main', md)).toEqual([{ url: `${RAW}/a/b/main/logo-light.svg`, dark: `${RAW}/a/b/main/logo-dark.svg` }]);
  });
  test('"built with" and store badges are not logos', () => {
    expect(readmeIcons('a/b', 'main', '<img alt="Built with OpenCode logo" src="https://opencode.ai/brand/badges/opencode-built-with.svg">')).toEqual([]);
  });
  test('addresses stay on HTTPS and inside the repository', () => {
    expect(rawUrl('a/b', 'main', 'http://x.test/logo.png')).toBeNull();
    expect(rawUrl('a/b', 'main', '../../../c/d/main/logo.png')).toBeNull();
    expect(rawUrl('a/b', 'main', 'https://github.com/a/b/blob/main/logo.png?raw=true')).toBe(`${RAW}/a/b/main/logo.png`);
  });
});

test('repository files: own app icon first, never those of integrations', () => {
  const urls = treeIcons('anomalyco/blood', ['extensions/slack/icon.png', 'site/public/favicon-32.png', 'site/public/icon-512.png', 'src/icons/arrow.svg']);
  expect(urls).toEqual([`${RAW}/anomalyco/blood/HEAD/site/public/icon-512.png`]);
});

test('homepages: large icons first, and hosts shared by many projects are skipped', () => {
  const html = `<link rel="icon" href="/favicon.ico"><link rel="icon" type="image/png" sizes="32x32" href="/f32.png"><link rel="apple-touch-icon" href="/touch.png">`;
  expect(homepageIcons(html, 'https://x.test/a/')).toEqual(['https://x.test/touch.png', 'https://x.test/f32.png'].slice(0, 1));
  expect([ownHomepage('https://github.com/a/b'), ownHomepage('http://x.test'), ownHomepage('https://x.test')]).toEqual([false, false, true]);
});

test('private and special addresses are refused', async () => {
  for (const a of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1', '2002:7f00:1::', '64:ff9b::a00:1']) expect(isPublicAddress(a), a).toBe(false);
  for (const a of ['1.1.1.1', '2606:4700::1111']) expect(isPublicAddress(a), a).toBe(true);
  for (const u of ['http://example.com/', 'https://127.0.0.1/', 'https://[::1]/', 'https://0x7f.1/', 'https://example.com:8443/', 'https://u:p@example.com/', 'https://localhost/']) {
    await expect(safeFetch(u, { maxBytes: 10 }), u).rejects.toThrow();
  }
});

describe('drawing', () => {
  const svg = (w: number, h: number, body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
  test('becomes a 128 px WebP and notes when it would vanish on one theme', async () => {
    const black = await draw(svg(64, 64, '<circle cx="32" cy="32" r="28" fill="#000"/>'));
    expect(await sharp(black!.webp).metadata()).toMatchObject({ format: 'webp', width: 128, height: 128 });
    expect(black!.tone).toBe('dark');
    expect((await draw(svg(64, 64, '<rect width="64" height="64" fill="#2f5bea"/>')))!.tone).toBeUndefined();
  });
  test('wide wordmarks, blank images, pages and entity tricks are refused', async () => {
    expect(await draw(svg(320, 60, '<rect width="320" height="60"/>'))).toBeNull();
    expect(await draw(svg(64, 64, '')).catch(() => null)).toBeNull();
    expect(sniff(Buffer.from('<!doctype html><svg></svg>'))).toBeNull();
    expect(await draw(Buffer.from('<!DOCTYPE svg [<!ENTITY a "b">]><svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'))).toBeNull();
  });
});
