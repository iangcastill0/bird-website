/* global React, ReactDOM */
const { useState, useEffect, useRef, useMemo } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "theme": "forest",
  "heroStyle": "stacked-phones",
  "scrollMotion": "parallax",
  "typeScale": "editorial",
  "accentShape": "organic",
  "showBirdMarquee": true,
  "grainTexture": true,
  "heroHeadline": "Keep a journal\nof every bird\nyou meet.",
  "heroSub": "Pipit is a quiet field companion for birders. Log sightings, track streaks, and compete with fellow watchers — offline or on the trail."
}/*EDITMODE-END*/;

// ---------- Themes ----------
const THEMES = {
  forest: {
    bg: "#F2EFE6",
    bgDeep: "#E8E3D3",
    ink: "#1A2E1E",
    primary: "#1F4E2C",
    primaryDark: "#14381E",
    sand: "#D6C896",
    sage: "#8DB38B",
    mist: "#E3EBDD",
    accentText: "#4A5D3F",
  },
  dusk: {
    bg: "#1A1F1A",
    bgDeep: "#0F1410",
    ink: "#EFE9D8",
    primary: "#9FC79B",
    primaryDark: "#C4DDB8",
    sand: "#D6C896",
    sage: "#6E8F6B",
    mist: "#2A332A",
    accentText: "#C4DDB8",
  },
  dawn: {
    bg: "#F6EDE0",
    bgDeep: "#EADFCB",
    ink: "#3B2A1E",
    primary: "#6B4B2E",
    primaryDark: "#4A321D",
    sand: "#E8B982",
    sage: "#C49A6C",
    mist: "#F0E0C8",
    accentText: "#6B4B2E",
  },
};

// ---------- Smooth scroll (lerp-based) ----------
function useSmoothScroll(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let target = window.scrollY;
    let current = window.scrollY;
    let raf = 0;
    let active = true;

    const onWheel = (e) => {
      if (e.ctrlKey) return; // let pinch-zoom through
      e.preventDefault();
      target = Math.max(0, Math.min(
        document.documentElement.scrollHeight - window.innerHeight,
        target + e.deltaY
      ));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      // if user drags scrollbar or keyboard-nav, jump to it
      if (Math.abs(window.scrollY - current) > 120) {
        target = window.scrollY;
        current = window.scrollY;
      }
    };
    const tick = () => {
      current += (target - current) * 0.09;
      if (Math.abs(target - current) < 0.4) {
        current = target;
        window.scrollTo(0, current);
        raf = 0;
        return;
      }
      window.scrollTo(0, current);
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      active = false;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [enabled]);
}

// ---------- Scroll progress hook ----------
function useScrollY() {
  const [y, setY] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setY(window.scrollY);
      raf = 0;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return y;
}

// Responsive breakpoint hook
function useWindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const handler = () => setWidth(window.innerWidth);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return width;
}

// Element-relative scroll progress: 0 when top of el hits bottom of viewport, 1 when bottom hits top
function useElementProgress(ref) {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = r.height + vh;
      const seen = vh - r.top;
      setP(Math.max(0, Math.min(1, seen / total)));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", tick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", tick);
    };
  }, [ref]);
  return p;
}

// ---------- Reveal on enter ----------
function Reveal({ children, delay = 0, y = 32, className = "" }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setShown(true); });
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} style={{
      transform: shown ? "translateY(0)" : `translateY(${y}px)`,
      opacity: shown ? 1 : 0,
      transition: `transform 0.9s cubic-bezier(.2,.7,.2,1) ${delay}ms, opacity 0.9s ease ${delay}ms`,
      willChange: "transform, opacity",
    }}>{children}</div>
  );
}

// Screen → accessible alt text
const SCREEN_ALTS = {
  "assets/screen-feed.png": "App feed showing recent sightings",
  "assets/screen-sighting.png": "Sighting log entry screen",
  "assets/screen-compete.png": "Competition leaderboard screen",
  "assets/screen-profile.png": "Profile and life list screen",
  "assets/screen-map.png": "Map with nearby birding hotspots",
  "assets/screen-signup.png": "Sign up screen",
  "assets/screen-signin.png": "Sign in screen",
};

