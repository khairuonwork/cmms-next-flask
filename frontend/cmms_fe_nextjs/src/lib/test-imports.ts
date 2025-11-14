// Test file to verify @/lib/api imports correctly
import { login, listWorkOrders, getToken } from '@/lib/api';

console.log('[IMPORT TEST] Successfully imported from @/lib/api');
console.log('[IMPORT TEST] Functions available:', {
  login: typeof login,
  listWorkOrders: typeof listWorkOrders,
  getToken: typeof getToken,
});

export const testImports = {
  loginFn: login,
  listWorkOrdersFn: listWorkOrders,
  getTokenFn: getToken,
};
