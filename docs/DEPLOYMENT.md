# Static hosting and private preview

The production bundle is static and GitHub Pages compatible:

~~~
VITE_BASE_PATH=/nooir-website/ npm run build
~~~

Publish dist/ only after the site and release-delivery decisions are approved. The Website has no auto-deploy workflow or release-asset mirror. An optional owner-operated same-origin HTTPS relay host is now available, but no account provider, signed Plugin Hub trust provider, production secrets, or active deployment is configured; see [relay deployment](LOCAL_RELAY_DEPLOYMENT.md).

The current cloud environment has no configured HTTP preview portal. To offer a private in-chat preview, start Vite on 0.0.0.0:5173 and add that exact HTTP port as an environment preview portal, then apply it to this chat. Do not treat a local shell URL as a user-accessible preview link. The preview should remain private; GitHub Pages deployment is a separate public action.

For local checking, npm run dev -- --host 0.0.0.0 --port 5173 starts the app and npm run preview -- --host 0.0.0.0 --port 4173 serves a production build. playwright.config.ts starts its own Vite server on 4173 for automated browser tests.

GitHub release metadata is CORS-readable. Release binaries are not readable for browser-side hash verification from the current GitHub redirect chain. See Installer release contract for the proposed same-origin, build-time mirror. Keep it disabled until the shared signed manifest and separate flashing-service approval exist.