// ---------- SVG Marks ----------
const BirdMark = ({ size = 24, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path d="M6 18c2-5 6-8 11-8 3 0 5 1 7 3l2-2-1 5-5 1 2-2c-1-1-3-2-5-2-4 0-7 3-9 7l-2-2z" fill={color}/>
    <circle cx="20" cy="12" r="1" fill={color === "currentColor" ? "#fff" : "#fff"}/>
  </svg>
);
const FeatherMark = ({ size = 24, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path d="M22 4c-8 0-14 6-14 14v8l4-4h6c6 0 10-4 10-10V4h-6z" stroke={color} strokeWidth="2" strokeLinejoin="round" fill="none"/>
    <path d="M10 22l12-12M14 22h4M18 18h4" stroke={color} strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

// ---------- Phone frame wrapping a screenshot ----------
function Phone({ src, style = {}, shadow = true, rotate = 0, scale = 1 }) {
  return (
    <div style={{
      width: 280,
      aspectRatio: "460/968",
      borderRadius: 46,
      padding: 8,
      background: "linear-gradient(180deg,#1a1a1a,#000)",
      boxShadow: shadow ? "0 60px 120px -40px rgba(15,30,20,0.35), 0 20px 40px -20px rgba(15,30,20,0.25), inset 0 1px 0 rgba(255,255,255,0.06)" : "none",
      transform: `rotate(${rotate}deg) scale(${scale})`,
      transformOrigin: "center",
      position: "relative",
      ...style,
    }}>
      <div style={{
        position: "absolute", top: 18, left: "50%", transform: "translateX(-50%)",
        width: 90, height: 24, background: "#000", borderRadius: 20, zIndex: 2,
      }}/>
      <div style={{
        width: "100%", height: "100%", borderRadius: 38, overflow: "hidden",
        background: "#fff", position: "relative",
      }}>
        <img src={src} alt={SCREEN_ALTS[src] || ""} draggable="false" style={{
          width: "100%", height: "100%", objectFit: "cover", display: "block",
          userSelect: "none", pointerEvents: "none",
        }}/>
      </div>
    </div>
  );
}

// ---------- NAV ----------
function Nav({ t }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const openModal = (e) => { e.preventDefault(); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEmail(""); setSent(false); };
  const handleSubmit = (e) => { e.preventDefault(); setSent(true); };

  return (
    <>
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 50,
        padding: "20px 40px", display: "flex", alignItems: "center", justifyContent: "space-between",
        backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
        background: `color-mix(in oklab, ${t.bg} 72%, transparent)`,
        borderBottom: `1px solid color-mix(in oklab, ${t.ink} 8%, transparent)`,
      }}>
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} style={{
          display: "flex", alignItems: "center", gap: 10, color: t.primary,
          fontWeight: 700, letterSpacing: "-0.02em", fontSize: 20,
          background: "none", border: "none", cursor: "pointer", padding: 0,
        }} aria-label="Pipit home">
          <div style={{
            width: 32, height: 32, borderRadius: "50%", background: "#fff",
            display: "grid", placeItems: "center",
            boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${t.ink} 8%, transparent)`,
          }}>
            <BirdMark size={18} color={t.primary}/>
          </div>
          Pipit
        </button>
        <div style={{ display: "flex", gap: 28, fontSize: 14, color: t.accentText }}>
          {["Features", "Field notes", "Competitions", "FAQ"].map(l => (
            <a key={l} href={`#${l.toLowerCase().replace(" ","-")}`} style={{ color: "inherit", textDecoration: "none" }}>{l}</a>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button onClick={openModal} style={{
            background: t.primary, color: "#fff", border: "none", cursor: "pointer",
            padding: "10px 18px", borderRadius: 999, fontSize: 14, fontWeight: 600,
          }}>Get early access</button>
        </div>
      </nav>

      {modalOpen && (
        <div onClick={closeModal} style={{
          position: "fixed", inset: 0, zIndex: 200,
          background: "rgba(10,20,12,0.55)", backdropFilter: "blur(6px)",
          display: "grid", placeItems: "center", padding: 24,
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: t.bg, borderRadius: 24, padding: "48px 40px 40px",
            maxWidth: 460, width: "100%", position: "relative",
            boxShadow: "0 40px 80px -20px rgba(10,20,12,0.4)",
          }}>
            <button onClick={closeModal} aria-label="Close" style={{
              position: "absolute", top: 16, right: 16,
              background: `color-mix(in oklab, ${t.ink} 8%, transparent)`,
              border: "none", borderRadius: "50%", width: 32, height: 32,
              cursor: "pointer", color: t.ink, fontSize: 16, display: "grid", placeItems: "center",
            }}>✕</button>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: t.primary, display: "grid", placeItems: "center" }}>
                <BirdMark size={18} color="#fff"/>
              </div>
              <span style={{ fontWeight: 700, fontSize: 18, color: t.ink }}>Pipit</span>
            </div>

            <h2 style={{ color: t.ink, fontSize: 28, fontWeight: 600, margin: "0 0 10px", letterSpacing: "-0.02em" }}>
              Get early access
            </h2>
            <p style={{ color: t.accentText, fontSize: 15, lineHeight: 1.55, margin: "0 0 28px" }}>
              Join 11,200 birders getting Pipit this summer. One email, when it's ready.
            </p>

            {sent ? (
              <div style={{
                background: `color-mix(in oklab, ${t.primary} 10%, transparent)`,
                border: `1px solid color-mix(in oklab, ${t.primary} 25%, transparent)`,
                borderRadius: 14, padding: "20px 24px",
                color: t.primary, fontWeight: 600, fontSize: 15, textAlign: "center",
              }}>
                ✓ You're on the list — we'll be in touch!
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: "flex", gap: 10,
                background: "#fff", padding: 8, borderRadius: 16,
                boxShadow: `0 0 0 1px color-mix(in oklab, ${t.ink} 10%, transparent)`,
              }}>
                <input
                  type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{
                    flex: 1, border: "none", outline: "none",
                    padding: "12px 14px", fontSize: 15, color: t.ink,
                    background: "transparent", fontFamily: "inherit",
                  }}
                />
                <button type="submit" style={{
                  background: t.primary, color: "#fff", border: "none",
                  padding: "12px 20px", borderRadius: 10, fontSize: 15, fontWeight: 600,
                  cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
                }}>Join waitlist</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ---------- HERO ----------
