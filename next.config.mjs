const supaHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : undefined;
/** @type {import('next').NextConfig} */
export default {
  images: { remotePatterns: supaHost ? [{ protocol: 'https', hostname: supaHost }] : [] },
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};
