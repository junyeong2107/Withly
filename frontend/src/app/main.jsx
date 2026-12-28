import React, {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter, Routes, Route, NavLink, Link, Navigate, useMatch} from 'react-router'
import {MotionConfig} from 'motion/react'
import {Home, Assets, Environments} from '../pages/Library'
import {Catalog} from '../pages/Catalog'
import {useLibrary} from '../features/library'
import '../shared/theme.css'

function App(){
  const refresh = useLibrary(state => state.refresh)
  const inCatalog = useMatch('/catalog/*') !== null
  useEffect(() => {
    if (!inCatalog) refresh()
  }, [inCatalog,refresh])
  return <MotionConfig reducedMotion="user">
    <header>
      <Link id="home" to="/"><i/>Withly</Link>
      <nav><NavLink to="/catalog">카탈로그</NavLink><NavLink to="/assets">내 자산</NavLink><NavLink to="/environments">내 환경</NavLink></nav>
    </header>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/assets" element={<Assets/>}/>
      <Route path="/environments" element={<Environments/>}/>
      <Route path="/catalog/:itemId?" element={<Catalog/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </MotionConfig>
}

createRoot(document.querySelector('#root')).render(<BrowserRouter><App/></BrowserRouter>)
