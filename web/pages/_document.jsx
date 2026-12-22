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
        <link rel="stylesheet" href="./style.css?v=sb2preview1" />
        <script type="module" src="./benchmark.js?v=sb2preview1" />
      </Head>
      <body id="top">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
