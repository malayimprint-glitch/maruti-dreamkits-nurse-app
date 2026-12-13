import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
export const KYC_STORAGE_BUCKET = 'nurse-kyc-docs';
export const SIGNED_URL_EXPIRY_SECONDS = 60;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  // Surface configuration error clearly without logging any credentials
  console.error('Supabase configuration missing: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
}

export const supabase: SupabaseClient = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_PUBLISHABLE_KEY || 'missing-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'md_nurse_portal_auth',
    },
  }
);

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_KYC_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PHOTO_BYTES = 3 * 1024 * 1024; // 3 MB

function sanitizeFilename(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  return base || 'document';
}

export async function uploadToNurseKycBucket(params: {
  userId: string;
  folder: 'kyc' | 'profile-photo' | 'receipts';
  docType: string;
  file: File;
}): Promise<{ storagePath: string; originalName: string; mimeType: string; fileSize: number }> {
  const { userId, folder, docType, file } = params;

  const isPhoto = folder === 'profile-photo';
  const maxBytes = isPhoto ? MAX_PHOTO_BYTES : MAX_KYC_BYTES;

  if (isPhoto) {
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      throw new Error('Profile photo must be a JPG or PNG image.');
    }
  } else if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Only PDF, JPG, and PNG files are permitted.');
  }

  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(`File size must be under ${Math.round(maxBytes / (1024 * 1024))} MB.`);
  }

  const safeDocType = docType.replace(/[^a-zA-Z0-9_-]/g, '_');
  const storagePath = `${userId}/${folder}/${safeDocType}_${Date.now()}_${sanitizeFilename(file.name)}`;

  const { error } = await supabase.storage.from(KYC_STORAGE_BUCKET).upload(storagePath, file, {
    cacheControl: '0',
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(error.message || 'Unable to upload file to private Supabase Storage (nurse-kyc-docs).');
  }

  return {
    storagePath,
    originalName: file.name,
    mimeType: file.type,
    fileSize: file.size,
  };
}

/**
 * Generates a short-lived 60-second signed URL for a private object in `nurse-kyc-docs`.
 */
export async function createPrivateKycSignedUrl(storagePath: string): Promise<string> {
  const cleanPath = storagePath.replace(/^\/+/, '');
  if (!cleanPath || cleanPath.includes('..')) {
    throw new Error('Invalid private storage path.');
  }

  const { data, error } = await supabase.storage
    .from(KYC_STORAGE_BUCKET)
    .createSignedUrl(cleanPath, SIGNED_URL_EXPIRY_SECONDS);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate 60-second signed URL for private document.');
  }

  return data.signedUrl;
}
