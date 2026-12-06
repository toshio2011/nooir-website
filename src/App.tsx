import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import ResourceCatalog from "./components/ResourceCatalog";
import { deviceCanvasLabel, deviceProfiles } from "./deviceCatalog";
import { loadReleaseNotes, type PublicRelease } from "./installer/releases";

const hubRelease = "https://github.com/toshio2011/mihon-nooir/releases/tag/v1.0.22";
const folioReleases = "https://github.com/toshio2011/folio-nooir/releases";
const BookTools = lazy(() => import("./components/BookTools"));
const Installer = lazy(() => import("./components/Installer"));
const DeviceWorkspace = lazy(() => import("./components/DeviceWorkspace"));

function PwaUpdateNotice() {
  const waitingRef = useRef<ServiceWorker | null>(null);
  const updatingRef = useRef(false);
  const activationTimeoutRef = useRef<number | null>(null);
  const [available, setAvailable] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState("");

  useEffect(() => {
    const onReady = (event: Event) => {
      const worker = (event as CustomEvent<ServiceWorker>).detail;
      if (!worker || typeof worker.postMessage !== "function") return;
      waitingRef.current = worker;
      setAvailable(true);
    };
    const onControllerChange = () => {
      if (!updatingRef.current) return;
      if (activationTimeoutRef.current !== null) window.clearTimeout(activationTimeoutRef.current);
      window.location.reload();
    };
    window.addEventListener("nooir-update-ready", onReady);
    navigator.serviceWorker?.addEventListener("controllerchange", onControllerChange);
    return () => {
      window.removeEventListener("nooir-update-ready", onReady);
      navigator.serviceWorker?.removeEventListener("controllerchange", onControllerChange);
      if (activationTimeoutRef.current !== null) window.clearTimeout(activationTimeoutRef.current);
    };
  }, []);

  if (!available) return null;
  return <aside className="pwa-update-notice" role="region" aria-label="Nooir update available">
    <div role="status" aria-live="polite"><strong>A Nooir update is ready.</strong><span>Save your work first. Reloading ends any conversion currently running in this tab.</span></div>
    {updateError && <p role="alert">{updateError}</p>}
    <button className="button button-secondary" type="button" disabled={updating} onClick={() => {
      updatingRef.current = true;
      setUpdateError("");
      setUpdating(true);
      waitingRef.current?.postMessage({ type: "NOOIR_ACTIVATE_UPDATE" });
      activationTimeoutRef.current = window.setTimeout(() => {
        updatingRef.current = false;
        activationTimeoutRef.current = null;
        setUpdating(false);
        setUpdateError("The update did not activate. Check the connection and try reloading again.");
      }, 15_000);
    }}>{updating ? "Updating…" : "Reload to update"}</button>
  </aside>;
}