function Hero({ t, tw }) {
  const ref = useRef(null);
  const y = useScrollY();
  const p = Math.min(1, y / 700);
  const isMobile = useWindowWidth() < 768;

  const lines = (tw.heroHeadline || "").split("\n");

  return (
    <section ref={ref} style={{
      position: "relative", minHeight: "100vh",
      padding: isMobile ? "100px 24px 60px" : "140px 40px 120px",
      display: "grid",
      gridTemplateColumns: isMobile ? "1fr" : "1.05fr 1fr",
      gap: 48, alignItems: "center",
      overflow: "hidden",
    }}>
      {/* soft radial glow */}
      <div aria-hidden style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `radial-gradient(60% 50% at 20% 30%, color-mix(in oklab, ${t.sage} 45%, transparent), transparent 70%),
                     radial-gradient(50% 40% at 85% 80%, color-mix(in oklab, ${t.sand} 55%, transparent), transparent 70%)`,
        transform: `translateY(${p * -80}px)`,
      }}/>

      {/* LEFT: headline */}
      <div style={{ position: "relative", zIndex: 2 }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          padding: "6px 12px", borderRadius: 999,
          background: `color-mix(in oklab, ${t.primary} 10%, transparent)`,
          color: t.primary, fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase",
          marginBottom: 28,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: t.primary, display: "inline-block" }}/>
          Launching Spring Migration ’26
        </div>

        <h1 className={`hero-headline scale-${tw.typeScale}`} style={{
          color: t.ink, margin: 0, letterSpacing: "-0.035em", lineHeight: 1.05,
        }}>
          {lines.map((l, i) => (
            <span key={i} style={{ display: "block", overflow: "hidden", paddingBottom: "0.28em", marginBottom: "-0.28em" }}>
              <span style={{
                display: "inline-block",
                transform: `translateY(${(1 - Math.min(1, (y+800-i*60)/800)) * 40}px)`,
                transition: "transform 0.1s linear",
              }}>{l}</span>
            </span>
          ))}
        </h1>

        <p style={{
          marginTop: 28, maxWidth: 480, color: t.accentText,
          fontSize: 18, lineHeight: 1.55, textWrap: "pretty",
        }}>{tw.heroSub}</p>

        <div style={{ display: "flex", gap: 14, marginTop: 36, flexWrap: "wrap" }}>
          <a href="#get" style={{
            background: t.primary, color: "#fff", textDecoration: "none",
            padding: "16px 26px", borderRadius: 14, fontSize: 15, fontWeight: 600,
            display: "inline-flex", alignItems: "center", gap: 10,
            boxShadow: `0 10px 30px -12px color-mix(in oklab, ${t.primary} 70%, transparent)`,
          }}>
            Join the waitlist <span>→</span>
          </a>
          <a href="#features" style={{
            background: "transparent", color: t.ink, textDecoration: "none",
            padding: "16px 26px", borderRadius: 14, fontSize: 15, fontWeight: 600,
            border: `1px solid color-mix(in oklab, ${t.ink} 18%, transparent)`,
          }}>See the field guide</a>
        </div>

        <div style={{ display: "flex", gap: 28, marginTop: 48, color: t.accentText, fontSize: 13 }}>
          <div><strong style={{ color: t.ink, fontSize: 22, fontWeight: 700, display: "block" }}>11,200+</strong>birders on the waitlist</div>
          <div style={{ width: 1, background: `color-mix(in oklab, ${t.ink} 15%, transparent)` }}/>
          <div><strong style={{ color: t.ink, fontSize: 22, fontWeight: 700, display: "block" }}>847</strong>species in our field db</div>
          <div style={{ width: 1, background: `color-mix(in oklab, ${t.ink} 15%, transparent)` }}/>
          <div><strong style={{ color: t.ink, fontSize: 22, fontWeight: 700, display: "block" }}>iOS · Android</strong>Summer 2026</div>
        </div>
      </div>

      {/* RIGHT: phones */}
      {!isMobile && <HeroPhones t={t} tw={tw} progress={p}/>}
    </section>
  );
}

