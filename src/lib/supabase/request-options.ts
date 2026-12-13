export function supabaseRequestOptions(url: string) {
  const gateway = process.env.KHET_LOCAL_GATEWAY;
  if (!gateway) return {};
  const isolatedProductionTest = process.env.KHET_E2E_PRODUCTION === '1';
  if ((process.env.NODE_ENV !== 'development' && !isolatedProductionTest) || new URL(url).hostname !== '127.0.0.1') {
    throw new Error('The local database gateway is available only to loopback development');
  }
  return { global: { headers: { 'x-khet-local-gateway': gateway } } };
}
