import React from 'react'

const shapes = {
  home:'M1 7h2V5h2V3h2V1h2v2h2v2h2v2h2v2h-2v6H9v-5H7v5H3V9H1z',
  assets:'M1 4h5V2h4v2h5v4H9V7H7v1H1zM1 9h6v2h2V9h6v5H1z',
  environments:'M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z',
  catalog:'M1 2h5v1h1v11H5v-1H1zM9 3h1V2h5v11h-4v1H9z',
  physical:'M1 2h14v10H9v1h3v2H4v-2h3v-1H1zM3 4v6h10V4z',
  software:'M1 2h14v12H1zM3 6v6h10V6zM5 7h2v2H5zM7 9h4v2H7z',
  ai:'M6 1h2v3h2v2h2v2h-2v2H8v3H6v-3H4V8H2V6h2V4h2zM12 10h2v2h2v1h-2v2h-2v-2h-2v-1h2z',
  service:'M1 7h2V5h2V3h6v2h2v2h2v6H1z',
  review:'M2 1h8v2h2v2h2v2h-2v2h-2v2H8V7H2zM14 15H6v-2H4v-2H2V9h2V7h2V5h2v6h6z',
  leaf:'M0 4h4v1h2v2h1v2h1V5h2V3h2V2h4v4h-1v2h-2v1h-3v2H9v4H7v-4H4V9H2V7H0z',
  plus:'M7 1h2v6h6v2H9v6H7V9H1V7h6z'
}

export function Pixel({name}){
  return <svg aria-hidden="true" viewBox="0 0 16 16" width="20" height="20" fill="currentColor" shapeRendering="crispEdges">
    <path fillRule="evenodd" d={shapes[name]}/>
  </svg>
}