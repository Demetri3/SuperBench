import Head from "next/head";
import fs from "node:fs";
import path from "node:path";
export const config = { unstable_runtimeJS: false };
export function getStaticProps() {
  return {
    props: {
      reference: JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "../reference.json"), "utf8"),
      ),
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
      stroke={i < 80 ? "#d3d0ff" : "#80e7db"}
      transform={"rotate(" + (i * 2.7 - 135) + " 240 240)"}
      d={"M240 50v" + (i % 10 === 0 ? 19 : i % 5 === 0 ? 13 : 8)}
    />
  ));
  return (
    <div className="instrument" id="benchmark">
      <svg className="dial" viewBox="0 0 480 425" aria-hidden="true">
        <defs>
          <linearGradient id="spectrum" x1="0" x2="1" y1=".65" y2=".35">
            <stop stopColor="#68e6cb" />
            <stop offset=".37" stopColor="#6daaff" />
            <stop offset=".67" stopColor="#ae93ff" />
            <stop offset="1" stopColor="#d099ff" />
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
            stroke="#9e97fb"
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
            stroke="#ae99ff"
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
function QuickTests() {
  const choices = [
    ["cpu-int-v1", "Cpu", "CPU", "Integer throughput", "#b69aff"],
    ["gpu-webgl-v1", "Gpu", "Graphics", "WebGL 2 rendering", "#61e3ca"],
    ["mem-copy-v1", "MemoryStick", "Memory", "Copy bandwidth", "#ffab77"],
    ["web", "Monitor", "Web", "App responsiveness", "#84afff"],
  ];
  return (
    <div className="quick-tests">
      {choices.map(([id, icon, title, subtitle, color], index) => (
        <button key={id} data-start={id} style={{ "--accent": color }}>
          <Icon name={icon} />
          <Icon name="ArrowUpRight" />
          <strong>{title}</strong>
          <small>{subtitle}</small>
          <svg
            className="pulse-wave"
            viewBox="0 0 160 64"
            fill="none"
            aria-hidden="true"
          >
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                stroke="currentColor"
                strokeWidth=".85"
                opacity={1 - i * 0.053}
                d={`M0 42 Q20 ${50 - i} 44 36 T80 ${26 + i * 2} C110 ${85 - index * 12} 115 ${-52 + index * 9 + i * 5} 166 ${20 + i * 2}`}
              />
            ))}
          </svg>
        </button>
      ))}
    </div>
  );
}

function DeviceChart({ reference }) {
  const classes = ["Smartphone", "Tablet", "Laptop"];
  const max = Math.max(...reference.rows.map((row) => row.score));
  return (
    <section className="device-chart panel" aria-labelledby="chart-title">
      <div className="row">
        <h2 id="chart-title">Device comparison</h2>
        <span className="units">{reference.unit}</span>
      </div>
      <p>{reference.benchmark} · Published browser measurements</p>
      <fieldset>
        <legend className="sr-only">Device class</legend>
        {classes.map((category, i) => (
          <label key={category}>
            <input
              type="radio"
              name="device-chart"
              value={category}
              defaultChecked={i === 0}
            />
            {["Phones", "Tablets", "Laptops"][i]}
          </label>
        ))}
        {classes.map((category) => (
          <ol key={category} className={category}>
            {reference.rows
              .filter((row) => row.category === category)
              .sort((a, b) => b.score - a.score)
              .map((row) => (
                <li key={row.device}>
                  <a
                    href={row.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {row.device} <Icon name="ArrowUpRight" />
                  </a>
                  <span className="track">
                    <span style={{ width: (100 * row.score) / max + "%" }} />
                  </span>
                  <strong>{row.score}</strong>
                </li>
              ))}
          </ol>
        ))}
      </fieldset>
      <small>Source: {reference.publisher} · Independent of SB2 scoring</small>
    </section>
  );
}

function Overview({ reference }) {
  return (
    <section className="wrap hero" aria-labelledby="tagline">
      <div className="row intro">
        <div>
          <h1 id="tagline">Performance overview</h1>
          <p>Benchmark this device and track your results over time.</p>
        </div>
        <div className="actions">
          <button data-scan="">
            <Icon name="Scan" />
            Scan device
          </button>
          <button className="primary" data-start="">
            <Icon name="Play" />
            Run benchmark
          </button>
        </div>
      </div>
      <QuickTests />
      <div className="dashboard">
        <DeviceChart reference={reference} />
        <section className="panel gauge-panel" aria-labelledby="gauge-title">
          <div className="row">
            <h2 id="gauge-title">Benchmark monitor</h2>
            <button
              id="motion-toggle"
              aria-label="Pause animation"
              className="icon-button"
              hidden
            >
              <Icon name="Pause" />
            </button>
          </div>
          <Dial />
          <a href="#results">
            View results <Icon name="ArrowRight" />
          </a>
        </section>
      </div>
    </section>
  );
}
export default function Home({ tools, dialogs, reference }) {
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
        <Overview reference={reference} />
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
