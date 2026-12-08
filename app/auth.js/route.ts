import source from '../../generated/drive-auth.js?raw';
export const dynamic='force-dynamic';
export function GET(){return new Response(source,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}
