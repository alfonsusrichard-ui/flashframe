# Update 12.5
- Customer light/dark/system theme, stored locally; admin remains light.
- Preferences group appearance, motion, profile/security links, installation and legal information.
- Mobile bottom navigation on store and account; hidden during store dialogs.
- Buy Again for paid/completed orders with product IDs, using current catalog and matching package label where available. No automatic checkout or reuse of old price or game account details.
- No new database migration. Existing product_id column required (already used by checkout).
- No notification toggles, data saver, device sessions or cache reset added: these require further implementation.
- Test on Vercel Preview: theme contrast, navigation, unavailable products, changed packages, checkout, admin and PWA.
