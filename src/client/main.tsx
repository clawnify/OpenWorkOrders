import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

// An agent driving a browser passes ?agent or mode=agent and gets larger targets.
const params = new URLSearchParams(window.location.search);
if (params.has("agent") || params.get("mode") === "agent") document.documentElement.setAttribute("data-agent", "true");

// Two apps in one: the office, signed in, and the tablet, opened by its link.
// Each loads only its own code, before the first render: behind Suspense, React
// holds a page back for 300 ms after its code has arrived.
const token = window.location.pathname.match(/^\/floor\/([^/]+)\/?$/)?.[1];
const page: Promise<ReactNode> = token
  ? import("./floor/floor").then(({ Floor }) => <Floor token={token} />)
  : import("./app").then(({ App }) => <App />);

void page.then((view) => createRoot(document.getElementById("app")!).render(<StrictMode>{view}</StrictMode>));