function LoadWhenNear({ children, label }: { children: ReactNode; label: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (typeof IntersectionObserver === "undefined") { setLoad(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setLoad(true);
      observer.disconnect();
    }, { rootMargin: "320px 0px" });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  return <div ref={hostRef} className="deferred-panel" aria-busy={!load}>
    {load
      ? <Suspense fallback={<p className="deferred-panel-status" role="status">Loading {label}…</p>}>{children}</Suspense>
      : <p className="deferred-panel-status">{label} load locally when you approach this section.</p>}
  </div>;
}

const guides = [
  ["Nooir Tools quick start", "https://github.com/toshio2011/mihon-nooir/blob/main/docs/NOOIR_TOOLS_QUICK_START.md"],
  ["Panel Auto Fit", "https://github.com/toshio2011/mihon-nooir/blob/main/docs/PANEL_AUTO_FIT.md"],
  ["Device profiles", "https://github.com/toshio2011/mihon-nooir/blob/main/docs/DEVICE_PROFILES.md"],
  ["PDF conversion", "https://github.com/toshio2011/mihon-nooir/blob/main/docs/PDF_TO_EPUB.md"],
  ["Wi-Fi transfer", "https://github.com/toshio2011/mihon-nooir/blob/main/docs/WIFI_TRANSFER.md"],
  ["Troubleshooting and FAQ", "https://github.com/toshio2011/mihon-nooir/blob/main/docs/FAQ.md"],
] as const;

function LogoMark() {
  return (
    <svg aria-hidden="true" className="logo-mark" viewBox="0 0 36 36">
      <rect x="2" y="2" width="32" height="32" rx="11" fill="currentColor" />
      <path d="M10 10h7.5c5.1 0 8.5 3.2 8.5 8s-3.4 8-8.5 8H10V10Z" fill="none" stroke="var(--paper)" strokeWidth="2.2" />
      <path d="M14 15.5h6.2M14 20h6.2" stroke="var(--paper)" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("nooir-theme") === "dark");
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("nooir-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  const close = () => setOpen(false);
  return (
    <header className="site-header">
      <a className="brand" href="#home" onClick={close} aria-label="Nooir home">
        <LogoMark />
        <span>Nooir</span>
      </a>
      <button ref={menuButton} className="menu-toggle" type="button" aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(!open)}>
        <span className="sr-only">{open ? "Close" : "Open"} navigation</span>
        <span aria-hidden="true">{open ? "×" : "☰"}</span>
      </button>
      <nav id="main-navigation" className={open ? "main-nav is-open" : "main-nav"} aria-label="Main navigation">
        <a href="#install" onClick={close}>Install</a>
        <a href="#tools" onClick={close}>Book tools</a>
        <a href="#try" onClick={close}>Try</a>
        <a href="#hub" onClick={close}>Hub</a>
        <a href="#resources" onClick={close}>Resources</a>
        <a href="#devices" onClick={close}>Devices</a>
        <a href="#news" onClick={close}>What's new</a>
        <a href="#help" onClick={close}>Help</a>
        <button className="theme-toggle" type="button" onClick={() => setDark(!dark)} aria-label={`Switch to ${dark ? "light" : "dark"} theme`}>
          <span aria-hidden="true">{dark ? "☼" : "◐"}</span>
        </button>
      </nav>
    </header>
  );
}

function ReleaseFeed() {
  const [releases, setReleases] = useState<PublicRelease[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    loadReleaseNotes().then((items) => {
      if (live) setReleases(items);
    }).catch((reason: unknown) => {
      if (live) setError(reason instanceof Error ? reason.message : "Release information is temporarily unavailable.");
    }).finally(() => {
      if (live) setLoading(false);
    });
    return () => { live = false; };
  }, []);

  return (
    <div className="release-list" aria-live="polite">
      {loading && <p className="quiet">Loading public release notes…</p>}
      {!loading && error && <div className="notice notice-muted"><strong>Release notes need a connection.</strong><span>{error} You can open the official release page directly.</span></div>}
      {!loading && !error && releases.length === 0 && <p className="quiet">No public releases were returned.</p>}
      {releases.slice(0, 4).map((release) => (
        <article className="release-row" key={release.id}>
          <span className={release.prerelease ? "status-dot status-dot-warm" : "status-dot"} aria-hidden="true" />
          <div>
            <h3>{release.name || release.tag_name}</h3>
            <p>{release.prerelease ? "Preview release" : "Published release"} · {new Date(release.published_at).toLocaleDateString()}</p>
            <p className="release-body">{release.body || "No release notes were included."}</p>
          </div>
          <a className="text-link" href={release.html_url} target="_blank" rel="noreferrer">Open release</a>
        </article>
      ))}
    </div>
  );
}

