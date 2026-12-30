import { Html, Head, Main, NextScript } from "next/document";
export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="theme-color" content="#ffffff" />
        <link rel="icon" href="./icon.svg" />
        <link
          rel="preload"
          as="font"
          href="./fonts/inter-latin-700-normal.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href="./style.css?v=mesh1" />
        <script type="module" src="./benchmark.js?v=mesh1" />
      </Head>
      <body id="top">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
