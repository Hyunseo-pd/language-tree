import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>언어의 나무</title>
        <meta name="application-name" content="언어의 나무" />
        <meta name="apple-mobile-web-app-title" content="언어의 나무" />
        <link rel="icon" type="image/png" sizes="72x72" href="/tree.png?v=3" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/app.webmanifest" />
        <ScrollViewStyleReset />
        {/* Swipeable can apply inline touch-action:none to rows. Keep vertical panning on both lists. */}
        <style>{`
          :is(#word-list, #test-results), :is(#word-list, #test-results) * {
            touch-action: pan-y pinch-zoom !important;
          }
        `}</style>
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        <noscript>언어의 나무를 사용하려면 JavaScript를 켜 주세요.</noscript>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
