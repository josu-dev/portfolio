---
title: "Detrás de RobotScript: Diseñando un IDE educativo moderno para la UNLP"
subtitle: "Cómo transformamos un entorno heredado en Java a una plataforma web con intérprete y simulación de robots en tiempo real."
kicker: "BLOG · OPEN SOURCE · UNLP"
category: "Open Source"
publishedAt: "2025-12-12"
dateLabel: "12 de diciembre"
readingTimeMinutes: 6
tags:
  - UNLP
  - RobotScript
  - Compiladores
  - OpenSource
featured: true
repoUrl: "https://github.com/josu-dev/RobotScript"
repoLabel: "Ver código en GitHub"
mateGreeting: "¡Hola! Estoy leyendo con vos. 🧉 Preguntame cualquier duda sobre el artículo, el compilador o UNLP. ¡Te respondo al toque!"
quickPrompts:
  - label: "¿Cómo funciona el intérprete?"
    prompt: "Explicame cómo funciona el intérprete paso a paso de RobotScript según este artículo."
  - label: "¿Por qué se reemplazó R-Info?"
    prompt: "¿Por qué nació RobotScript para reemplazar al clásico entorno R-Info en la UNLP?"
  - label: "¿Cómo se simulan los robots?"
    prompt: "¿Cómo funciona la simulación concurrente de los robots en la grilla bidimensional de RobotScript?"
  - label: "Ver código en GitHub"
    href: "https://github.com/josu-dev/RobotScript"
---

El proyecto nació de una necesidad clara en la Facultad de Informática de la UNLP: actualizar la enseñanza de concurrencia y nociones básicas de programación, reemplazando el clásico entorno R-Info por una aplicación web autocontenida que funcione sin instalaciones.

Durante años, empezar a cursar implicaba lidiar con versiones específicas de JVM, archivos `.jar` difíciles de configurar en sistemas modernos y una interfaz que ya no acompañaba la forma en que los estudiantes aprenden hoy. El objetivo de **RobotScript** fue preservar la semántica pedagógica de R-Info, pero llevándola a un navegador moderno con feedback inmediato.

```robotscript
programa unlp_robot
robot corredorAvenida
comenzar
  controlar(robot1, ciudad)
  mover(10)
  si HayFlorEnLaEsquina entonces
    tomarFlor
fin
```

## El Intérprete y el Motor Gráfico

Para que el estudiante vea el comportamiento de los robots gráficamente, implementamos un intérprete que parsea la sintaxis en tiempo real mientras el motor de renderizado actualiza la grilla bidimensional.

![Simulación bidimensional de robots recorriendo avenidas y calles en la ciudad de RobotScript](/images/robotscript-grid.svg)

El pipeline está dividido en tres capas desacopladas para que cada error de sintaxis o condición de carrera sea fácil de inspeccionar:

1. **Lexer y Parser determinístico**: transforma el código fuente en un árbol de instrucciones tipado, reportando línea y columna exacta antes de ejecutar un solo paso.
2. **Planificador concurrente por ticks**: cada robot mantiene su propio puntero de instrucción y su estado local (posición, orientación, bolsa de flores y papeles). En cada tick, el scheduler intercala pasos y respeta los bloqueos de esquinas compartidas (`BloquearEsquina` / `LiberarEsquina`).
3. **Motor visual desacoplado**: el canvas escucha el estado inmutable del simulador y anima desplazamientos, recolección de elementos y colisiones sin bloquear el hilo principal ni perder el control de pausa o paso a paso.

## Por qué hacerlo 100% en el navegador

Eliminar la barrera de instalación cambió por completo la experiencia en las clases prácticas:

- **Cero fricción inicial**: abrir una URL alcanza para escribir, depurar y compartir un ejercicio.
- **Depuración observable**: pausar la simulación, bajar la velocidad o inspeccionar qué robot bloqueó una esquina ayuda a internalizar conceptos de concurrencia que en papel parecen abstractos.
- **Código abierto para la comunidad**: cualquier estudiante o docente puede proponer mejoras, reportar casos borde de la gramática o adaptar escenarios de prueba directamente desde GitHub.

> Diseñar herramientas educativas implica recordar que el compilador no solo valida reglas: es la primera conversación que tiene un estudiante con la programación.
