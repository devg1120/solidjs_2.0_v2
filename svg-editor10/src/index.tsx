/* @refresh reload */
import { render } from "@solidjs/web"
import App from "./App.tsx"

document.documentElement.style.margin = "0"
document.documentElement.style.padding = "0"
document.documentElement.style.height = "100%"
document.documentElement.style.overflow = "hidden"

document.body.style.margin = "0"
document.body.style.padding = "0"
document.body.style.height = "100%"
document.body.style.overflow = "hidden"

const root = document.getElementById("root")
if (root) {
 root.style.height = "100%"
 root.style.overflow = "hidden"
}

render(() => <App />, root!)

