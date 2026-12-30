import Head from "next/head";
import fs from "node:fs";
import path from "node:path";
export const config = { unstable_runtimeJS: false };
export function getStaticProps() {
  return {
    props: {
      tools: fs.readFileSync(path.join(process.cwd(), "tools.html"), "utf8"),
      dialogs: fs.readFileSync(
        path.join(process.cwd(), "dialogs.html"),
        "utf8",
      ),
    },
  };
}
function Icon({ name }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={"./icons.svg#" + name} />
    </svg>
  );
}
function Header() {
  return (
    <header>
      <div className="wrap nav">
        <a className="brand" href="#top">
          <img src="./icon.svg" alt="" />
          SuperBench
        </a>
        <nav id="nav-links" aria-label="Main">
          <a href="#top">Overview</a>
          <a href="#benchmarks">Benchmarks</a>
          <a href="#rankings">Rankings</a>
          <a href="#device">My device</a>
          <a href="#results">
            Results
            <span id="count" hidden />
          </a>
          <details id="tools">
            <summary>
              Tools <Icon name="ChevronDown" />
            </summary>
            <div>
              <a href="#optimize">Performance advisor</a>
              <a href="#frametimes">Frame time comparison</a>
              <a href="#games">Game requirements</a>
              <a href="#how">How scoring works</a>
              <a href="#faq">FAQ</a>
            </div>
          </details>
        </nav>
        <div className="utilities">
          <a
            className="git"
            aria-label="SuperBench on GitHub"
            href="https://github.com/Demetri3/SuperBench"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="Github" />
          </a>
          <button className="small" id="account">
            Sign in
          </button>
          <button
            className="menu icon-button"
            aria-label="Toggle navigation"
            aria-expanded="false"
            aria-controls="nav-links"
          >
            <Icon name="Menu" />
          </button>
        </div>
      </div>
    </header>
  );
}
function QuickTests() {
  const choices = [
    ["cpu-int-v1", "Cpu", "CPU", "Integer throughput", "#b69aff"],
    ["gpu-webgl-v1", "Gpu", "Graphics", "WebGL 2 rendering", "#61e3ca"],
    ["mem-copy-v1", "MemoryStick", "Memory", "Copy bandwidth", "#ffab77"],
    ["web", "Monitor", "Web", "App responsiveness", "#84afff"],
  ];
  return (
    <section>
      <div className="row">
        <h2>Quick tests</h2>
        <a className="more" href="#benchmarks">
          All tests <Icon name="ArrowRight" />
        </a>
      </div>
      <div className="tests">
        {choices.map(([id, icon, title, subtitle, color]) => (
          <button key={id} data-start={id} style={{ "--accent": color }}>
            <Icon name={icon} />
            <span>
              {title}
              <span className="sub">{subtitle}</span>
            </span>
            <Icon name="ArrowUpRight" />
          </button>
        ))}
      </div>
    </section>
  );
}
function FullTest() {
  return (
    <section className="feature" id="benchmark">
      <small>Full benchmark</small>
      <h2>SB2</h2>
      <p>Measure six workloads in one browser benchmark.</p>
      <button className="primary" data-start="">
        <Icon name="Play" />
        Run benchmark
      </button>
      <svg
        id="orb"
        viewBox="-200 -200 400 400"
        aria-hidden="true"
        fill="none"
        stroke="#9dffcf"
        strokeWidth="1.15"
      >
        {Array.from({ length: 72 }, (_, i) => (
          <ellipse
            key={i}
            rx="185"
            ry={(54 + 44 * Math.sin((i * Math.PI) / 36)).toFixed(2)}
            opacity={(0.48 + i / 160).toFixed(3)}
            transform={`rotate(${i * 2.5})`}
          />
        ))}
      </svg>
    </section>
  );
}
function RecentScores() {
  return (
    <section id="latest-sb2">
      <div className="row">
        <h2>Latest SB2 score</h2>
        <select aria-label="Recent SB2 runs" defaultValue="30" disabled>
          {[30, 10, 5].map((n) => (
            <option key={n} value={n}>
              Last {n} runs
            </option>
          ))}
        </select>
      </div>
      <div className="scoreline">
        <strong className="latest-value">—</strong>
        <b className="delta" hidden />
      </div>
      <p className="sub" id="trend-label">
        Run SB2 to see your first score.
      </p>
      <div className="bars" aria-hidden="true" />
      <div className="row sub">
        <span id="trend-count">No runs yet</span>
        <a className="more" href="#results">
          View results <Icon name="ArrowRight" />
        </a>
      </div>
    </section>
  );
}
function DeviceReport() {
  return (
    <section className="device">
      <small>My device</small>
      <h2>Device report</h2>
      <p>Check your hardware and browser details privately.</p>
      <button data-scan="">
        <Icon name="Scan" />
        Scan device
      </button>
      <svg className="layers" viewBox="0 0 300 300" aria-hidden="true">
        <defs>
          <linearGradient id="glass" x2="1" y2=".6">
            <stop stopColor="#faf8ff" />
            <stop offset=".5" stopColor="#a495fa" />
            <stop offset="1" stopColor="#7966df" />
          </linearGradient>
          <g id="sheet">
            <rect
              x="-88"
              y="-88"
              width="176"
              height="176"
              rx="24"
              fill="#5342ac"
              transform="translate(6 6)"
            />
            <rect
              x="-88"
              y="-88"
              width="176"
              height="176"
              rx="24"
              fill="url(#glass)"
              stroke="white"
              opacity=".94"
            />
            {Array.from({ length: 15 }, (_, i) => (
              <path key={i} stroke="#ffffffaa" d={`M-68 ${i * 9 - 63}h136`} />
            ))}
          </g>
        </defs>
        {[192, 155, 118, 81].map((y) => (
          <use
            key={y}
            href="#sheet"
            transform={`translate(150 ${y}) scale(1 .56) rotate(45)`}
          />
        ))}
      </svg>
    </section>
  );
}
function Overview() {
  return (
    <section className="wrap hero deck" aria-labelledby="tagline">
      <div className="row title">
        <h1 id="tagline">Performance overview</h1>
        <span className="session">
          <i className="dot" />
          Local session
        </span>
      </div>
      <div className="grid">
        <FullTest />
        <RecentScores />
        <QuickTests />
        <DeviceReport />
      </div>
      <div className="row deck-foot">
        <a href="#how">
          <Icon name="ShieldCheck" />
          How scoring works
        </a>
        <button id="motion-toggle" aria-label="Pause animation" hidden>
          <Icon name="Pause" /> Motion
        </button>
      </div>
    </section>
  );
}
export default function Home({ tools, dialogs }) {
  return (
    <>
      <Head>
        <title>SuperBench · PC &amp; mobile benchmark</title>
        <meta
          name="description"
          content="Benchmark CPU, graphics, memory and AI in your browser. Track performance history, compare SB2 Ranked scores and explore real-device measurements."
        />
      </Head>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Overview />
        <section className="wrap block catalog" id="benchmarks">
          <div className="suite">
            <div>
              <div className="eyebrow">Benchmarks / SB2</div>
              <h2>Full benchmark</h2>
              <p>
                Measure six workloads on a 10,000-point reference scale. Pick
                SB2 Ranked for three consecutive runs and a shareable score.
              </p>
              <div className="actions">
                <button className="primary" data-start="">
                  <Icon name="Play" />
                  Run SB2
                </button>
                <button data-start="sb2-ranked">Run SB2 Ranked</button>
              </div>
            </div>
          </div>
          <h3>Choose your test</h3>
          <div id="lab-options" />
          <div className="row classic">
            <h3>Classic benchmarks</h3>
            <div className="actions">
              <button data-start="sb1">Run SB1</button>
              <button data-start="core1">Run Core</button>
            </div>
          </div>
          <div id="catalog" />
        </section>
        <div dangerouslySetInnerHTML={{ __html: tools }} />
      </main>
      <div dangerouslySetInnerHTML={{ __html: dialogs }} />
    </>
  );
}