function HeroPhones({ t, tw, progress }) {
  const style = tw.heroStyle;

  if (style === "single-tilted") {
    return (
      <div style={{ position: "relative", zIndex: 2, display: "grid", placeItems: "center" }}>
        <div style={{ transform: `translateY(${progress * -30}px)` }}>
          <Phone src="assets/screen-feed.png" rotate={-6} scale={1.15}/>
        </div>
      </div>
    );
  }

  if (style === "fan") {
    return (
      <div style={{ position: "relative", zIndex: 2, height: 620, display: "grid", placeItems: "center" }}>
        {["assets/screen-sighting.png", "assets/screen-feed.png", "assets/screen-compete.png"].map((s, i) => (
          <div key={i} style={{
            position: "absolute",
            transform: `rotate(${(i-1)*10}deg) translateX(${(i-1)*110}px) translateY(${progress * (i-1) * -20}px)`,
            zIndex: i === 1 ? 3 : 1,
          }}>
            <Phone src={s} scale={i === 1 ? 1 : 0.9}/>
          </div>
        ))}
      </div>
    );
  }

  // stacked-phones (default)
  return (
    <div style={{ position: "relative", zIndex: 2, height: 640 }}>
      <div style={{
        position: "absolute", top: 20, right: 60,
        transform: `translateY(${progress * -60}px) rotate(-4deg)`,
      }}>
        <Phone src="assets/screen-feed.png"/>
      </div>
      <div style={{
        position: "absolute", top: 110, right: -20,
        transform: `translateY(${progress * -120}px) rotate(6deg)`,
      }}>
        <Phone src="assets/screen-compete.png" scale={0.92}/>
      </div>
      <div style={{
        position: "absolute", bottom: -30, left: 20,
        transform: `translateY(${progress * -20}px) rotate(-2deg)`,
      }}>
        <Phone src="assets/screen-sighting.png" scale={0.85}/>
      </div>
    </div>
  );
}

