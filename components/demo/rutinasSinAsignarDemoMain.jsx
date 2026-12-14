// Punto de entrada de la demo «Rutinas sin asignar» (demo/rutinas-sin-asignar.html). Orden de importación OBLIGATORIO:
//  1. qaPr194Aislamiento.js (vía rutinasSinAsignarAlmacen.js) guarda el almacenamiento real solo para UNA clave propia de la demo;
//  2. y luego bloquea la red y pasa el resto del almacenamiento a memoria.
// NO importa App.jsx ni lib/supabaseClient.js. Solo se compila en Preview.
import './rutinasSinAsignarAlmacen.js'
import './qaPr194Aislamiento.js'
import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/geist-sans/latin-400.css'
import '@fontsource/geist-sans/latin-600.css'
import '@fontsource/geist-sans/latin-700.css'
import '../../index.css'
import RutinasSinAsignarDemo from './RutinasSinAsignarDemo.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(<RutinasSinAsignarDemo />)
