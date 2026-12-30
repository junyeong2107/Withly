import React, {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter, Routes, Route, NavLink, Link, Navigate, useMatch} from 'react-router'
import {Pixel} from '../shared/Pixel'
import {MotionConfig,motion,useReducedMotion} from 'motion/react'
import {Plans} from '../pages/Plans'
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
  const reduce = useReducedMotion()
  return <MotionConfig reducedMotion="user">
    <header>
      <Link id="home" to="/"><Pixel name="leaf"/>Withly</Link>
      <nav aria-label="주 메뉴">
        {Object.entries({home:'홈',catalog:'카탈로그',assets:'내 자산',environments:'내 환경'}).map(([key,label])=>
          <NavLink key={key} to={key==='home'?'/':'/'+key}>
            {({isActive})=><><Pixel name={key}/>{label}
              {isActive && <motion.i layoutId={reduce ? undefined : 'current'} transition={{duration:0.18}}/>}</>}
          </NavLink>)}
      </nav>
    </header>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/assets" element={<Assets/>}/>
      <Route path="/environments" element={<Environments/>}/>
      <Route path="/environments/:roomId/plans/:planId?" element={<Plans/>}/>
      <Route path="/catalog/:itemId?" element={<Catalog/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </MotionConfig>
}

createRoot(document.querySelector('#root')).render(<BrowserRouter><App/></BrowserRouter>)