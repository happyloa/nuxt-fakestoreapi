// p5 ships types for the full build only; its modular entries have none.
declare module "p5/core" {
  export { default } from "p5";
}
declare module "p5/accessibility" {
  const register: (p5: typeof import("p5").default) => void;
  export default register;
}
declare module "p5/color" {
  const register: (p5: typeof import("p5").default) => void;
  export default register;
}
