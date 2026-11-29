import { readFileSync } from "node:fs";
import path from "node:path";
import Script from "next/script";

const templatePath = path.join(
  process.cwd(),
  "content",
  "thread-template.html",
);
export default function ThreadLanding() {
  const templateMarkup = readFileSync(templatePath, "utf8");

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: templateMarkup }} />
      <Script src="/js/main.js" strategy="afterInteractive" />
    </>
  );
}
