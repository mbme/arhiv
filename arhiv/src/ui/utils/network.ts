import { dispatchDocumentChangeEvent } from '../documentChanges';
import { APIRequest, APIResponse, DocumentId, FileUploadResult } from '../dto';
import { ensure } from './index';

export type RPCResponse<Request extends APIRequest> = Extract<
  APIResponse,
  { typeName: Request['typeName'] }
>;

/** Sends a UI API request and infers the response from its operation name. */
export async function rpc<Request extends APIRequest>(
  request: Request,
  signal?: AbortSignal,
): Promise<RPCResponse<Request>> {
  console.debug('RPC: %s', request.typeName);

  let responseError: Error;
  try {
    const response = await fetch(`${window.CONFIG.basePath}/api`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
      signal,
    });

    const message = await response.text();

    if (response.ok) {
      return JSON.parse(message) as RPCResponse<Request>;
    }

    responseError = new Error(`API call failed: ${response.status}\n${message}`);
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      console.debug('RPC: aborted %s', request.typeName);
    } else {
      console.error('RPC: failed %s', request.typeName);
    }
    throw e;
  }

  console.error('RPC: failed %s\n%s', request.typeName, responseError.message);
  throw responseError;
}

/** Uploads files and publishes the assets the server kept, even if a later file failed. */
export async function uploadAssets(files: File[], signal?: AbortSignal): Promise<FileUploadResult> {
  const result = await uploadFile(files, signal);
  dispatchDocumentChangeEvent(result.ids);
  return result;
}

async function uploadFile(files: File[], signal?: AbortSignal): Promise<FileUploadResult> {
  ensure(files.length > 0, 'No files to upload provided');

  console.debug('Uploading %s files', files.length);

  const onAbort = () => {
    console.debug('File upload: aborted');
  };
  signal?.addEventListener('abort', onAbort);

  try {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    const response = await fetch(`${window.CONFIG.basePath}/assets`, {
      method: 'POST',
      body: formData,
    });

    console.debug('File upload: finished');
    const resultText = await response.text();

    if (!response.ok) {
      throw new Error(`File upload failed: ${response.status}\n${resultText}`);
    }

    const result = JSON.parse(resultText) as FileUploadResult;

    return result;
  } catch (e) {
    const isAbortError = e instanceof Error && e.name === 'AbortError';

    // we log the abort error in the signal event handler above
    if (!isAbortError) {
      console.error(e);
    }
    throw e;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

export function getDocumentUrl(documentId: DocumentId): string {
  return `${window.location.origin}${window.CONFIG.basePath}?id=${documentId}`;
}

export function getAssetUrl(assetId: DocumentId): string {
  return `${window.CONFIG.basePath}/assets/${assetId}`;
}

export function getScaledImageUrl(
  assetId: DocumentId,
  maxWidth: number,
  maxHeight: number,
): string {
  return `${window.CONFIG.basePath}/assets/images/${assetId}?max_w=${maxWidth}&max_h=${maxHeight}`;
}
