/**
 * p5 downloads translations of its developer messages as soon as it is
 * imported: first from this site, then from cdn.jsdelivr.net. Visitors never
 * see those messages, and the Content-Security-Policy blocks the CDN, so each
 * visit would only log errors. This removes both requests from the bundle, and
 * fails the build if a p5 update moves or changes them.
 */
export const p5Offline = () => {
  let bundled = false;
  let removed = 0;

  return {
    name: "p5-offline",
    transform(code: string, id: string) {
      if (!/[\\/]p5[\\/]dist[\\/]/.test(id)) return;
      bundled = true;
      const before = removed;
      const offline = code.replaceAll(/await fetch\(`(?:\.\/|https:\/\/cdn\.)[^`]*`\)/g, () => {
        removed++;
        return "{ ok: false }";
      });
      if (removed > before) return { code: offline, map: null };
    },
    buildEnd() {
      if (bundled && removed < 2) {
        throw new Error("p5 changed how it loads translations; update config/p5-offline.ts");
      }
    },
  };
};
