import type { ModuleFederationRuntimePlugin } from "@module-federation/enhanced/runtime";

/** Make Remote CSS readable through the browser CSSOM. The resource server
 * must allow the origin; this does not bypass CORS or send cross-origin cookies.
 */
export default function resourceCors(): ModuleFederationRuntimePlugin {
  return {
    name: "zsv-resource-cors",
    createLink({ url, attrs }) {
      const link = document.createElement("link");
      for (const [name, value] of Object.entries(attrs ?? {})) {
        if (name.toLowerCase() !== "crossorigin") {
          link.setAttribute(name, String(value));
        }
      }
      link.crossOrigin = "anonymous";
      link.href = url;
      return link;
    },
    createScript({ url, attrs }) {
      const script = document.createElement("script");
      for (const [name, value] of Object.entries(attrs ?? {})) {
        if (name.toLowerCase() !== "crossorigin") {
          script.setAttribute(name, String(value));
        }
      }
      script.crossOrigin = "anonymous";
      script.src = url;
      return script;
    },
  };
}
