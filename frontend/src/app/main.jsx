import React, {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter, Routes, Route, NavLink, Link, Navigate} from 'react-router'
import {MotionConfig} from 'motion/react'
import {Home, Assets, Environments} from '../pages/Library'
import {useLibrary} from '../features/library'
import '../shared/theme.css'

function App(){
  const refresh = useLibrary(state => state.refresh)
  useEffect(() => { refresh() }, [refresh])
  return <MotionConfig reducedMotion="user">
    <header>
      <Link id="home" to="/"><i/>Withly</Link>
      <nav><NavLink to="/assets">내 자산</NavLink><NavLink to="/environments">내 환경</NavLink></nav>
    </header>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/assets" element={<Assets/>}/>
      <Route path="/environments" element={<Environments/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </MotionConfig>
}

createRoot(document.querySelector('#root')).render(<BrowserRouter><App/></BrowserRouter>)
