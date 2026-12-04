import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import PhantomScene from './scene/PhantomScene';
import './App.css'

function App() {
  return (
    <main style={{
      width: '100vw',
      height: '100vh',
      background: '#061310'
    }}>
      <PhantomScene />
    </main>
  );
}

export default App;