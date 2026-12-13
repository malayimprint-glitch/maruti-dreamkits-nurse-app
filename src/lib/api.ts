import { createPrivateKycSignedUrl, supabase } from '@/lib/supabase';
import { dispatchSupabaseApi } from '@/lib/supabase-api';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function resolveBearerToken(): Promise<string | null> {
  if (inMemoryToken) return inMemoryToken;
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token || null;
    if (token) inMemoryToken = token;
    return token;
  } catch {
    return null;
  }
}

/**
 * Direct HTTP fetch strictly for stateless Express endpoints (/api/meta, /api/health, /api/legal/config, /api/ai/*).
 */
export async function serverHttpRequest<T = any>(
  url: string,
  options: {
    method?: string;
    body?: any;
    isFormData?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = await resolveBearerToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (options.body && !options.isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? (options.isFormData ? options.body : JSON.stringify(options.body)) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

const SERVER_ONLY_PREFIXES = ['/api/meta', '/api/health', '/api/legal/config', '/api/ai/'];

export async function apiRequest<T = any>(
  url: string,
  options: {
    method?: string;
    body?: any;
    isFormData?: boolean;
  } = {}
): Promise<T> {
  if (SERVER_ONLY_PREFIXES.some((prefix) => url === prefix || url.startsWith(prefix))) {
    return serverHttpRequest<T>(url, options);
  }

  try {
    return (await dispatchSupabaseApi(url, options)) as T;
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(err?.message || 'Supabase request failed.', err?.status || 500, err);
  }
}

/**
 * Resolves a private document or profile photo stored in Supabase Storage (`nurse-kyc-docs`)
 * via a 60-second signed URL, then fetches it as an isolated object URL for preview.
 */
export async function fetchAuthorizedBlobUrl(
  urlOrPath: string
): Promise<{ blobUrl: string; mimeType: string; signedUrl?: string }> {
  let targetUrl = urlOrPath;

  if (urlOrPath.startsWith('storage:')) {
    const storagePath = urlOrPath.slice('storage:'.length);
    targetUrl = await createPrivateKycSignedUrl(storagePath);
  } else if (urlOrPath.startsWith('/api/documents/') && urlOrPath.endsWith('/file')) {
    const docId = urlOrPath.split('/')[3];
    const { data, error } = await supabase
      .from('nurse_documents')
      .select('*')
      .eq('id', docId)
      .maybeSingle();
    if (error || !data) {
      throw new ApiError('Private document record not found in Supabase.', 404);
    }
    const storagePath = String(data.storage_path || data.file_path || data.object_path || '').trim();
    if (!storagePath) {
      throw new ApiError('No private storage object linked to this document yet.', 404);
    }
    targetUrl = await createPrivateKycSignedUrl(storagePath);
  } else if (urlOrPath.startsWith('/api/nurse/photo/')) {
    const targetUserId = urlOrPath.split('/')[4];
    const { data } = await supabase
      .from('nurses')
      .select('*')
      .eq('user_id', targetUserId)
      .maybeSingle();
    const photoPath = String(
      data?.profile_photo_path || data?.avatar_path || data?.metadata?.profile_photo_path || ''
    ).trim();
    if (!photoPath) {
      throw new ApiError('No profile photo uploaded yet.', 404);
    }
    targetUrl = await createPrivateKycSignedUrl(photoPath);
  } else if (urlOrPath.startsWith('/api/badge/receipt/')) {
    const targetUserId = urlOrPath.split('/')[4];
    const { data } = await supabase
      .from('nurses')
      .select('*')
      .eq('user_id', targetUserId)
      .maybeSingle();
    const receiptPath = String(data?.metadata?.badge?.receipt_storage_path || '').trim();
    if (!receiptPath) {
      throw new ApiError('No payment receipt uploaded yet.', 404);
    }
    targetUrl = await createPrivateKycSignedUrl(receiptPath);
  } else if (!urlOrPath.startsWith('http://') && !urlOrPath.startsWith('https://')) {
    targetUrl = await createPrivateKycSignedUrl(urlOrPath);
  }

  const response = await fetch(targetUrl);
  if (!response.ok) {
    throw new ApiError('Unable to load private file preview via 60-second signed URL.', response.status);
  }
  const blob = await response.blob();
  return {
    blobUrl: URL.createObjectURL(blob),
    mimeType: blob.type || response.headers.get('content-type') || 'application/octet-stream',
    signedUrl: targetUrl,
  };
}
