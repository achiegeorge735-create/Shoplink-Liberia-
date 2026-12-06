SHOPLINK LIBERIA — VERSION 1 STARTER
====================================

WHAT THIS FIRST VERSION DOES
- Shows sample shops and sample products.
- Searches products and filters by category.
- Switches between LRD and USD.
- Adds products to a shopping cart.
- Saves cart, locally added products and locally saved orders in the browser using IndexedDB.
- Caches the app shell for offline use after the first successful online visit.

IMPORTANT LIMITATIONS
- Sample product prices are demonstration values, not live shop prices or an exchange-rate conversion.
- Products added by a shop owner are saved only on that device.
- Orders saved offline are NOT transmitted to shops.
- Mobile Money payments cannot be completed offline. A real payment needs an approved provider integration and internet.
- Multi-shop shared accounts, cloud database, live inventory sync, delivery and real payments are not included yet.
- A secure HTTPS website is required for service workers and installable PWA behavior. The first visit must be online so the app can be loaded and cached.
- This is a prototype, not a production marketplace.

HOW TO TEST ON AN ANDROID PHONE FOR FREE
1. Extract the ZIP file.
2. Put the files in a public GitHub repository (free) or another HTTPS static host.
3. Enable GitHub Pages for the repository, or publish the folder using a free HTTPS static hosting service.
4. Open the published HTTPS address in Chrome on Android while online.
5. Wait for the page to load fully, then refresh once.
6. In Chrome menu, choose "Add to Home screen" or "Install app" if offered.
7. Open the installed app once. Then turn on Airplane mode and reopen it to test the cached app and local cart.

NOTE
Do not put customer personal information or real payment details into this prototype.
