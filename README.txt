SHOPLINK LIBERIA — CONNECTED PWA BUILD

Includes customer registration/login, live shop/product browsing, LRD/USD display, locally saved cart, order submission using shoplink_place_order, customer order history, seller applications, approved-seller product/shop management, and offline cached catalogue.

IMPORTANT:
- Mobile Money is not integrated. Orders are submitted; payment is arranged directly with sellers.
- Seller applications require administrator approval. The browser cannot promote a customer to shop_owner.
- Live browsing, login, applications and checkout require internet. Cached catalogue/cart remain available offline.
- Test with non-production accounts before public launch.
- Email confirmation may be required by Supabase Auth settings.

DEPLOY:
Upload all files to the root of an HTTPS static host. In Supabase Authentication > URL Configuration, add the final site URL to Site URL and Redirect URLs. Keep config.js browser-safe; never put a service-role key in it. Open the HTTPS site on your phone and use the browser menu to Add to Home screen.
