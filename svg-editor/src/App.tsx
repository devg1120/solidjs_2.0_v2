import { createSignal } from 'solid-js'
//import heroImg from './assets/hero.png'
//import solidLogo from './assets/solid.svg'
//import viteLogo from './assets/vite.svg'
//import import './App.css'
import   SvgEditor  from "./SvgEditor"

function App() {
  const [count, setCount] = createSignal(0)

  return (
    <>
    <SvgEditor/>
    </>
  )
}

export default App
