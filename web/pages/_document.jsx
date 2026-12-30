import { Html, Head, Main, NextScript } from "next/document";
export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="theme-color" content="#0d0f13" />
        <link rel="icon" href="./icon.svg" />
        <link
          rel="preload"
          as="font"
          href="./fonts/inter-latin-700-normal.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href="./style.css?v=deck1" />
        <script type="module" src="./benchmark.js?v=deck1" />
      </Head>
      <body id="top">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
