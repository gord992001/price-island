import html from './ui.html?raw';
export const dynamic='force-dynamic';
export function GET(){
 const nonce=crypto.randomUUID().replaceAll('-','');
 const page=html.replace(/<script(?=[\s>])/g,'<script nonce="'+nonce+'"');
 const csp=["default-src 'none'",`script-src 'self' 'nonce-${nonce}' https://apis.google.com`,"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com","font-src https://fonts.gstatic.com","img-src 'self' data: https://*.googleusercontent.com","connect-src 'self' https://*.googleapis.com https://price-island.firebaseapp.com","frame-src https://price-island.firebaseapp.com https://accounts.google.com","frame-ancestors 'none'","base-uri 'none'","object-src 'none'","form-action 'self'","upgrade-insecure-requests"].join('; ');
 return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Cross-Origin-Opener-Policy':'same-origin-allow-popups','Content-Security-Policy':csp,'X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()'}});
}
