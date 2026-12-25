import { fork } from "node:child_process";

export default async function setup() {
  const server = fork(new URL("./server.mjs", import.meta.url), { windowsHide: true });
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Test server timed out")), 30_000);
      server.once("error", reject);
      server.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error("Test server exited with code " + code));
      });
      server.once("message", () => {
        clearTimeout(timeout);
        resolve();
      });
    });
  } catch (error) {
    server.kill();
    throw error;
  }
  return () => {
    server.kill();
  };
}
