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
function Dial() {
  // Calibrated SVG ticks share the progress arc's 270 degree sweep.
  const ticks = Array.from({ length: 101 }, (_, i) => (
    <path
      key={i}
      stroke={"hsl(" + (176 + i * 0.84) + " 96% 66%)"}
      transform={"rotate(" + (i * 2.7 - 135) + " 240 240)"}
      d={"M240 50v" + (i % 10 === 0 ? 19 : i % 5 === 0 ? 13 : 8)}
    />
  ));
  return (
    <div className="instrument" id="benchmark">
      <svg className="dial" viewBox="0 0 480 425" aria-hidden="true">
        <defs>
          <linearGradient id="spectrum" x1="0" x2="1" y1=".65" y2=".35">
            <stop stopColor="#33f9ed" />
            <stop offset=".37" stopColor="#1ad6ff" />
            <stop offset=".67" stopColor="#478bff" />
            <stop offset="1" stopColor="#a16bff" />
          </linearGradient>
          <path
            id="sweep"
            d="M 97.87 382.13 A 201 201 0 1 1 382.13 382.13"
            pathLength="100"
          />
        </defs>
        <g fill="none">
          <circle
            cx="240"
            cy="240"
            r="231"
            stroke="#64b3ff"
            strokeOpacity=".32"
            strokeDasharray="1 6"
            className="dial-orbit"
          />
          <path
            d="M 84 396 A 220.6 220.6 0 1 1 396 396"
            stroke="#6799d6"
            strokeOpacity=".35"
          />
          <path
            d="M 130 350 A 155.56 155.56 0 1 1 350 350"
            stroke="#5183b5"
            strokeOpacity=".33"
            strokeDasharray="2 5"
          />
          <use
            href="#sweep"
            stroke="url(#spectrum)"
            strokeWidth="12"
            className="aura"
          />
          <use
            href="#sweep"
            stroke="url(#spectrum)"
            strokeWidth="7"
            strokeLinecap="round"
            id="progress-arc"
          />
          <use
            href="#sweep"
            className="dial-spark"
            stroke="#ecffff"
            strokeLinecap="round"
            strokeWidth="6"
            strokeDasharray="2.4 110"
          />
          <g strokeWidth="2" stroke="url(#spectrum)" className="ticks">
            {ticks}
          </g>
        </g>
        <g className="scale" textAnchor="middle">
          {[0, 25, 50, 75, 100].map((n) => {
            const t = ((n * 2.7 - 135) * Math.PI) / 180;
            return (
              <text
                key={n}
                x={240 + 137 * Math.sin(t)}
                y={245 - 137 * Math.cos(t)}
              >
                {n}
              </text>
            );
          })}
        </g>
      </svg>
      <div className="readout">
        <Icon name="Activity" />
        <strong id="dial-value">Ready</strong>
        <span id="dial-caption">SB2 preview</span>
      </div>
      <div className="channels">
        {[
          ["Cpu", "CPU"],
          ["Gpu", "GPU"],
          ["MemoryStick", "Memory"],
        ].map(([name, label]) => (
          <button
            key={label}
            data-category={label}
            aria-label={"Choose " + label + " test"}
          >
            <Icon name={name} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
function Hero() {
  return (
    <section className="hero" aria-labelledby="tagline">
      <canvas id="signal" aria-hidden="true" />
      <div className="wrap hero-layout">
        <div className="intro">
          <div className="eyebrow">PC &amp; mobile benchmark</div>
          <h1 id="tagline">
            How fast is
            <br />
            <span>your device?</span>
          </h1>
          <p>
            Measure six aspects of browser performance with SB2, or compare your
            ranked SB2 score with devices worldwide.
          </p>
          <div className="actions">
            <button className="primary" data-start="">
              <Icon name="Play" />
              Run benchmark
            </button>
            <button data-scan="">
              <Icon name="Scan" />
              Scan device
            </button>
          </div>
          <ul className="perks">
            <li>
              <Icon name="ShieldCheck" />
              Runs locally
            </li>
            <li>
              <Icon name="Monitor" />
              No install
            </li>
            <li>
              <Icon name="CodeXml" />
              Open source
            </li>
          </ul>
        </div>
        <Dial />
      </div>
      <a href="#benchmarks" className="down" aria-label="Explore benchmarks">
        <Icon name="ChevronDown" />
      </a>
      <button
        id="motion-toggle"
        aria-label="Pause animation"
        className="icon-button"
        hidden
      >
        <Icon name="Pause" />
      </button>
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
        <Hero />
        <section className="wrap block catalog" id="benchmarks">
          <div className="eyebrow">Benchmarks</div>
          <div className="row">
            <h2>Choose your test</h2>
            <button className="primary" data-start="">
              <Icon name="Play" />
              Run SB2
            </button>
          </div>
          <p>
            SB2 combines six measurements on a 10,000-point reference scale.
            Choose SB2 Ranked below for a three-run comparison. Save your
            history locally or download JSON.
          </p>
          <div id="lab-options" />
          <div className="row classic">
            <h3>Community benchmarks</h3>
            <div className="actions">
              <button className="primary" data-start="sb2-ranked">
                Run SB2 Ranked
              </button>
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
