import { createConfigForNuxt } from "@nuxt/eslint-config";
import prettier from "eslint-config-prettier";

export default createConfigForNuxt()
  .append({
    // Optional props are typed as such; an explicit undefined default adds nothing.
    rules: { "vue/require-default-prop": "off" },
  })
  // Last, because it turns off the rules that Prettier covers.
  .append(prettier);
