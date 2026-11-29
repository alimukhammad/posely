# Security headers for static hosting (GitHub Pages / Eskiz)

The production build already carries a Content-Security-Policy `<meta>` tag
(see `apps/web/vite.config.ts`). That is the privacy guarantee: the browser
blocks any request to a host not listed in `connect-src`, so camera frames or
landmarks cannot be sent anywhere.

Some protections only work as real HTTP headers. **GitHub Pages cannot set
custom headers**, so for production prefer a host that can (Eskiz hosting with
Apache/nginx, or put Cloudflare in front of GitHub Pages and add them there).

Camera access also requires HTTPS.

## Apache (`.htaccess` in the site root)

```apache
<IfModule mod_headers.c>
  Header always set Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; style-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
  Header always set Permissions-Policy "camera=(self), microphone=(), geolocation=(), payment=()"
  Header always set Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Cross-Origin-Opener-Policy "same-origin"
</IfModule>
AddType application/wasm .wasm
AddType application/octet-stream .task
<FilesMatch "\.(wasm|task)$">
  Header set Cache-Control "public, max-age=31536000, immutable"
</FilesMatch>
```

## nginx

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; style-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" always;
add_header Permissions-Policy "camera=(self), microphone=(), geolocation=(), payment=()" always;
add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
types { application/wasm wasm; }
```

When Supabase, Plausible, Sentry and Stripe are added (day 2 / phase 1),
extend `connect-src` and `form-action` exactly as in the Security spec, in
both this file and `vite.config.ts`.
