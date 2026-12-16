import { join } from 'node:path';
import type { Page, Route } from '@playwright/test';
import {
  ASSET_DOCUMENT_TYPE,
  NOTE_DOCUMENT_TYPE,
  type APIRequest,
  type APIResponse,
  type ArhivUIConfig,
  type DocumentDTO,
  type DocumentId,
  type DocumentLockKey,
} from '../src/ui/dto';

export const origin = 'http://arhiv.localhost';
export const note: DocumentDTO = {
  id: '10000000-0000-0000-0000-000000000001' as DocumentId,
  documentType: NOTE_DOCUMENT_TYPE,
  title: 'Fixture note',
  updatedAt: '2026-01-01T00:00:00Z',
  data: { title: 'Fixture note' },
  backrefs: [],
  collections: [],
  refs: [],
  snapshotsCount: 1,
  hasConflict: false,
  isStaged: false,
};
const readingParagraphs = Array.from(
  { length: 40 },
  (_, index) => `Reading paragraph ${index + 1}.`,
);
export const secondNote: DocumentDTO = {
  ...note,
  id: '10000000-0000-0000-0000-000000000002' as DocumentId,
  title: 'Second note',
  data: {
    title: 'Second note',
    body: readingParagraphs.join('\n\n'),
  },
};
export const assetFile = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>';
export const asset: DocumentDTO = {
  ...note,
  id: '10000000-0000-0000-0000-000000000003' as DocumentId,
  documentType: ASSET_DOCUMENT_TYPE,
  title: 'fixture.svg',
  data: { filename: 'fixture.svg', media_type: 'image/svg+xml', size: assetFile.length },
};
const config: ArhivUIConfig = {
  basePath: '',
  storageDir: '',
  schema: {
    modules: [
      {
        document_type: NOTE_DOCUMENT_TYPE,
        fields: [
          { name: 'title', field_type: { String: {} }, mandatory: true, readonly: false },
          { name: 'body', field_type: { MarkupString: {} }, mandatory: false, readonly: false },
        ],
      },
      {
        document_type: ASSET_DOCUMENT_TYPE,
        fields: [
          { name: 'filename', field_type: { String: {} }, mandatory: true, readonly: false },
          { name: 'media_type', field_type: { String: {} }, mandatory: true, readonly: false },
          { name: 'size', field_type: { NaturalNumber: {} }, mandatory: true, readonly: true },
        ],
      },
    ],
  },
  useLocalStorage: true,
  minPasswordLength: 8,
  arhivMissing: false,
  arhivKeyMissing: false,
  arhivLocked: false,
  devMode: false,
  arhivVersion: 'test',
  documentIdLength: note.id.length,
};

const responses: Partial<Record<APIRequest['typeName'], APIResponse>> = {
  CountConflicts: { typeName: 'CountConflicts', conflictsCount: 0 },
  ListDocuments: {
    typeName: 'ListDocuments',
    documents: [note, secondNote],
    hasMore: false,
    total: 2,
  },
  ListReviewDocuments: { typeName: 'ListReviewDocuments', documents: [], total: 0, hasMore: false },
  LockDocument: { typeName: 'LockDocument', lockKey: 'test-lock' as DocumentLockKey },
  UnlockDocument: { typeName: 'UnlockDocument' },
  ParseMarkup: {
    typeName: 'ParseMarkup',
    ast: {
      typeName: 'Document',
      children: readingParagraphs.map((value) => ({
        typeName: 'Paragraph',
        range: { start: 0, end: value.length },
        children: [{ typeName: 'Text', range: { start: 0, end: value.length }, value }],
      })),
    },
  },
};

/** Serve the built frontend and fixture RPCs without accessing a local Arhiv. */
export async function mockArhiv(page: Page, baseUrl = origin) {
  const assetsDir = process.env.ARHIV_UI_OUT_DIR;
  if (!assetsDir) {
    throw new Error('Playwright setup did not build the browser test assets');
  }

  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseUrl) {
      return route.abort();
    }

    switch (url.pathname) {
      case '/':
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html>
            <link rel="stylesheet" href="/index.css">
            <main></main>
            <script>window.CONFIG = ${JSON.stringify(config)}</script>
            <script src="/index.js"></script>`,
        });
      case '/index.css':
      case '/index.js':
        return route.fulfill({
          path: join(assetsDir, url.pathname),
        });
      case `/assets/${asset.id}`:
        return baseUrl === origin
          ? route.fulfill({ contentType: 'image/svg+xml', body: assetFile })
          : route.continue();
      case '/api': {
        const request = route.request().postDataJSON() as APIRequest;
        const document =
          request.typeName === 'GetDocument'
            ? [note, secondNote, asset].find(({ id }) => id === request.id)
            : undefined;
        const response = document
          ? { typeName: 'GetDocument', ...document }
          : responses[request.typeName];
        return response
          ? route.fulfill({ json: response })
          : route.fulfill({ status: 400, body: `Unexpected RPC: ${request.typeName}` });
      }
      default:
        return route.fulfill({ status: 404 });
    }
  });
}

/** Override selected RPCs for one test. Call route.fallback() to use the fixture response. */
export async function interceptRPCs(
  page: Page,
  handlers: Partial<Record<APIRequest['typeName'], (route: Route) => Promise<void>>>,
  baseUrl = origin,
) {
  await page.route(`${baseUrl}/api`, (route) => {
    const { typeName } = route.request().postDataJSON() as APIRequest;
    const handler = handlers[typeName];
    return handler ? handler(route) : route.fallback();
  });
}