function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <PwaUpdateNotice />
      <Header />
      <main id="main">
        <section id="home" className="hero section-shell">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-rule" />Your reading ecosystem</p>
            <h1>A little more room<br /><em>to get lost.</em></h1>
            <p className="hero-lede">Nooir brings your e-reader, books and everyday reading tools together in one calm place.</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#install">Explore Folio Nooir</a>
              <a className="button button-quiet" href="#tools">Open book tools</a>
            </div>
            <p className="hero-note"><span className="tiny-leaf" aria-hidden="true">✳</span> Built for curious readers and quiet devices.</p>
          </div>
          <div className="hero-art" aria-label="Illustration of an e-reader showing a book page" role="img">
            <div className="art-orbit art-orbit-one" />
            <div className="art-orbit art-orbit-two" />
            <div className="reader-device">
              <div className="reader-screen">
                <div className="screen-top"><span>NOOIR LIBRARY</span><span>☾</span></div>
                <div className="book-cover">
                  <span className="cover-kicker">A FIELD NOTE</span>
                  <span className="cover-title">The shape<br />of a day</span>
                  <span className="cover-line" />
                  <span className="cover-author">M. HART</span>
                </div>
                <div className="screen-meta"><span>Reading now</span><span>68%</span></div>
                <div className="screen-progress"><span /></div>
              </div>
              <div className="reader-button" />
            </div>
            <div className="art-caption"><span>01 / 05</span><span>A quieter way to read</span><span>✳</span></div>
          </div>
        </section>

        <section className="intro-strip section-shell" aria-label="Nooir highlights">
          <p>Open books. Thoughtful tools. Firmware made for the page.</p>
          <span className="strip-separator" />
          <p>All in your hands, on your terms.</p>
        </section>

        <section id="install" className="content-section section-shell">
          <div className="section-heading">
            <div><p className="eyebrow">01 · Folio Nooir</p><h2>Make your reader<br /><em>feel like yours.</em></h2></div>
            <p className="section-intro">Browse firmware releases, check your device profile and see what the installer can safely verify.</p>
          </div>
          <LoadWhenNear label="The firmware installer"><Installer /></LoadWhenNear>
        </section>

        <section id="tools" className="content-section section-shell tools-section">
          <div className="section-heading">
            <div><p className="eyebrow">02 · Nooir Tools Web Edition</p><h2>Your books stay<br /><em>on your device.</em></h2></div>
            <p className="section-intro">Convert and inspect books in your browser. Files are processed locally; this site does not upload books to a Nooir server.</p>
          </div>
          <LoadWhenNear label="Nooir Tools"><BookTools /></LoadWhenNear>
        </section>

        <section id="try" className="dark-feature section-shell">
          <div className="dark-feature-copy">
            <p className="eyebrow">03 · Try Folio Nooir</p>
            <h2>A first look,<br /><em>from your browser.</em></h2>
            <p>The Web Emulator is being developed separately. Its ROM redistribution rights and firmware boot compatibility are still unresolved.</p>
          <a className="button button-light" href="https://github.com/toshio2011/folio-nooir/pull/3" target="_blank" rel="noreferrer">Follow emulator progress</a>
          </div>
          <div className="coming-soon-card">
            <span className="coming-icon" aria-hidden="true">▧</span>
            <p className="eyebrow">A careful work in progress</p>
            <strong>Coming soon</strong>
            <span>We’ll open the reader here when it is ready to run and share.</span>
          </div>
        </section>

        <section id="hub" className="content-section section-shell">
          <div className="section-heading">
            <div><p className="eyebrow">04 · Nooir Hub</p><h2>Your everyday<br /><em>reading companion.</em></h2></div>
            <p className="section-intro">MihonNooir keeps familiar Mihon features alongside Nooir’s conversion tools and reader workflows.</p>
          </div>
          <div className="hub-grid">
            <article className="hub-card hub-card-android">
              <span className="hub-platform">ANDROID · SIGNED</span><span className="hub-mark" aria-hidden="true">A</span>
              <h3>MihonNooir v1.0.22</h3><p>Official Android release. Choose the APK that matches your device, or open the release page for checksums and notes.</p>
              <a className="button button-primary" href="https://github.com/toshio2011/mihon-nooir/releases/download/v1.0.22/app-universal-foss.apk">Download universal APK</a>
              <a className="text-link" href={hubRelease} target="_blank" rel="noreferrer">All Android builds and checksums</a>
            </article>
            <article className="hub-card hub-card-windows">
              <span className="hub-platform">WINDOWS · UNSIGNED PREVIEW</span><span className="hub-mark" aria-hidden="true">W</span>
              <h3>Explore the desktop preview</h3><p>Windows packages are unsigned development previews. Review the release notes and checksum before installing; do not disable Windows security protections.</p>
              <a className="button button-secondary" href="https://github.com/toshio2011/mihon-nooir/releases/download/v1.0.22/MihonNooir-Compose-Windows-1.0.22-x64.zip">Download Windows x64 ZIP</a>
              <a className="text-link" href={hubRelease} target="_blank" rel="noreferrer">Windows MSI and preview packages</a>
            </article>
          </div>
          <p className="release-note-line">Download links point to the official MihonNooir v1.0.22 GitHub release. <a href="https://github.com/toshio2011/mihon-nooir/blob/main/docs/NATIVE_DESKTOP_GUIDE.md" target="_blank" rel="noreferrer">Read the desktop status</a>.</p>
        </section>

        <section id="resources" className="content-section section-shell resource-section">
          <div className="section-heading">
            <div><p className="eyebrow">05 · Nooir Resources</p><h2>Make room for<br /><em>more ways to read.</em></h2></div>
            <p className="section-intro">A versioned catalog for interface languages, hyphenation, compatible fonts and complete offline bundles. Each listed package will carry its device and firmware compatibility, exact size, checksum, license and install instructions.</p>
          </div>
          <ResourceCatalog />
        </section>

        <section id="devices" className="content-section section-shell device-section">
          <div className="section-heading">
            <div><p className="eyebrow">06 · Devices</p><h2>Keep your reader<br /><em>close at hand.</em></h2></div>
            <p className="section-intro">Save a reader address, open the firmware-owned tools, and see which device features are documented. A saved profile is not a live firmware or hardware identification.</p>
          </div>
          <LoadWhenNear label="Device connections"><DeviceWorkspace /></LoadWhenNear>
          <details className="supported-profiles-details">
            <summary>Supported devices and conversion profiles</summary>
            <div className="device-table-wrap">
              <table className="device-table">
                <thead><tr><th scope="col">Device</th><th scope="col">Profile</th><th scope="col">Hardware capabilities</th><th scope="col">Firmware installer</th><th scope="col">Transfer route</th><th scope="col">Output profile</th></tr></thead>
                <tbody>{deviceProfiles.map((device) => <tr key={device.id}>
                  <th scope="row">{device.name}</th>
                  <td>{device.platform}<br /><span className="quiet">{deviceCanvasLabel(device)}</span></td>
                  <td>{device.confirmedHardware.join(" · ")}</td>
                  <td><span className={`maturity maturity-${device.installerStatus}`}>{device.installerStatus === "candidate" ? "Candidate · disabled" : "Experimental · disabled"}</span><br /><span className="quiet">{device.installNote}</span></td>
                  <td>{device.transferNote}</td>
                  <td>{device.formats.join(" · ")}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <p className="table-footnote">Resolution and format choices are output profiles, not hardware or firmware guarantees. The web installer does not flash any listed device until a device-specific installation and recovery plan is approved.</p>
          </details>
        </section>

        <section id="news" className="content-section section-shell news-section">
          <div className="section-heading">
            <div><p className="eyebrow">07 · What's new</p><h2>Small steps,<br /><em>good pages.</em></h2></div>
            <p className="section-intro">Release notes come from the public Folio Nooir GitHub releases. Firmware artifacts remain unavailable here until a signed release manifest is published.</p>
          </div>
          <ReleaseFeed />
          <a className="button button-secondary" href={folioReleases} target="_blank" rel="noreferrer">Browse all Folio Nooir releases</a>
        </section>

        <section id="help" className="help-section section-shell">
          <div className="section-heading">
            <div><p className="eyebrow">08 · Help & guides</p><h2>Good help makes<br /><em>good reading.</em></h2></div>
            <p className="section-intro">Installation, conversion, device compatibility and recovery notes live alongside the projects they describe.</p>
          </div>
          <div className="guide-grid">{guides.map(([label, href], index) => <a className="guide-link" href={href} key={href} target="_blank" rel="noreferrer"><span>0{index + 1}</span><strong>{label}</strong></a>)}</div>
          <div className="guide-callout"><span className="callout-mark" aria-hidden="true">i</span><p><strong>Before flashing:</strong> keep a known-good recovery image and use only device-specific instructions. Firmware BINs are not first-install images unless their verified manifest says so.</p><a href="https://github.com/toshio2011/folio-nooir/blob/main/README.md#installation" target="_blank" rel="noreferrer">Folio installation notes</a></div>
        </section>
      </main>
      <footer className="site-footer section-shell">
        <a className="brand" href="#home"><LogoMark /><span>Nooir</span></a>
        <p>Your reading ecosystem.</p>
        <div><a href="https://github.com/toshio2011" target="_blank" rel="noreferrer">GitHub</a><a href="#help">Help & guides</a><a href="#home">Back to top</a></div>
      </footer>
    </>
  );
}

export default App;
