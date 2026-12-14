// Almacén PERSISTENTE de la demo «Rutinas sin asignar» (demo/rutinas-sin-asignar.html).
// qaPr194Aislamiento.js pasa todo el almacenamiento a memoria, pero antes guarda las funciones originales y solo las entrega acotadas
// a UNA clave. Así la demo persiste su propia clave (para sobrevivir a la recarga de Safari) y todo lo demás queda en memoria.
// Se importa desde el aislamiento (y no al revés) para que el orden no dependa de cómo el empaquetador agrupe los módulos.
// La clave no empieza con «it_» (prefijo de la app real): la app nunca la lee ni la pisa, y la demo nunca lee las de la app.
import { accesoRealPorClave } from './qaPr194Aislamiento.js';

export const CLAVE_DEMO = 'irontrack-demo-rutinas-sin-asignar:v1';
const acceso = accesoRealPorClave(CLAVE_DEMO);

export function almacenDisponible() { return acceso.disponible; }
export function leerDemo() { return acceso.leer(); }
export function escribirDemo(valor) { return acceso.escribir(valor); }
export function borrarDemo() { acceso.borrar(); }