// ---------- Bird marquee ----------
const SPECIES = [
  "American Goldfinch", "Black-capped Chickadee", "Red-tailed Hawk",
  "Northern Cardinal", "Cedar Waxwing", "House Wren", "Barn Swallow",
  "Belted Kingfisher", "Indigo Bunting", "Pileated Woodpecker",
  "Great Blue Heron", "Tufted Titmouse", "Yellow Warbler", "Scarlet Tanager",
];
function Marquee({ t }) {
  return (
    <div style={{
      position: "relative", padding: "28px 0",
      borderTop: `1px solid color-mix(in oklab, ${t.ink} 10%, transparent)`,
      borderBottom: `1px solid color-mix(in oklab, ${t.ink} 10%, transparent)`,
      background: t.bgDeep, overflow: "hidden",
    }}>
      <div className="marquee-track" style={{
        display: "flex", gap: 40, whiteSpace: "nowrap",
        animation: "marquee 50s linear infinite",
      }}>
        {[...SPECIES, ...SPECIES, ...SPECIES].map((s, i) => (
          <span key={i} style={{
            display: "inline-flex", alignItems: "center", gap: 14,
            fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontStyle: "italic",
            fontSize: 30, color: t.primary, letterSpacing: "-0.01em",
          }}>
            <FeatherMark size={18} color={t.sage}/>
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------- Feature row with sticky phone ----------
function FeatureRow({ t, eyebrow, title, body, bullets, screen, reverse, index }) {
  const ref = useRef(null);
  const p = useElementProgress(ref);
  const isMobile = useWindowWidth() < 768;
  const phoneScale = 0.94 + p * 0.12;
  const phoneY = (0.5 - p) * 60;

  return (
    <section ref={ref} style={{
      padding: isMobile ? "80px 24px" : "140px 40px", position: "relative",
      display: "grid",
      gridTemplateColumns: isMobile ? "1fr" : (reverse ? "1fr 1.05fr" : "1.05fr 1fr"),
      gap: isMobile ? 40 : 80, alignItems: "center", maxWidth: 1400, margin: "0 auto",
    }}>
      <div style={{ order: isMobile ? 1 : (reverse ? 2 : 1) }}>
        <Reveal>
          <div style={{
            color: t.primary, fontSize: 12, fontWeight: 700, letterSpacing: "0.14em",
            textTransform: "uppercase", marginBottom: 20,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <span style={{
              fontFamily: "'Satoshi-Variable', system-ui, sans-serif",
              background: `color-mix(in oklab, ${t.primary} 12%, transparent)`,
              padding: "2px 8px", borderRadius: 4,
            }}>0{index}</span>
            {eyebrow}
          </div>
        </Reveal>
        <Reveal delay={80}>
          <h2 style={{
            color: t.ink, fontSize: "clamp(40px, 5vw, 64px)",
            margin: 0, lineHeight: 1.02, letterSpacing: "-0.03em",
            fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontWeight: 500,
          }}>{title}</h2>
        </Reveal>
        <Reveal delay={160}>
          <p style={{
            color: t.accentText, fontSize: 18, lineHeight: 1.6,
            marginTop: 24, maxWidth: 480, textWrap: "pretty",
          }}>{body}</p>
        </Reveal>
        <Reveal delay={220}>
          <ul style={{ listStyle: "none", padding: 0, margin: "32px 0 0", display: "grid", gap: 14 }}>
            {bullets.map((b, i) => (
              <li key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", color: t.ink, fontSize: 15 }}>
                <span style={{
                  width: 22, height: 22, borderRadius: "50%",
                  background: `color-mix(in oklab, ${t.sage} 55%, transparent)`,
                  display: "grid", placeItems: "center", flexShrink: 0, marginTop: 1,
                }}>
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-6" stroke={t.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </span>
                {b}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      <div style={{ order: isMobile ? 2 : (reverse ? 1 : 2), display: "grid", placeItems: "center", position: "relative" }}>
        {/* decorative shape */}
        <DecorShape t={t} variant={index} progress={p}/>
        <div style={{
          transform: `translateY(${phoneY}px) scale(${phoneScale})`,
          transition: "transform 0.1s linear",
          zIndex: 2,
        }}>
          <Phone src={screen}/>
        </div>
      </div>
    </section>
  );
}

function DecorShape({ t, variant, progress }) {
  const rot = progress * 40;
  if (variant % 3 === 1) {
    return (
      <svg width="460" height="460" viewBox="0 0 460 460" style={{
        position: "absolute", inset: "50% auto auto 50%",
        transform: `translate(-50%, -50%) rotate(${rot}deg)`,
        opacity: 0.85,
      }}>
        <circle cx="230" cy="230" r="180" fill={t.mist}/>
        <circle cx="230" cy="230" r="180" fill="none" stroke={t.sage} strokeOpacity="0.5" strokeDasharray="2 8"/>
      </svg>
    );
  }
  if (variant % 3 === 2) {
    return (
      <svg width="480" height="480" viewBox="0 0 480 480" style={{
        position: "absolute", inset: "50% auto auto 50%",
        transform: `translate(-50%, -50%) rotate(${-rot * 0.5}deg)`,
        opacity: 0.8,
      }}>
        <path d="M240 60 C 350 60 420 130 420 240 C 420 350 350 420 240 420 C 130 420 60 350 60 240 C 60 130 130 60 240 60 Z"
              fill={t.sand} opacity="0.55"/>
      </svg>
    );
  }
  return (
    <svg width="500" height="500" viewBox="0 0 500 500" style={{
      position: "absolute", inset: "50% auto auto 50%",
      transform: `translate(-50%, -50%) rotate(${rot * 0.3}deg)`,
      opacity: 0.75,
    }}>
      <path d="M250 40 C 360 60 450 150 460 260 C 470 370 380 450 270 460 C 160 470 60 390 40 280 C 20 170 140 20 250 40 Z"
            fill={t.sage} opacity="0.45"/>
    </svg>
  );
}

// ---------- Stats band ----------
function StatsBand({ t }) {
  const ref = useRef(null);
  const p = useElementProgress(ref);
  const isMobile = useWindowWidth() < 768;
  return (
    <section ref={ref} style={{
      padding: "120px 40px",
      background: t.primary, color: "#fff",
      overflow: "hidden", position: "relative",
    }}>
      <div aria-hidden style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(40% 60% at 80% 30%, color-mix(in oklab, ${t.sand} 40%, transparent), transparent 70%)`,
        transform: `translateY(${(0.5 - p) * 80}px)`,
      }}/>
      <div style={{ maxWidth: 1200, margin: "0 auto", position: "relative" }}>
        <Reveal>
          <div style={{ fontSize: 12, letterSpacing: "0.2em", textTransform: "uppercase", opacity: 0.7, marginBottom: 28 }}>
            Field data, in community
          </div>
        </Reveal>
        <Reveal delay={100}>
          <h2 style={{
            fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontWeight: 400,
            fontSize: "clamp(48px, 6vw, 88px)", lineHeight: 1, margin: 0,
            letterSpacing: "-0.02em", maxWidth: 900,
          }}>
            A flock of notebooks,<br/>
            <em style={{ color: t.sand }}>stitched together.</em>
          </h2>
        </Reveal>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: isMobile ? 24 : 40, marginTop: 80 }}>
          {[
            { big: "2.1M", label: "sightings logged this year" },
            { big: "63", label: "regional field guides" },
            { big: "184", label: "active competitions" },
            { big: "4.8★", label: "average beta rating" },
          ].map((s, i) => (
            <Reveal key={i} delay={i * 80}>
              <div style={{ borderLeft: `1px solid color-mix(in oklab, ${t.sand} 40%, transparent)`, paddingLeft: 20 }}>
                <div style={{
                  fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontSize: 56,
                  lineHeight: 1, letterSpacing: "-0.02em", color: t.sand,
                }}>{s.big}</div>
                <div style={{ fontSize: 14, opacity: 0.8, marginTop: 8 }}>{s.label}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Field note cards (horizontal scroll) ----------
function FieldNotes({ t }) {
  const notes = [
    { date: "Apr 18 · 6:42am", loc: "Prospect Park, Brooklyn", bird: "Yellow Warbler", body: "First of the year — heard the song before I spotted him in the willows by the lake.", color: t.sand },
    { date: "Apr 11 · 4:15pm", loc: "Ridley Creek, PA", bird: "Pileated Woodpecker", body: "Drumming on a dead oak. Huge. Red crest caught the late sun.", color: t.sage },
    { date: "Apr 03 · 7:10am", loc: "Jamaica Bay WR", bird: "Great Blue Heron", body: "Three in the tidal flats, fishing together. Patience of saints.", color: t.mist },
    { date: "Mar 28 · 8:30am", loc: "Central Park Ramble", bird: "Cedar Waxwing", body: "Small flock passing through — stopped for berries, then gone.", color: t.sand },
    { date: "Mar 22 · 5:50am", loc: "Forsythe NWR", bird: "Snowy Egret", body: "Dancing in the shallows. Yellow feet flashing as it stirred up minnows.", color: t.sage },
  ];
  return (
    <section id="field-notes" style={{ padding: "140px 0 160px", overflow: "hidden" }}>
      <div style={{ padding: "0 40px", maxWidth: 1400, margin: "0 auto" }}>
        <Reveal>
          <div style={{ color: t.primary, fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>
            From the field
          </div>
        </Reveal>
        <Reveal delay={80}>
          <h2 style={{
            color: t.ink, fontSize: "clamp(40px, 5vw, 64px)",
            margin: "16px 0 0", lineHeight: 1.02, letterSpacing: "-0.03em",
            fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontWeight: 500, maxWidth: 800,
          }}>Notes from birders already in the beta.</h2>
        </Reveal>
      </div>

      <div style={{
        marginTop: 60, display: "flex", gap: 24, padding: "0 40px 40px",
        overflowX: "auto", scrollSnapType: "x mandatory",
        scrollbarWidth: "none",
      }} className="notes-scroller">
        {notes.map((n, i) => (
          <article key={i} style={{
            flex: "0 0 380px", scrollSnapAlign: "start",
            background: "#fff", borderRadius: 20, padding: 28,
            boxShadow: "0 30px 60px -30px rgba(15,30,20,0.15)",
            border: `1px solid color-mix(in oklab, ${t.ink} 6%, transparent)`,
            position: "relative", minHeight: 260,
          }}>
            <div style={{
              position: "absolute", top: 20, right: 20,
              width: 44, height: 44, borderRadius: "50%", background: n.color,
              display: "grid", placeItems: "center",
            }}>
              <BirdMark size={22} color={t.primary}/>
            </div>
            <div style={{
              fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontSize: 11,
              color: t.accentText, letterSpacing: "0.05em",
            }}>{n.date}</div>
            <div style={{ color: t.accentText, fontSize: 13, marginTop: 6 }}>{n.loc}</div>
            <h3 style={{
              fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontWeight: 500,
              color: t.primary, fontSize: 30, margin: "24px 0 14px",
              lineHeight: 1.05, letterSpacing: "-0.02em",
            }}>{n.bird}</h3>
            <p style={{ color: t.ink, fontSize: 15, lineHeight: 1.55, margin: 0, textWrap: "pretty" }}>{n.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

// ---------- Competitions teaser ----------
function Competitions({ t }) {
  const ref = useRef(null);
  const p = useElementProgress(ref);
  const isMobile = useWindowWidth() < 768;
  return (
    <section id="competitions" ref={ref} style={{
      padding: isMobile ? "80px 24px" : "160px 40px", background: t.bgDeep, position: "relative", overflow: "hidden",
    }}>
      <div style={{
        maxWidth: 1200, margin: "0 auto",
        display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? 48 : 80, alignItems: "center",
      }}>
        <div>
          <Reveal>
            <div style={{ color: t.primary, fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>
              Seasonal competitions
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h2 style={{
              color: t.ink, fontSize: "clamp(40px, 5vw, 64px)",
              margin: "16px 0 0", lineHeight: 1.02, letterSpacing: "-0.03em",
              fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontWeight: 500,
            }}>Birding is quiet.<br/><em style={{ color: t.primary }}>Competition is optional.</em></h2>
          </Reveal>
          <Reveal delay={160}>
            <p style={{ color: t.accentText, fontSize: 18, lineHeight: 1.6, marginTop: 24, maxWidth: 460 }}>
              Join a seasonal challenge with a handful of friends or a few hundred strangers. Log sightings honestly. Earn badges. Or just watch.
            </p>
          </Reveal>

          <Reveal delay={240}>
            <div style={{ marginTop: 40, display: "grid", gap: 14 }}>
              {[
                { title: "Spring Migration Challenge", meta: "24 birders · 14d left", hot: true },
                { title: "Weekend Warrior", meta: "8 birders · 3d left" },
                { title: "Big Sit · Local Patch", meta: "142 birders · season-long" },
              ].map((c, i) => (
                <div key={i} style={{
                  background: "#fff", borderRadius: 16, padding: "18px 20px",
                  display: "flex", alignItems: "center", gap: 16,
                  border: `1px solid color-mix(in oklab, ${t.ink} 6%, transparent)`,
                  boxShadow: "0 8px 20px -12px rgba(15,30,20,0.1)",
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 12,
                    background: c.hot ? t.sand : t.mist,
                    display: "grid", placeItems: "center", flexShrink: 0,
                  }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                      <path d="M6 4h12v3a4 4 0 01-4 4h-4a4 4 0 01-4-4V4zM9 11v6M15 11v6M8 20h8" stroke={t.primary} strokeWidth="1.8" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: t.primary, fontWeight: 600, fontSize: 15 }}>{c.title}</div>
                    <div style={{ color: t.accentText, fontSize: 12, marginTop: 2 }}>{c.meta}</div>
                  </div>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M6 4l6 5-6 5" stroke={t.accentText} strokeWidth="1.6" strokeLinecap="round"/></svg>
                </div>
              ))}
            </div>
          </Reveal>
        </div>

        {!isMobile && <div style={{ display: "grid", placeItems: "center", position: "relative" }}>
          <div style={{
            position: "absolute", width: 420, height: 420, borderRadius: "50%",
            background: `radial-gradient(circle, color-mix(in oklab, ${t.sand} 60%, transparent), transparent 70%)`,
            transform: `scale(${0.8 + p * 0.4})`,
          }}/>
          <div style={{ transform: `translateY(${(0.5 - p) * 40}px) rotate(${-2 + p * 4}deg)`, position: "relative" }}>
            <Phone src="assets/screen-compete.png"/>
          </div>
        </div>}
      </div>
    </section>
  );
}

// ---------- Auth / Sign up CTA ----------
function Waitlist({ t }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const isMobile = useWindowWidth() < 768;
  return (
    <section id="get" style={{
      padding: isMobile ? "80px 24px" : "180px 40px 140px", position: "relative", overflow: "hidden",
      background: `linear-gradient(160deg, ${t.mist} 0%, ${t.sand} 100%)`,
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? 48 : 80, alignItems: "center" }}>
        <div>
          <Reveal>
            <div style={{ color: t.primaryDark, fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>
              Early access
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h2 style={{
              color: t.primaryDark, fontSize: "clamp(44px, 5.5vw, 72px)",
              margin: "16px 0 0", lineHeight: 1, letterSpacing: "-0.03em",
              fontFamily: "'Satoshi-Variable', system-ui, sans-serif", fontWeight: 500,
            }}>Your field journal<br/>is waiting.</h2>
          </Reveal>
          <Reveal delay={160}>
            <p style={{ color: t.primaryDark, opacity: 0.85, fontSize: 18, lineHeight: 1.6, marginTop: 24, maxWidth: 440 }}>
              Join 11,200 birders getting Pipit in their hands this summer. We’ll send one email, when it’s ready.
            </p>
          </Reveal>

          <Reveal delay={220}>
            <form onSubmit={(e) => { e.preventDefault(); setSent(true); }} style={{
              marginTop: 36, display: "flex", gap: 10,
              background: "#fff", padding: 8, borderRadius: 16,
              boxShadow: "0 20px 40px -20px rgba(15,30,20,0.2)",
              maxWidth: 460,
            }}>
              <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={{
                  flex: 1, border: "none", outline: "none",
                  padding: "14px 16px", fontSize: 15, color: t.ink,
                  background: "transparent", fontFamily: "inherit",
                }}
              />
              <button type="submit" style={{
                background: t.primary, color: "#fff", border: "none",
                padding: "14px 22px", borderRadius: 10, fontSize: 15, fontWeight: 600,
                cursor: "pointer", fontFamily: "inherit",
              }}>{sent ? "✓ You’re in" : "Join waitlist"}</button>
            </form>
          </Reveal>
        </div>

        {!isMobile && <div style={{ display: "grid", placeItems: "center", position: "relative" }}>
          <div style={{ transform: "rotate(4deg)", position: "relative", zIndex: 2 }}>
            <Phone src="assets/screen-signup.png"/>
          </div>
          <div id="signin" style={{ position: "absolute", left: -40, top: 40, transform: "rotate(-6deg)", zIndex: 1, opacity: 0.85 }}>
            <Phone src="assets/screen-signin.png" scale={0.85}/>
          </div>
        </div>}
      </div>
    </section>
  );
}

// ---------- Footer ----------
function Footer({ t }) {
  const isMobile = useWindowWidth() < 768;
  return (
    <footer style={{ background: t.ink, color: "#fff", padding: isMobile ? "60px 24px 32px" : "80px 40px 40px" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "2fr 1fr 1fr 1fr", gap: isMobile ? 32 : 40 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#fff", fontWeight: 700, fontSize: 22 }}>
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#fff", display: "grid", placeItems: "center" }}>
              <BirdMark size={20} color={t.primary}/>
            </div>
            Pipit
          </div>
          <p style={{ opacity: 0.6, fontSize: 14, marginTop: 20, maxWidth: 320, lineHeight: 1.6 }}>
            A quiet field journal for birders. Made by a small team in the northeast, with field notes from everywhere.
          </p>
        </div>
        {[
          { h: "Product", l: [
            { label: "Features", href: "#features" },
            { label: "Field notes", href: "#field-notes" },
            { label: "Competitions", href: "#competitions" },
            { label: "Changelog", href: "#" },
          ]},
          { h: "Company", l: [
            { label: "About", href: "#" },
            { label: "Press kit", href: "#" },
            { label: "Contact", href: "#" },
            { label: "Jobs", href: "#" },
          ]},
          { h: "Legal", l: [
            { label: "Privacy", href: "#" },
            { label: "Terms", href: "#" },
            { label: "Data ethics", href: "#" },
          ]},
        ].map(col => (
          <div key={col.h}>
            <div style={{ fontSize: 12, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.6, marginBottom: 16 }}>{col.h}</div>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
              {col.l.map(x => <li key={x.label}><a href={x.href} style={{ color: "#fff", opacity: 0.85, textDecoration: "none", fontSize: 14 }}>{x.label}</a></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div style={{
        maxWidth: 1200, margin: "60px auto 0", paddingTop: 24,
        borderTop: "1px solid rgba(255,255,255,0.1)",
        display: "flex", flexDirection: isMobile ? "column" : "row",
        justifyContent: "space-between", gap: isMobile ? 8 : 0,
        fontSize: 12, opacity: 0.6,
      }}>
        <div>© 2026 Pipit Studio. All sightings belong to the birders.</div>
        <div>Made with binoculars, in Brooklyn.</div>
      </div>
    </footer>
  );
}

// ---------- App ----------
function App() {
  const [tw, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const t = THEMES[tw.theme] || THEMES.forest;

  useSmoothScroll(tw.scrollMotion !== "off");

  // set CSS vars on root for theme & type
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--bg", t.bg);
    root.style.setProperty("--ink", t.ink);
    root.style.setProperty("--primary", t.primary);
    root.style.setProperty("--heroFont", "'Satoshi-Variable', system-ui, sans-serif");
    root.style.setProperty("--heroWeight", tw.typeScale === "editorial" ? "500" : "800");
  }, [tw, t]);

  return (
    <div style={{
      background: t.bg, color: t.ink,
      fontFamily: "'Satoshi-Variable', system-ui, sans-serif",
      minHeight: "100vh", position: "relative",
    }}>
      {tw.grainTexture && <div className="grain" aria-hidden/>}
      <Nav t={t}/>
      <Hero t={t} tw={tw}/>
      {tw.showBirdMarquee && <Marquee t={t}/>}

      <div id="features">
        <FeatureRow
          t={t} index={1}
          eyebrow="Field logging"
          title="Every sighting, exactly as you remember it."
          body="A journal built for the field, not the desk. Search 847 species, attach a photo or voice memo, drop a pin — and do it in under ten seconds, even with gloves on."
          bullets={[
            "Works fully offline; syncs when you're home",
            "Voice-memo field notes, transcribed automatically",
            "Scientific + common name search, synonyms included",
          ]}
          screen="assets/screen-sighting.png"
        />
        <FeatureRow
          t={t} index={2}
          eyebrow="Your morning dashboard"
          title="A gentle welcome, every time you open it."
          body="Sightings, species, streak. The numbers that matter, surfaced in one quiet screen. No badges pestering you, no push notifications unless you ask."
          bullets={[
            "Streaks you can pause for bad-weather days",
            "Recent activity from your watch parties",
            "Morning brief: what's migrating through today",
          ]}
          screen="assets/screen-feed.png"
          reverse
        />
        <FeatureRow
          t={t} index={3}
          eyebrow="Your profile"
          title="Your life list, finally in one place."
          body="Carry years of sightings into Pipit — from eBird exports, spreadsheets, or the back of a notebook. Your list is yours, and it stays that way."
          bullets={[
            "Import from eBird, Merlin, or CSV",
            "Lifetime counts per region and season",
            "Export anytime, in open formats",
          ]}
          screen="assets/screen-profile.png"
        />
      </div>

      <StatsBand t={t}/>
      <FieldNotes t={t}/>
      <Competitions t={t}/>

      <FeatureRow
        t={t} index={4}
        eyebrow="Explore"
        title="A map drawn by the people who walk it."
        body="Every hotspot, trail, and sighting pin in Pipit comes from birders on the ground. No ads, no corporate 'featured locations' — just the places worth a 5am drive."
        bullets={[
          "Nearby birding hotspots, ranked by recent activity",
          "Nature trails from local naturalist societies",
          "Private pins you can keep to yourself or share",
        ]}
        screen="assets/screen-map.png"
        reverse
      />

      <Waitlist t={t}/>
      <Footer t={t}/>

      <TweaksPanel title="Tweaks">
        <TweakSection label="Theme">
          <TweakRadio label="Palette" value={tw.theme}
            options={[
              { value: "forest", label: "Forest" },
              { value: "dusk", label: "Dusk" },
              { value: "dawn", label: "Dawn" },
            ]}
            onChange={(v) => setTweak("theme", v)}/>
        </TweakSection>
        <TweakSection label="Hero">
          <TweakRadio label="Phone layout" value={tw.heroStyle}
            options={[
              { value: "stacked-phones", label: "Stacked" },
              { value: "single-tilted", label: "Single" },
              { value: "fan", label: "Fan" },
            ]}
            onChange={(v) => setTweak("heroStyle", v)}/>
          <TweakText label="Headline (use \\n for line breaks)"
            value={tw.heroHeadline.replace(/\n/g, "\\n")}
            onChange={(v) => setTweak("heroHeadline", v.replace(/\\n/g, "\n"))}/>
        </TweakSection>
        <TweakSection label="Motion & type">
          <TweakRadio label="Scroll motion" value={tw.scrollMotion}
            options={[
              { value: "parallax", label: "Parallax" },
              { value: "subtle", label: "Subtle" },
              { value: "off", label: "Off" },
            ]}
            onChange={(v) => setTweak("scrollMotion", v)}/>
          <TweakRadio label="Type scale" value={tw.typeScale}
            options={[
              { value: "editorial", label: "Classic" },
              { value: "bold-sans", label: "Bold" },
            ]}
            onChange={(v) => setTweak("typeScale", v)}/>
        </TweakSection>
        <TweakSection label="Details">
          <TweakToggle label="Species marquee" value={tw.showBirdMarquee}
            onChange={(v) => setTweak("showBirdMarquee", v)}/>
          <TweakToggle label="Paper grain" value={tw.grainTexture}
            onChange={(v) => setTweak("grainTexture", v)}/>
        </TweakSection>
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App/>);
