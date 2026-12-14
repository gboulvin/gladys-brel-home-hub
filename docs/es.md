# Brel Home Hub

Controla tus persianas motorizadas Brel desde Gladys, a través del **Brel Home Hub** de tu red local. Todo se queda en local: nada pasa por la nube.

## Instalación

1. En Gladys, abre **Integraciones** y después la tienda de integraciones externas.
2. Busca **Brel Home Hub** y pulsa **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abre la pestaña **Configuración** y rellena:

- **Dirección IP del hub**: la dirección local de tu Brel Home Hub (dale una dirección fija en tu router).
- **Clave del hub**: la clave de 16 caracteres que muestra la app Brel Home (Ajustes, Acerca de).
- **Intervalo de actualización**: con qué frecuencia se leen las persianas (mínimo un minuto). Los movimientos hechos con el mando o la app también se notifican en directo.
- **Umbral de batería baja**: nivel en el que se activa el disparador _Batería baja_.

Guarda y usa **Probar la conexión con el hub**: indica cuántas persianas ha encontrado el hub. Gladys y el hub deben estar en la misma red, y el hub debe ser accesible por UDP (puertos 32100 y 32101).

## Uso

Abre la pestaña **Descubrimiento** y añade las persianas. Cada una ofrece:

- un **estado** (abrir, cerrar, detener) y una **posición** en porcentaje, 100 es totalmente abierta;
- una **calidad de señal** y, en motores de batería, un nivel de **batería** (una estimación calculada a partir de la tensión).

## Escenas y paneles

- Disparadores: **Persiana movida** (variables `position` y `state`) y **Batería baja** (variable `battery`), filtrables por persiana.
- Acciones: **Ajustar la posición de una persiana** y **Controlar todas las persianas** (abrir, cerrar, detener). Sus resultados sirven a las acciones siguientes.
- Widget **Persianas**: la posición de cada persiana, con los botones _Abrir todas_, _Cerrar todas_ y _Detener todas_.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-brel-home-hub/issues).
