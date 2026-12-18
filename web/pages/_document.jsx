import { Html, Head, Main, NextScript } from "next/document";
export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="theme-color" content="#040710" />
        <link rel="icon" href="./icon.svg" />
        <link
          rel="preload"
          as="font"
          href="./fonts/inter-latin-700-normal.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href="./style.css?v=2623b24" />
        <script type="module" src="./benchmark.js?v=2623b24" />
      </Head>
      <body id="top">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
