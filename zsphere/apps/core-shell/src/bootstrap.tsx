import ReactDOM from "react-dom/client";

import App from "./App";
import { startPlatformAppearance } from "./utils/appearance-platform";

const stopAppearance = startPlatformAppearance();
if (import.meta.webpackHot) import.meta.webpackHot.dispose(stopAppearance);

const rootEl = document.getElementById("root");
if (rootEl) {
  const root = ReactDOM.createRoot(rootEl);
  root.render(<App />);
}
